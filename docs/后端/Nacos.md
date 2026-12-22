---
title: Nacos
description: Nacos 的注册发现与配置中心机制、动态刷新、部署启动方式，以及和 Eureka、ZooKeeper、Consul 的对比。
sidebar_position: 20
---

# Nacos

## 定位与整体架构

Nacos（Dynamic Naming and Configuration Service）是阿里巴巴开源的动态服务发现、配置管理与服务管理平台，由独立部署的 Nacos Server 和接入各语言的客户端 SDK、OpenAPI 两部分组成。后端应用通过 SDK 把自身实例注册到 Server、订阅其他服务的实例列表，同时从 Server 读取配置并监听变更。一个 Server 进程同时承担注册中心和配置中心，不必像 Eureka 加 Spring Cloud Config 那样拆成两套组件。

```text
order-service ──注册 / 心跳 / 订阅──▶ ┌─────────────────────────┐
     ▲                               │     Nacos Server 集群    │
     └───────── 实例列表推送 ─────────│  naming + config 模块    │
merchant-service ──拉取 / 监听配置──▶ │  Distro（AP）            │
                                     │  JRaft（CP）             │
                                     └───────────┬─────────────┘
                                                 │ 配置持久化
                                                 ▼
                                            MySQL（集群模式必需）
```

部署形态分两种：

- **单机模式（standalone）**：单个 Server 进程，配置默认落在内嵌数据库 Derby，也可以外接 MySQL。启动快、无需集群配置，适合开发和本地验证，不具备高可用。
- **集群模式（cluster）**：多个 Server 节点共同提供服务，配置数据持久化到外部 MySQL，节点之间通过 JRaft 复制配置变更；集群节点记录在 `cluster.conf` 或容器的 `NACOS_SERVERS` 中，彼此需要开放集群通信端口。

一致性不是整个 Nacos 一句「AP」或「CP」能概括的，而是按数据类型分开：

| 数据类型 | 一致性协议 | 取舍 |
|---|---|---|
| 临时实例（默认） | Distro，节点间异步复制 | 偏 AP，分区时各节点仍可读写，客户端可能短暂读到不一致的实例列表 |
| 持久实例（`ephemeral=false`） | JRaft，多数派确认 | 偏 CP，少数派分区时写不可用，健康状态和实例信息以多数派为准 |
| 配置数据 | JRaft 在集群内复制，MySQL 持久化 | 偏 CP，写入需要多数派达成一致，单机模式则退化为单进程加 Derby/MySQL |

Nacos 1.x 客户端主要走 HTTP，服务端通过 UDP 推送加客户端定时拉取兜底；2.x 客户端改用 gRPC 长连接，注册、心跳、订阅推送和配置监听都复用连接，同时保留 HTTP OpenAPI 兼容旧客户端。

## 服务注册与发现

### 数据模型

| 层级 | 作用 | 示例 |
|---|---|---|
| namespace | 环境或租户隔离，客户端填的是 namespace ID | `public`（内置，ID 为空） |
| group | 分组，默认 `DEFAULT_GROUP` | `ORDER_GROUP` |
| service | 服务名，Spring Cloud 下通常取 `spring.application.name` | `order-service` |
| cluster | 同服务下的机房、可用区或集群标识 | `DEFAULT` |
| instance | 实例地址与元数据，含 ip、port、weight、healthy、ephemeral | `10.0.0.12:8080` |

### 注册、保活与发现流程

服务实例启动时把 ip、端口、权重、cluster、metadata 和临时/持久标记注册到 Nacos Server。消费者订阅目标服务后，Server 返回当前实例列表；之后实例增减或健康状态变化，Server 把变更推送给订阅方，客户端同时保留本地缓存，在重连或定期全量拉取时覆盖缓存，避免一次推送丢失就永久过期。

```text
Provider                     Nacos Server                  Consumer
   │  register(ephemeral) ──────▶ │                              │
   │  heartbeat / gRPC 长连接 ───▶ │                              │
   │                             │ ◀──── subscribe(service) ──── │
   │                             │ ───── 实例列表 + 后续推送 ───▶ │
   │  stop / 心跳超时 ───────────▶ │ 剔除实例，推送变更            │
```

实例分两类，行为差别很大：

