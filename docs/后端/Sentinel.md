---
title: Sentinel
description: 阿里巴巴开源的流量治理组件，覆盖流控、熔断降级、热点参数限流与系统自适应保护，并支持通过 Nacos 持久化规则。
sidebar_position: 21
---

Sentinel 是阿里巴巴开源的流量治理组件，以 Java 库的形式嵌入业务进程，在资源入口处完成实时统计与放行决策，核心能力包括流量控制、熔断降级、热点参数限流、系统自适应保护和网关限流。它不依赖 Sidecar 或反向代理，`sentinel-core` 只依赖 JDK；Spring Cloud Alibaba 在其上提供 starter 与 Spring MVC、Feign、RestTemplate、Spring Cloud Gateway 等适配层。

## 组成与定位

### 核心库、Dashboard 与适配层

Sentinel 的运行时只有嵌入应用的客户端库，规则判断在业务线程内同步完成，少一次网络往返。Dashboard 是独立的 Web 控制台，负责编辑规则、查看簇点链路与实时监控、维护机器列表，通过 HTTP 命令通道与客户端通信，不在请求链路上，宕机不影响已经生效的规则。

请求在业务线程内穿过统计与规则判断：放行则执行逻辑，拒绝则抛出 `BlockException`（如 `FlowException`、`DegradeException`）。Dashboard 与客户端之间通过心跳、规则推送和监控拉取交互。

适配层把不同入口抽象成 Sentinel 资源：Spring MVC 拦截器把 URL 注册为资源，`@SentinelResource` 通过 AOP 把方法注册为资源，Gateway 适配器把路由 ID 或 API 分组注册为资源，Feign / RestTemplate 适配器把远程调用注册为资源。规则最终都作用于资源名。

### 与 Hystrix、Resilience4j 的差异

| 维度 | Hystrix | Resilience4j | Sentinel |
|---|---|---|---|
| 主要目标 | 资源隔离与熔断降级 | 函数式容错装饰器 | 流量治理与实时统计 |
| 隔离方式 | 线程池、信号量 | Bulkhead、ThreadPoolBulkhead | 并发线程数阈值，不创建隔离池 |
| 流控能力 | 依赖线程池队列容量 | RateLimiter、Bulkhead 组合 | QPS / 线程数、预热、排队、关联与链路模式、热点参数 |
| 熔断策略 | 基于错误率与请求量 | CircuitBreaker 错误率、慢调用率 | 慢调用比例、异常比例、异常数 |
| 系统保护 | 无 | 无 | Load、CPU、平均 RT、并发线程、入口 QPS |
| 动态规则 | 配置为主 | 配置为主 | Dashboard 推送，或 Nacos、Apollo、ZooKeeper 等数据源 |
| 维护状态 | 已进入维护模式 | 活跃 | 活跃 |

Hystrix 侧重命令级的线程池隔离与回退，Resilience4j 用组合装饰器提供重试、熔断、限流、舱壁和超时，Sentinel 则以资源统计和规则中心为核心，覆盖热点参数与网关等场景。三者都不替代超时控制与幂等设计，Sentinel 的熔断也不负责重试，重试策略需要单独配置并与熔断边界配合。

## 核心概念与 Slot 责任链

### 资源、Entry 与 Context

资源（Resource）是需要保护的逻辑单元，用资源名唯一标识，可以是接口 URL、方法、RPC 调用、数据库访问或一段手工包住的代码。资源名是规则匹配的键，改名后旧规则不再生效。

Entry 表示一次资源进入和退出的生命周期，由 `SphU.entry(resource)`、注解或适配器创建，业务代码必须在 `finally` 中调用 `entry.exit()`。异步调用使用 `SphO.entry()` 返回 `AsyncEntry`，在回调线程中退出；进入与退出不配对会导致并发线程数虚高、统计失真。

Context 保存调用上下文，包括 context 名称、调用来源 origin 和入口节点，底层通过 ThreadLocal 传递。默认 context 名为 `sentinel_default_context`；需要区分调用来源或使用链路模式时，用 `ContextUtil.enter("entrance-resource", "origin")` 显式进入，并在 `finally` 中 `ContextUtil.exit()`。跨线程异步执行时可用 `ContextUtil.runOnContext` 传递上下文。

### Slot 责任链