| 维度 | 临时实例 | 持久实例 |
|---|---|---|
| 默认 | 是，`ephemeral=true` | 否，需显式 `ephemeral=false` |
| 健康检查 | 客户端心跳或连接保活，服务端被动判定 | 服务端主动探测，可选 TCP、HTTP、MySQL 等检查方式 |
| 一致性 | Distro，偏 AP | JRaft，偏 CP |
| 下线方式 | 心跳超时或长连接断开后自动删除 | 不自动删除，需主动注销或在控制台删除；不健康时实例仍保留 |
| 典型对象 | 可弹性伸缩的微服务进程 | 数据库、中间件等相对固定的后端节点 |

临时实例默认每 5 秒发一次心跳，15 秒没收到新心跳标记为不健康，30 秒没收到则删除（具体值可配置）。Nacos 2.x 用 gRPC 长连接后，连接断开也能较快触发下线，但删除动作还要在 Server 节点间同步，再推送给消费者，消费者本地缓存更新之前仍可能短暂保留旧实例。

订阅后的交互可以概括为「推送为主、拉取兜底」：Server 在实例变化时主动推送，1.x 的 UDP 推送可能丢包，所以客户端还会定时全量拉取；2.x 改由 gRPC 流推送，客户端重连后重新全量同步。无论哪种模式，消费者都应以本地缓存加推送更新来工作，不能假设每次调用都实时查询 Server。

### 保护阈值

服务的 `protectThreshold` 默认是 0，表示关闭保护。设置成大于 0 的值后，当健康实例数占总实例数的比例小于等于该阈值时，Nacos 会把所有实例（包括不健康的实例）都返回给消费者，避免健康实例过少时消费者只拿到一个空列表，进而把压力全部打到剩余实例上引发雪崩。代价是调用方可能拿到已经故障的实例，需要配合超时、重试和熔断使用。保护阈值通常在控制台的服务详情里调整，不是 Spring 配置项。

### Spring Cloud Alibaba 接入

引入注册发现依赖，版本由 Spring Cloud Alibaba BOM 与 Spring Boot 版本对齐管理：

```xml
<dependency>
  <groupId>com.alibaba.cloud</groupId>
  <artifactId>spring-cloud-starter-alibaba-nacos-discovery</artifactId>
</dependency>

<!-- Spring Cloud 2020 以后 Ribbon 移除，@LoadBalanced 需要 LoadBalancer -->
<dependency>
  <groupId>org.springframework.cloud</groupId>
  <artifactId>spring-cloud-starter-loadbalancer</artifactId>
</dependency>
```

在 `application.yml` 中配置注册中心地址、namespace ID、group 和鉴权信息：

```yaml
spring:
  application:
    name: order-service
  cloud:
    nacos:
      discovery:
        server-addr: 127.0.0.1:8848
        namespace: 0f5a3c1e-9d2b-4a8e-8c1f-6b2d7e9a4c10
        group: ORDER_GROUP
        cluster-name: DEFAULT
        username: nacos
        password: nacos
```

`spring.cloud.nacos.server-addr` 可以作为 discovery 和 config 的公共地址，单独写 `discovery.server-addr` 时以后者为准。`namespace` 要填 ID 而不是控制台显示的名称，不填则使用内置的 public 命名空间。`group` 是发现维度的一部分，提供方和消费方必须一致，否则订阅不到任何实例。

新版 Spring Cloud 只要类路径上有 discovery 实现就会自动发现，`@EnableDiscoveryClient` 可以省略，写在启动类上也不会出错：

```java
@SpringBootApplication
public class OrderApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrderApplication.class, args);
    }
}
```

通过 `@LoadBalanced` 修饰的 `RestTemplate` 可以用服务名代替域名，由 LoadBalancer 从 Nacos 拉取实例并选择目标：

```java
@Configuration
public class RestConfig {
    @Bean
    @LoadBalanced
    public RestTemplate restTemplate() {
        return new RestTemplate();
    }
}

@RestController
public class OrderController {
    private final RestTemplate restTemplate;

    public OrderController(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    @GetMapping("/orders/{id}")
    public String getOrder(@PathVariable Long id) {
        return restTemplate.getForObject(
            "http://merchant-service/merchants/" + id, String.class);
    }
}
```

OpenFeign 的写法更简洁，`name` 同样写注册到 Nacos 的服务名：

```java
@EnableFeignClients
@SpringBootApplication
public class OrderApplication {
}

@FeignClient(name = "merchant-service")
public interface MerchantClient {
    @GetMapping("/merchants/{id}")
    String get(@PathVariable("id") Long id);
}
```

## 配置中心

### namespace、group、dataId 三层定位

一条配置由 namespace、group、dataId 唯一确定，缺任何一维对不上都读不到：

| 维度 | 作用 | 示例 |
|---|---|---|
| namespace | 环境或租户隔离，填 namespace ID | dev 环境的 UUID |
| group | 配置分组，默认 `DEFAULT_GROUP` | `ORDER_GROUP` |
| dataId | 具体文件名，通常含应用名和后缀 | `order-service.yaml` |
| 类型 | 内容格式，影响解析和取值 | YAML、Properties、JSON、纯文本 |
| MD5 | 内容摘要，用于判断配置是否变化 | 服务端计算 |

Spring Cloud Alibaba 会按应用名、profile 和 `file-extension` 自动推导 dataId：基础配置 `${spring.application.name}.${file-extension}`，带 profile 的配置 `${spring.application.name}-${profile}.${file-extension}`。应用名 `order-service`、profile 为 `prod`、扩展名 `yaml` 时，依次找 `order-service.yaml` 和 `order-service-prod.yaml`；写成 `yml` 就只会找 `.yml` 结尾的 dataId，扩展名必须与实际发布一致。

```yaml
spring:
  application:
    name: order-service
  profiles:
    active: prod
  cloud:
    nacos:
      config:
        server-addr: 127.0.0.1:8848
        namespace: 0f5a3c1e-9d2b-4a8e-8c1f-6b2d7e9a4c10
        group: ORDER_GROUP
        file-extension: yaml
        refresh-enabled: true
        shared-configs:
          - data-id: common.yaml
            group: DEFAULT_GROUP
            refresh: true
        extension-configs:
          - data-id: order-extra.yaml
            group: ORDER_GROUP
            refresh: true
```

Spring Cloud Alibaba 2021.x 起基于 Spring Boot 2.4+ 的配置导入机制，默认会检查 `spring.config.import`。没有配置 import 时启动可能报 `No spring.config.import property has been defined`，此时可以显式写导入：

```yaml
spring:
  config:
    import: optional:nacos:order-service.yaml?group=ORDER_GROUP
```

不使用 `spring.config.import` 时，也可以设置 `spring.cloud.nacos.config.import-check.enabled: false` 关闭这项检查，继续沿用旧版的 bootstrap 和自动加载方式；两种方式选一种即可，是否需要 bootstrap 依赖取决于所用 Spring Cloud Alibaba 版本。

### 共享配置与扩展配置

`shared-configs` 放多个服务共用的公共配置，例如日志格式、线程池默认值、公共中间件地址；`extension-configs` 放当前应用的额外配置。主配置、扩展配置、共享配置同时命中同一个 key 时，优先级一般为主配置高于扩展配置、扩展配置高于共享配置；带 profile 的主配置又覆盖不带 profile 的主配置。multiple 配置合并后的顺序可以在 `/actuator/env` 的 PropertySource 列表中核对，排查「配置被谁覆盖」时比猜优先级更可靠。

共享配置和扩展配置的每个条目都可以设 `refresh`，需要热更新时要显式写 `refresh: true`，否则内容会加载但后续变化不会通知。每个条目还能单独指定 `group`，不写时取 `spring.cloud.nacos.config.group`。

### 拉取与动态刷新

配置变更通知也分两代：1.x 以 HTTP 长轮询为主，客户端把本地配置的 MD5 带上发起监听请求，服务端没有变化就挂起约 30 秒再返回，有变化立即返回新内容；2.x 客户端通过 gRPC 长连接注册监听，服务端在配置发布时直接推送。客户端都会在本地保留配置快照，Nacos 不可达且没有开启 fail-fast 时可以先用快照启动，等内容恢复后再同步。

Spring Cloud Alibaba 收到变更后发布刷新事件，刷新 Environment 中的 PropertySource，并触发两类 bean 的更新：