每次 `SphU.entry` 都会穿过一条由 Slot 组成的责任链，每个 Slot 只做一件事，统计在前、规则检查在后：

```text
NodeSelectorSlot
  -> ClusterBuilderSlot
    -> LogSlot
      -> StatisticSlot
        -> AuthoritySlot
          -> SystemSlot
            -> FlowSlot
              -> DegradeSlot
```

| Slot | 职责 |
|---|---|
| `NodeSelectorSlot` | 按 context 构建调用树，为当前资源创建或复用 `DefaultNode` |
| `ClusterBuilderSlot` | 维护资源全局的 `ClusterNode`，以及按来源划分的 `OriginNode` |
| `LogSlot` | 记录被拒绝的异常，便于排查与审计 |
| `StatisticSlot` | 在入口记录通过数、并发线程数、RT、拒绝数和异常数，再交给后续 Slot 判断 |
| `AuthoritySlot` | 校验来源黑白名单，不匹配时抛出 `AuthorityException` |
| `SystemSlot` | 执行系统自适应保护规则，检查 Load、CPU、平均 RT、线程数和入口 QPS |
| `FlowSlot` | 检查流控规则，处理快速失败、预热和排队等待 |
| `DegradeSlot` | 检查熔断规则，维护断路器状态并抛出 `DegradeException` |

引入热点参数模块后，责任链中还会加入 `ParamFlowSlot`，按参数值维度做统计与限流。规则对象通常包括 `FlowRule`、`DegradeRule`、`ParamFlowRule`、`SystemRule`、`AuthorityRule`、`GatewayFlowRule` 以及网关 API 分组定义，运行时由各自的 `RuleManager` 持有。

## 流控规则

`FlowRule` 描述单资源的流量阈值，常用字段如下：

| 字段 | 含义 |
|---|---|
| `resource` | 资源名 |
| `grade` | 阈值类型：`1` 为 QPS，`0` 为并发线程数 |
| `count` | 阈值 |
| `strategy` | 流控模式：`0` 直接、`1` 关联、`2` 链路 |
| `controlBehavior` | 流控效果：`0` 快速失败、`1` Warm Up、`2` 排队等待、`3` 预热加排队 |
| `refResource` | 关联模式或链路模式引用的资源 |
| `limitApp` | 按调用来源限流，默认对所有来源生效 |

### QPS 与并发线程数

QPS（Queries Per Second，每秒查询数）阈值限制单位时间进入资源的请求次数，超过的请求直接拒绝，不关心请求需要执行多久，适合保护下游容量或控制外部接口调用速率。

并发线程数阈值限制同一时刻正在执行该资源的线程数量，达到阈值后新请求被拒绝，适合保护慢下游导致的线程池耗尽。线程数取决于 QPS 与单次耗时：单次 RT（Response Time，响应时间）为 200ms、QPS 为 20 时，平均并发约为 4。两种阈值可以同时配置，QPS 规则负责速率，线程规则负责在途保护。

### 流控模式

直接模式作用于资源自身，统计该资源的 QPS 或线程数，超过 `count` 就拒绝新请求。

关联模式统计关联资源 `refResource` 的指标，当关联资源达到阈值时限制当前资源。典型用法是读写共享同一后端资源：写操作的 QPS 超过阈值时限制读操作，把资源让给写流量，避免读请求挤占连接池或数据库。

链路模式只限制从指定入口资源进入的调用链。同一资源被两个入口调用时，会形成不同的调用树分支，`refResource` 填入口资源名即可只限制其中一个入口。Spring MVC 默认以 URL 作为入口资源，需要显式 Context 或调用链上下文才能区分入口；不传入口上下文时，链路规则无法按预期生效。

### 流控效果

| 效果 | 行为 | 适用场景 |
|---|---|---|
| 快速失败 | 超过阈值立即抛出 `FlowException` | 默认行为，后端容量明确、希望快速释放线程 |
| Warm Up | 冷启动预热，阈值从 `count / coldFactor` 逐步升到 `count` | 缓存未热、连接池未建立、数据库冷启动 |
| 排队等待 | 使用令牌桶匀速放行，间隔约为 `1000 / count` 毫秒 | 消息消费、削峰填谷、允许短暂等待的请求 |