- `@RefreshScope` 修饰的 bean 由代理对象持有，配置变化后下一次调用时重建目标实例并重新注入字段。代理只对 Spring 容器创建并通过注入使用的 bean 生效，自己 `new` 出来的对象、没走代理的引用不在此列。
- `@ConfigurationProperties(prefix = "...")` 修饰的 bean 如果是 Spring 管理的可变 bean，Environment 刷新后会重新绑定属性。构造器绑定、全 final 字段、未注册成 bean 的配置对象不会自动更新，需要改成可变属性或额外加 `@RefreshScope`。
- 单独的 `@Value("${...}")` 注入在单例 bean 里只完成一次注入，必须给所在 bean 加 `@RefreshScope` 才会随配置重建。把配置值再赋给 `static` 字段、缓存在本地 Map、或在启动时复制进某个不可变对象，即使 bean 重建也不会跟着变。
- 原生 Nacos Spring SDK 的 `@NacosValue(autoRefreshed = true)` 走的是另一套监听机制，与 Spring Cloud Alibaba 的 `@RefreshScope` 不是同一个上下文，不要在同一个项目里混着用还指望同一套刷新行为。

配置格式也要对上：dataId 后缀是 YAML 就按 YAML 解析，缩进错误或写入不合法内容会让解析失败，配置发布成功但不生效。发布前确认目标 namespace、group、dataId，发布后看应用日志里的 Refresh keys changed 和 `/actuator/env` 中是否出现新的属性值。

### 持久化、灰度与历史版本

单机模式默认用内嵌 Derby，数据随容器或本地目录消失；生产环境尤其是集群模式，需要准备外部 MySQL 并导入 Nacos 发行包 `conf/mysql-schema.sql` 的表结构，所有 Server 节点连接同一个库。配置正文落在 `config_info` 等表中，历史版本、灰度配置也有对应表，备份数据库即可覆盖配置内容的灾备。

控制台围绕配置提供这些能力：

- **历史版本**：每次发布生成一个版本，可以查看差异并回滚到旧版本；回滚本身也是一次新发布，历史记录不会丢失。
- **灰度发布**：先在 Beta 灰度里圈定目标客户端 IP 或标签，只有命中的客户端拉取并监听灰度内容，其余客户端仍用正式版本；验证通过后再全量发布，发现问题可以停止灰度。
- **权限控制**：开启鉴权后按 namespace、group 的读写权限授权，默认关闭鉴权的环境要把 `nacos/nacos` 默认账号密码换掉，避免控制台和 OpenAPI 裸奔。

## 控制台与 Docker 启动

Nacos 2.x 的控制台通常与主端口共用 `8848`，地址为 `http://127.0.0.1:8848/nacos`，默认账号密码为 `nacos/nacos`。新版控制台也可以拆为独立模块并单独配置端口，实际地址以部署配置为准。生产环境要开启鉴权并修改默认密码。

单机、内嵌存储的最小启动方式：

```bash
docker run -d --name nacos-standalone \
  -e MODE=standalone \
  -p 8848:8848 \
  -p 9848:9848 \
  nacos/nacos-server:v2.3.2
```

执行 `docker logs -f nacos-standalone` 看到启动完成后访问控制台，创建命名空间、服务和配置。`9848` 是 2.x 客户端 gRPC 端口，只映射 `8848` 时浏览器能打开控制台，但应用接入会卡在 gRPC 连接失败。

生产环境接外部 MySQL，先在 MySQL 中建库并导入表结构：

```sql
CREATE DATABASE nacos_config DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
```

```bash
mysql -h 127.0.0.1 -u root -p nacos_config < conf/mysql-schema.sql
```

Nacos 发行包的 `conf/mysql-schema.sql` 是建表脚本，MySQL 镜像或本机安装都可以导入。随后用环境变量指定数据库：