Warm Up 的 `coldFactor` 默认是 3，预热时长 `warmUpPeriodSec` 默认 10 秒，阈值随时间从约三分之一线性或平滑提升到设定值，避免服务刚启动就被打满。排队等待只对 QPS 模式有效，请求等待时间超过 `maxQueueingTimeMs`（默认 500ms）时仍然快速失败；等待会占用容器线程，配置长排队时间前需要评估线程池压力。并发线程数模式不支持排队等待。

### 滑动时间窗口统计

Sentinel 的指标保存在内存中，用 `LeapArray` 实现滑动时间窗口。它把时间轴切成固定数量的桶：数组长度等于 `sampleCount`，每个桶覆盖 `intervalInMs / sampleCount` 毫秒；当前时间戳除以桶长度取模定位桶，桶内记录通过数、拒绝数、异常数、RT 等指标。

```text
时间轴（每个格子是一个统计桶，长度固定）
[ 10:00:00.0 - 10:00:00.5 ][ 10:00:00.5 - 10:00:01.0 ][ 10:00:01.0 - 10:00:01.5 ] ...
                  ^ 当前时间落入的桶（WindowWrap）
统计值 = 过去 intervalInMs 内所有仍有效的桶的指标之和
```

窗口对象记录桶的起始时间与长度。请求落入已存在的当前桶时直接累加；进入下一个桶时重置旧桶并更新起始时间；时间回拨时复用旧桶，避免新建对象污染历史统计。查询时只汇总起始时间落在当前时间往前一个统计区间内的桶。Sentinel 的秒级 QPS 统计默认使用 1 秒窗口、2 个 500ms 桶，熔断规则则按 `statIntervalMs` 配置独立的统计窗口，窗口更细可以减少固定边界处的计数尖峰。

## 熔断降级

`DegradeRule` 在统计窗口内评估失败指标，达到条件后打开断路器，直接拒绝后续请求并抛出 `DegradeException`。通用参数包括 `minRequestAmount`（最小请求数，默认 5）、`statIntervalMs`（统计时长，默认 1000ms）和 `timeWindow`（熔断时长，默认 10 秒）。

### 三种熔断策略

| 策略 | `grade` | 判定方式 | 关键参数 |
|---|---|---|---|
| 慢调用比例 | `0` | 统计窗口内 RT 大于 `count` 的请求占比达到 `slowRatioThreshold` 时熔断 | `count` 为慢调用 RT 阈值（毫秒），`slowRatioThreshold` 取值为 0 到 1 |
| 异常比例 | `1` | 统计窗口内异常请求数占总请求数的比例达到 `count` 时熔断 | `count` 为异常比例，取值为 0 到 1 |
| 异常数 | `2` | 统计窗口内异常请求数量达到 `count` 时熔断 | `count` 为异常数量 |

请求总数低于 `minRequestAmount` 时不会触发熔断，避免样本太少导致抖动。异常统计中的 `BlockException` 不计入业务异常，可通过 `exceptionsToIgnore` 忽略业务上可预期的异常类型，防止参数校验失败或权限错误把接口熔断。

### 熔断状态机

```text
CLOSED ---- 窗口内慢调用比例 / 异常比例 / 异常数达到阈值 ----> OPEN
                                                              |
                                                        timeWindow 到期
                                                              |
                                                              v
CLOSED <------ 探测请求成功 ------ HALF_OPEN
                                    |
                                    +---- 探测请求失败或超时 ----> OPEN（重新计时）
```

`CLOSED` 状态正常放行并累计指标。触发条件后进入 `OPEN`，所有请求在 `DegradeSlot` 被拒绝。`timeWindow` 到期后进入 `HALF_OPEN`，只允许一个探测请求通过，其余请求仍被拒绝；探测成功则清空统计并回到 `CLOSED`，探测失败或超时则重新回到 `OPEN` 并重置计时。断路器状态按规则维护，修改规则或重新加载规则会重建断路器，原有统计与状态随之清空。

### 与重试的交互

重试与熔断属于不同层次，叠加时需要注意调用顺序和异常类型。断路器进入 `OPEN` 后，每次重试都会立刻收到 `DegradeException`，如果重试框架把 `BlockException` 当成普通异常继续重试，会放大无效调用与日志量；重试条件应排除 `BlockException` 及其子类。

重试会放大请求量并拉长单次调用的总耗时。一次超时后连续重试成功的请求，在 Sentinel 看来仍是多次慢调用，可能触发慢调用比例熔断；统计窗口内的重试次数也会推高 QPS，触发流控。重试应放在熔断边界之外还是之内需要明确：外层重试通常更合适，每次尝试都经过同一个资源入口和同一组规则；fallback 不应吞掉异常，否则断路器看到的是成功响应，永远不会打开。

## 热点参数限流

热点参数限流针对资源方法中的某个参数值做单独统计和限流，适用于同一接口被少数用户、商品或租户打出高流量，而整体 QPS 并不高的场景。规则资源仍使用资源名，通过 `paramIdx` 指定方法参数下标（从 0 开始），底层依赖进入时传入的参数数组；`@SentinelResource` 会自动把方法参数传给 Sentinel，编程式入口需要显式传入参数。

`ParamFlowRule` 的主要字段包括 `paramIdx`、`grade`（QPS 或线程数）、`count`、`durationInSec`（统计窗口时长，默认 1 秒）以及 `paramFlowItemList` 例外项。例外项按参数值和类型单独设置阈值，例如普通用户每秒 5 次，指定 VIP 用户每秒 50 次：

```json
[
  {
    "resource": "order:query",
    "paramIdx": 0,
    "grade": 1,
    "count": 5,
    "durationInSec": 1,
    "paramFlowItemList": [
      {
        "object": "vip",
        "classType": "java.lang.String",
        "count": 50
      }
    ]
  }
]
```

参数值匹配例外项时使用例外项的 `count`，其他值使用规则的基础 `count`；同一条规则只指定一个参数索引，多个参数需要配置多条规则。热点参数只支持基本类型及其包装类、`String` 等可比较、可序列化的简单类型，传入集合或自定义对象时不会按业务含义展开统计，需要先提取为可比较的参数值。参数索引写错、入口没有传参、或参数值类型与 `classType` 不一致，都会导致规则不命中或所有值被当成同一个默认值统计。

## 系统自适应保护

系统自适应保护是机器级别的兜底规则，`SystemRule` 作用于所有 `EntryType.IN` 的入口资源，不按单个资源名区分，也不限制 `EntryType.OUT` 的出口调用。多台机器上分别按本机指标判断，规则本身不会在实例之间汇总。

| 指标 | 含义与触发逻辑 |
|---|---|
| `highestSystemLoad` | 仅 Linux / Unix 生效，以系统 load1 为启发指标。当 load1 超过阈值，且当前并发线程数超过由 `maxQps × minRt` 估算的系统容量时拒绝入口请求，参考值通常取 CPU 核数乘以 2.5 |
| `highestCpuUsage` | 当前机器 CPU 使用率超过阈值时触发，取值 0 到 1，例如 0.85 |
| `avgRt` | 入口资源的平均响应时间超过阈值（毫秒）时触发 |
| `maxThread` | 当前并发执行线程数超过阈值时触发 |
| `qps` | 所有入口资源的总 QPS 超过阈值时触发 |

系统规则在 `SystemSlot` 中检查，位于 `FlowSlot` 和 `DegradeSlot` 之前；任一指标触发都会抛出 `SystemBlockException`。Load 规则采用自适应思路，单纯 load 高但并发线程很少时不会立刻拒绝，避免把正常等待磁盘 IO 的机器误伤；CPU、平均 RT、线程数和 QPS 则直接与阈值比较。系统阈值需要结合机器规格压测后设置，不宜照搬其他实例的数值。

## 网关流控

Spring Cloud Gateway 基于 WebFlux，运行在响应式线程模型上，Servlet 拦截器和 `@SentinelResource` 的 AOP 路径不适用，需要使用 `sentinel-spring-cloud-gateway-adapter` 或 Spring Cloud Alibaba 的 Gateway 适配。适配器把 `SentinelGatewayFilter` 加入网关过滤器链，请求进入路由前完成规则判断，默认用 `SentinelGatewayBlockExceptionHandler` 返回 429 与 JSON 提示，也可以替换 `BlockRequestHandler` 自定义响应体。