```bash
docker run -d --name nacos \
  -e MODE=standalone \
  -e SPRING_DATASOURCE_PLATFORM=mysql \
  -e MYSQL_SERVICE_HOST=172.17.0.2 \
  -e MYSQL_SERVICE_PORT=3306 \
  -e MYSQL_SERVICE_DB_NAME=nacos_config \
  -e MYSQL_SERVICE_USER=nacos \
  -e MYSQL_SERVICE_PASSWORD=nacos \
  -e MYSQL_SERVICE_DB_PARAM="characterEncoding=utf8&connectTimeout=1000&socketTimeout=3000&autoReconnect=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai" \
  -p 8848:8848 \
  -p 9848:9848 \
  nacos/nacos-server:v2.3.2
```

常用环境变量含义：

| 变量 | 说明 |
|---|---|
| `MODE` | `standalone` 单机，`cluster` 集群 |
| `SPRING_DATASOURCE_PLATFORM` | 设为 `mysql` 时用外部数据库，不设则用内嵌 Derby（仅适合单机） |
| `MYSQL_SERVICE_HOST` / `MYSQL_SERVICE_PORT` | MySQL 地址；容器内写 localhost 指的是容器自己 |
| `MYSQL_SERVICE_DB_NAME` | 数据库名，需提前导入 schema |
| `MYSQL_SERVICE_USER` / `MYSQL_SERVICE_PASSWORD` | 数据库账号密码 |
| `MYSQL_SERVICE_DB_PARAM` | JDBC 连接参数串，MySQL 8 通常需要 `allowPublicKeyRetrieval=true` |
| `NACOS_SERVERS` | 集群模式的节点列表，如 `10.0.0.1:8848,10.0.0.2:8848` |
| `NACOS_AUTH_ENABLE` | 打开鉴权，配合 `NACOS_AUTH_TOKEN`（Base64 密钥）、`NACOS_AUTH_IDENTITY_KEY`、`NACOS_AUTH_IDENTITY_VALUE` |

集群部署时把 `MODE` 改成 `cluster`，多个节点使用同一个 MySQL，并保证以下端口彼此可达：

| 端口 | 用途 | 开放对象 |
|---|---|---|
| 8848 | 主端口，HTTP OpenAPI、旧版控制台 | 客户端、运维 |
| 9848 | 客户端 gRPC，通常为主端口加 1000 | 客户端 |
| 9849 | 服务端间 gRPC，通常为主端口加 1001 | 集群节点之间 |
| 7848 | 集群 Raft 通信，通常为主端口减 1000 | 集群节点之间 |

这些偏移量以主端口为基准，自定义主端口时客户端端口也跟着变；Docker 端口映射、防火墙、安全组、Kubernetes Service 都要放行，并且集群列表里不能写 `127.0.0.1`，否则其他节点连不到彼此。

## 与其他注册中心、配置组件的对比

| 组件 | 一致性取舍 | 健康检查 | 配置能力 | 适用场景 |
|---|---|---|---|---|
| Nacos | 临时实例 Distro 偏 AP；持久实例和配置 JRaft 偏 CP | 客户端心跳、长连接保活；持久实例由服务端主动探测 | 内置配置中心，带 namespace/group、灰度、历史回滚、长轮询或 gRPC 推送 | Spring Cloud Alibaba、需要注册与配置一体的 Java 或混合语言后端 |
| Eureka | AP，节点间对等复制，有自我保护 | 客户端定期续约，服务端超时剔除；自我保护期内不剔除 | 本身不带配置中心，需另配 Spring Cloud Config 等 | 旧 Spring Cloud Netflix 体系，存量维护 |
| ZooKeeper | CP，ZAB 协议选举 leader，写经多数派确认 | 会话（session）加临时节点，会话断开节点删除 | 可用 znode 存配置并用 watch 监听，但缺少现成的灰度、历史版本、权限细分等控制台能力 | Dubbo 体系、分布式协调与选主、已有 ZK 集群 |
| Consul | 默认 CP，Raft 写多数派确认，读允许 stale 模式放宽 | Agent 主动执行 HTTP、TCP、脚本、TTL 等健康检查 | 内置 KV 存储，可存配置，但没有开箱即用的 Spring 配置刷新体系，需要自行封装 | 多语言服务、需要 DNS 接口或服务网格（Connect） |

选择时看的是团队现有技术栈和想要的一致性取舍：只要注册发现和配置一体、与 Spring Cloud Alibaba 结合，Nacos 最省事；已经大量使用 Dubbo 和 ZooKeeper 的项目继续用 ZK 更稳；需要服务网格或多语言 DNS 入口时 Consul 更合适；Eureka 更多出现在迁移前的旧系统里。Nacos 的一致性按实例类型和数据类型切换，不能拿「它是 AP」或「它是 CP」去套全部场景。