网关规则的资源维度有两种：按路由 ID 限流（`RESOURCE_MODE_ROUTE_ID`），或按 API 分组限流（`RESOURCE_MODE_API_GROUP`）。API 分组由若干路径匹配项组成，匹配策略支持精确、前缀和正则，多个路由共享同一组限流阈值时适合用 API 分组。`GatewayFlowRule` 常用字段包括 `resource`、`resourceMode`、`grade`、`count`、`intervalSec`（默认 1 秒）、`burst`、`controlBehavior`、`maxQueueingTimeoutMs` 和 `paramItem`。

参数化限流通过 `paramItem` 指定抽取策略和字段名，按抽取出的值分别计数：`CLIENT_IP` 按客户端 IP，`HOST` 按 Host，`HEADER` 按请求头（配合 `fieldName`，例如 `X-Tenant-Id`），`URL_PARAM` 按查询参数名，`COOKIE` 按 Cookie 名。经过反向代理时客户端 IP 可能是代理地址，需要结合可信代理与转发头配置选择抽取方式。

```yaml
spring:
  cloud:
    gateway:
      routes:
        - id: order-service
          uri: lb://order-service
          predicates:
            - Path=/orders/**
    sentinel:
      transport:
        dashboard: 127.0.0.1:8858
        port: 8719
      gateway:
        enabled: true
```

```java
@PostConstruct
public void initGatewayRules() {
    GatewayFlowRule routeRule = new GatewayFlowRule("order-service")
        .setResourceMode(SentinelGatewayConstants.RESOURCE_MODE_ROUTE_ID)
        .setGrade(RuleConstant.FLOW_GRADE_QPS)
        .setCount(20)
        .setIntervalSec(1);

    GatewayFlowRule tenantRule = new GatewayFlowRule("order-service")
        .setResourceMode(SentinelGatewayConstants.RESOURCE_MODE_ROUTE_ID)
        .setGrade(RuleConstant.FLOW_GRADE_QPS)
        .setCount(5)
        .setIntervalSec(1)
        .setParamItem(new GatewayParamFlowItem()
            .setParseStrategy(SentinelGatewayConstants.PARAM_PARSE_STRATEGY_HEADER)
            .setFieldName("X-Tenant-Id"));

    GatewayRuleManager.loadRules(new HashSet<>(Arrays.asList(routeRule, tenantRule)));
}
```

网关流控规则同样支持预热与排队效果，但排队会阻塞事件循环线程，响应式网关中通常优先使用快速失败。规则可以从 Dashboard 的网关流控页面下发，也可以通过 Nacos 以 `gw-flow`、`gw-api-group` 规则类型持久化。

## 规则持久化

### 默认内存与推拉模式

规则加载后保存在各 `RuleManager` 的 `ConcurrentHashMap` 中，没有配置数据源时只在内存里生效。Dashboard 默认也把规则存在自己的内存里，应用重启、Dashboard 重启或实例扩缩容都会造成规则丢失或版本不一致。

| 模式 | 工作方式 | 特点 |
|---|---|---|
| 原始推送 | Dashboard 通过 transport 命令把规则直接推给在线客户端 | 无持久化，Dashboard 重启丢规则，新实例需要重新推送 |
| 拉模式 | 客户端从 Nacos、Apollo、ZooKeeper 等数据源定时拉取或监听变更 | 规则集中存储、客户端自动感知，但 Dashboard 的修改不会自动写回数据源 |
| 推模式 | Dashboard 把规则写入配置中心，客户端监听配置中心刷新规则 | 生产推荐，Dashboard 与配置中心双向打通，规则可持久化、可审计 |

采用推模式时，仅给业务应用配置 Nacos 数据源只能让客户端读取 Nacos 中的 JSON，Dashboard 里编辑并保存的规则仍然留在 Dashboard 内存或走原始推送，不会写入 Nacos。通常需要给 Dashboard 接入 Nacos 数据源模块（官方源码默认未启用，需要自行改造或使用支持该能力的发行版），在 Dashboard 侧配置 Nacos 地址、命名空间、分组以及各规则类型的 `dataId`，并让 Dashboard 的 `dataId` 映射与客户端配置一致；Dashboard 与客户端还要使用相同的 namespace 和 group。

### Nacos 数据源配置

Spring Cloud Alibaba 的 starter 支持按规则类型分别配置数据源。`spring.cloud.sentinel.datasource` 下的第一层是数据源名称，可任意命名；第二层 `nacos` 表示数据源类型；`rule-type` 决定初始化和校验哪类规则；`data-type: json` 表示 Nacos 中保存的是规则数组。`eager: true` 让数据源在应用启动时立即初始化，不必等到第一次请求才加载规则。

```yaml
spring:
  application:
    name: order-service
  cloud:
    sentinel:
      eager: true
      transport:
        dashboard: 127.0.0.1:8858
        port: 8719
        client-ip: 10.0.0.12
      datasource:
        flow:
          nacos:
            server-addr: 127.0.0.1:8848
            namespace: dev
            group-id: SENTINEL_GROUP
            data-id: order-service-flow-rules
            data-type: json
            rule-type: flow
        degrade:
          nacos:
            server-addr: 127.0.0.1:8848
            namespace: dev
            group-id: SENTINEL_GROUP
            data-id: order-service-degrade-rules
            data-type: json
            rule-type: degrade
        param-flow:
          nacos:
            server-addr: 127.0.0.1:8848
            namespace: dev
            group-id: SENTINEL_GROUP
            data-id: order-service-param-flow-rules
            data-type: json
            rule-type: param-flow
```

Nacos 中对应的 `dataId` 内容为规则 JSON 数组，字段名与控制台导出的字段一致：

```json
[
  {
    "resource": "order:query",
    "grade": 1,
    "count": 20,
    "strategy": 0,
    "controlBehavior": 0
  }
]
```

常见规则类型取值为 `flow`、`degrade`、`param-flow`、`system`、`authority`、`gw-flow`、`gw-api-group`。业务应用只使用拉模式时，修改 Nacos 中的规则内容即可触发热更新；使用 Dashboard 推模式时，还需要 Dashboard 侧把规则写到相同的 namespace、group 和 dataId，否则两侧看到的规则不是同一份。客户端需要周期性发送心跳到 Dashboard 的注册端口，Dashboard 通过客户端 `transport.port` 下发的命令通道与客户端通信；Nacos 数据源只替代规则存储，不替代这条注册与监控通道。

## 编码接入示例

### @SentinelResource 与 blockHandler、fallback

`@SentinelResource` 通过 AOP 把方法调用包装成资源，`value` 是资源名，必须与规则中的 `resource` 一致。注解只对 Spring 容器管理的 Bean 生效，同类内部自调用不经过代理，不会触发限流、熔断或 fallback；方法也应当是 public 的非 final 实例方法。

`blockHandler` 处理流控、熔断、系统保护、授权等 `BlockException`，`fallback` 处理业务方法抛出的其他异常。两者都配置时，`BlockException` 走 `blockHandler`，业务异常走 `fallback`；只有 `fallback` 时业务异常由它接管，`BlockException` 仍按默认逻辑抛出。`exceptionsToIgnore` 中的异常不会进入 `fallback`，而是原样抛出。

```java
@SentinelResource(
    value = "order:query",
    blockHandler = "queryBlocked",
    fallback = "queryFallback",
    exceptionsToIgnore = {IllegalArgumentException.class}
)
public Order query(Long id) {
    return orderClient.get(id);
}

public Order queryBlocked(Long id, BlockException ex) {
    return Order.unavailable("请求被限流或熔断");
}

public Order queryFallback(Long id, Throwable ex) {
    log.warn("查询订单失败，id={}", id, ex);
    return Order.unavailable("查询失败");
}
```

`blockHandler` 与 `fallback` 的签名要求：

| 项目 | `blockHandler` | `fallback` |
|---|---|---|
| 触发异常 | `BlockException` 及其子类 | 业务方法抛出的其他 `Throwable` |
| 参数列表 | 原方法参数按顺序一致，末尾追加 `BlockException` | 原方法参数按顺序一致，末尾可追加 `Throwable` |
| 返回值 | 与原方法返回值类型一致或兼容 | 与原方法返回值类型一致或兼容 |
| 访问修饰符 | public | public |
| 所在位置 | 同类的实例方法，或指定类的静态方法 | 同类的实例方法，或指定类的静态方法 |
| 静态类配置 | `blockHandlerClass` | `fallbackClass` |

`defaultFallback` 是全局兜底方法，参数列表为空或只有末尾一个 `Throwable`，返回值需要与原方法兼容，通过 `fallbackClass` 指定所在类时必须是静态方法。方法签名不匹配时，Sentinel 无法解析处理方法，会在运行期记录错误并抛出原始异常或包装异常，规则看似生效、实际上没有走到预期的降级分支。