## 常见坑

### namespace 填了显示名称而不是 ID

控制台新建命名空间时可以自定义 ID，不填则自动生成 UUID，界面上同时有「命名空间名」和「命名空间 ID」两列。客户端配置里的 `namespace` 识别的是 ID，不是显示名称；填了名称往往得到一个空环境，表现为服务注册后控制台看不到、配置也拉不到。内置 public 命名空间的 ID 是空字符串，客户端不填 namespace 即可，不要硬写 `public`。注册发现和配置中心若都用同一个环境，两边的 `namespace` 要同时设成同一个 ID。

### group 不一致导致发现或配置为空

`group` 默认是 `DEFAULT_GROUP`，控制台新建配置时经常顺手改成一个业务分组，而客户端还在默认分组；服务提供方注册在 `ORDER_GROUP`、消费方订阅默认分组时，消费方看到的是另一个服务列表。这类问题通常不报错，只是实例列表为空或配置没有加载。排查时对齐三处：提供方的 `spring.cloud.nacos.discovery.group`、消费方的同一个配置项，以及配置发布时选择的 group 和客户端 `spring.cloud.nacos.config.group`（共享配置和扩展配置还要看每个条目自己的 group）。

### 集群或容器只开放了 8848 端口

Nacos 2.x 客户端在 8848 之外还要连接 9848 的 gRPC 端口，集群节点之间还需要 9849 和 7848。只映射 8848 时浏览器能进控制台、HTTP 接口也能调通，应用却可能反复打印连接失败、客户端状态停在 STARTING。Docker 的 `-p`、Kubernetes 的 Service 与 NetworkPolicy、云服务器安全组、公司防火墙都要按上表放行。排查时在应用所在机器上测通每个端口的 TCP 连接，不要只测 8848。

### 配置发布了但应用没有刷新

按顺序核对几件事：bean 是否有 `@RefreshScope`，特别是用 `@Value` 注入的单例；`@ConfigurationProperties` bean 是否是 Spring 管理的可变 bean；`shared-configs`、`extension-configs` 条目是否写了 `refresh: true`，`refresh-enabled` 是否为 false；dataId 后缀与 `file-extension` 是否匹配；namespace、group 是否和发布位置一致。还有两种隐蔽情况：配置值在启动时被复制进 `static` 字段或本地缓存，即使 bean 重建也不会重新赋值；Spring Cloud Alibaba 2021.x 以后没有配置 `spring.config.import` 或关闭 import 检查，配置根本没有进入 Environment。发布后查看 `/actuator/env` 里的 PropertySource 和应用刷新日志最直接。

### 启动时 Nacos 不可用导致启动失败

应用在 Nacos 短暂抖动或尚未启动时起不来，常见原因有三类：显式配置了 `fail-fast: true`；`spring.config.import` 写了 `nacos:...` 却没加 `optional:` 前缀，Spring Boot 把配置导入当成必需项；首次部署没有任何本地配置快照，必需配置确实取不到。可调选项是关闭 fail-fast、给 import 加 `optional:`，让应用使用本地快照启动并在恢复后同步；但生产环境要评估业务能否接受旧配置或缺失配置启动，不要把关闭 fail-fast 当成网络问题的解决办法，Kubernetes 里更稳妥的是让 Nacos 先就绪或通过 initContainer、启动探针等待依赖。

### 临时实例宕机后不会立刻从列表消失

临时实例依赖心跳和连接存活，服务端要等心跳超时或连接断开才删除，删除后还要同步到集群其他节点并推送给消费者，消费者本地缓存也需要更新。进程被 `kill -9`、机器断电时没有主动注销，这段时间消费者仍可能拿到已下线实例的地址。默认参数下心跳 5 秒、15 秒标记不健康、30 秒删除，再叠加推送延迟，消费者感知可能要几十秒。调用侧要配合理的连接、读取超时和重试，优雅停机时主动注销实例，同时不要把「实例列表里马上消失」当成故障转移的唯一依赖。