### SphU.entry 编程式入口

不经过 Spring 代理的代码可以直接用 `SphU.entry` 创建资源，热点参数通过可变参数传入，入口与退出必须成对出现在同一次调用中：

```java
public void createOrder(Long userId, Long skuId) {
    Entry entry = null;
    try {
        entry = SphU.entry("order:create", EntryType.IN, 1, userId, skuId);
        orderService.create(userId, skuId);
    } catch (BlockException ex) {
        throw new ServiceBusyException("下单请求过于频繁，请稍后重试", ex);
    } finally {
        if (entry != null) {
            entry.exit();
        }
    }
}
```

`SphU.entry` 的重载参数中，`entryType` 区分入口流量 `EntryType.IN` 与出口调用 `EntryType.OUT`，`count` 表示一次进入消耗的配额，参数数组供热点参数规则使用。业务异常必须在退出后按原样抛出，不要用同一个 catch 分支吞掉 `BlockException` 和业务异常，否则熔断统计与异常处理会混在一起。

## 常见坑

- Dashboard 默认账号密码是 `sentinel` / `sentinel`，部署到可访问的网络前需要修改认证配置并限制来源，不要直接暴露到公网。
- 客户端与 Dashboard 显示不通时，先分清两条连接：客户端主动向 Dashboard 的 `8858` 端口注册和发送心跳，Dashboard 主动连客户端的 `8719` 端口下发规则。容器、Kubernetes 或 NAT 环境中容器内 IP 往往不可达，需要配置 `spring.cloud.sentinel.transport.client-ip`（或对应 JVM 参数）为宿主机可访问的地址、映射端口；同机多个实例会递增 transport 端口，Dashboard 需要能访问到实际端口。
- Dashboard 机器列表没有客户端时，检查应用是否配置了 `spring.cloud.sentinel.transport.dashboard`、网络与防火墙是否放通、启动日志是否持续报告心跳失败；`eager: true` 只解决规则首次加载时机，不解决网络连通性。
- 规则推送到 Nacos 需要在 Dashboard 侧配置数据源，只配置业务应用的 `spring.cloud.sentinel.datasource` 只能拉取已有规则，Dashboard 保存仍停留在 Dashboard 内存；另外核对 Dashboard 与客户端使用的 namespace、group、dataId 是否一致。
- `blockHandler` 方法签名必须与原方法参数一致且在末尾追加 `BlockException`，返回值类型一致，public；若放在外部类，该类方法必须是 static。签名写错时运行期会报解析失败，降级逻辑不会执行。
- `fallback` 会捕获业务异常并返回兜底值，把所有写操作或核心链路都配上吞异常的 fallback，会让数据库失败、事务失败和远程调用失败被伪装成成功响应，重试与熔断也失去依据。兜底只应覆盖可接受的降级场景，必要时记录日志并重新抛出异常；`BlockException` 与业务异常不要共用一个兜底分支。
- Web 接口限流不生效时，先到 Dashboard 的簇点链路确认实际资源名。Spring MVC 默认以请求 URI 为资源名，可能包含 `context-path`；开启 HTTP 方法前缀后资源名形如 `GET:/orders`，规则必须按这个名称配置，或者用 `UrlCleaner` 统一去掉路径参数。Gateway 的资源名是路由 ID 或 API 分组名，不是原始路径。
- 同一类内部调用带 `@SentinelResource` 的方法不会经过 Spring AOP 代理，限流和降级都不会触发；非 Spring Bean、private 方法、final 方法同样无法被代理。
- 流控阈值选并发线程数时，异步调用忘记配对 `entry.exit()`、业务代码提前 return 未走 `finally`，都会让线程计数一直不下降，资源最终永久处于限流状态。
- 排队等待与 Warm Up 只对 QPS 阈值有意义，给并发线程数规则配置这些效果不会生效；排队等待的请求会占用 Web 容器线程，超时参数过大会把入口线程池拖满。
- 规则类型 `rule-type` 与 JSON 结构不匹配、Nacos 配置不是合法数组、客户端资源名或参数索引写错，都会表现为“规则推送成功但请求不被限制”，排查时同时看客户端启动日志中的规则加载记录和 Dashboard 簇点链路。
