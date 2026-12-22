---
title: Spring Cloud Gateway 与响应式
description: 从 WebFlux/Reactor 线程模型讲到路由谓词、过滤器链与响应式 Redis，梳理 Spring Cloud Gateway 的实现机制与阻塞陷阱。
sidebar_position: 19
---
Spring Cloud Gateway 是构建在 Spring WebFlux 与 Reactor Netty 之上的 API 网关：接收外部请求，按路由定义匹配并转发到后端服务，在转发前后挂载鉴权、限流、请求头改写、灰度分流等逻辑。它没有沿用 Servlet 一请求一线程的阻塞模型，而是让少量事件循环（Event Loop）线程驱动大量连接；这套线程模型决定了网关里哪些代码可以写、哪些会把整个进程拖慢。

## 为什么网关需要响应式

### Servlet 的一请求一线程

传统 Servlet 容器（Tomcat、Jetty、Undertow）为每个请求分配一个线程，线程从解析请求、调用下游（JDBC、同步 Redis、HTTP 客户端）到写出响应，全程独占一个线程，结束后才归还线程池。线程的大部分时间花在等待 I/O 上，单机并发上限受线程栈内存、线程调度和上下文切换成本约束；线程池耗尽后新请求排队，排队时间被计入响应时间，超时会沿着调用链向上扩散。

虚拟线程（Java 21 的 JEP 444 转正；Java 21 至 23 间 `synchronized` 块会 pinning 载体线程，JDK 24 的 JEP 491 改善）把阻塞等待的调度成本降得很低，但仍然是「一个请求占一个逻辑线程」的模型：JDBC 连接池、下游连接数和内存占用一样会到瓶颈，而且 ThreadLocal 与 MDC 的语义依旧绑定在线程上。

| 模型 | 并发单位 | 阻塞调用的代价 | 典型瓶颈 |
|---|---|---|---|
| Servlet 平台线程 | 每请求一个 OS 线程 | 占住线程栈，线程池很快耗尽 | 线程数、内存、上下文切换 |
| Servlet 虚拟线程 | 每请求一个虚拟线程 | 挂起虚拟线程，载体线程可复用 | 连接池、下游容量、pinning |
| WebFlux / Reactor Netty | 少量 Event Loop 线程 | 占住事件循环，同线程上的所有连接一起停摆 | 事件循环上的任何阻塞、CPU 长任务 |

### Reactor Netty 的事件循环

WebFlux 默认运行在 Reactor Netty 上，Netty 用少量线程处理网络 I/O：一个连接上的读写事件注册到 Event Loop，数据没就绪时线程去处理别的连接，就绪后触发回调继续执行责任链上的操作符。Reactor Netty 的 I/O 线程数默认按 CPU 核数配置且不少于 4，可用 `reactor.netty.ioWorkerCount` 调整。线程数不是并发上限，一个 Event Loop 线程可以同时看护成千上万个连接。

```text
Servlet 一请求一线程                    WebFlux 事件循环
请求 A -> 线程 1（阻塞等 DB）           请求 A --+
请求 B -> 线程 2（阻塞等 DB）           请求 B --+--> event loop 线程 --+--> 非阻塞 I/O 就绪回调
请求 C -> 线程 3（阻塞等 DB）           请求 C --+                    +--> 下一个回调
线程 1/2/3 都被占住，新请求只能排队      阻塞一次，同一线程上的其他连接全部停住
```

事件循环模型的前提是回调里的代码足够短，并且只发起非阻塞 I/O。JDBC 查询、同步 Redis 客户端、`Thread.sleep`、阻塞的文件读写、同步 HTTP 客户端、甚至几毫秒的数据库等待，在网关里都等同于让一个 Event Loop 线程停下来；该线程负责的其他请求会一起排队，超时开始连锁发生。CPU 密集型操作（大对象序列化、复杂加解密）同样会占用事件循环，只是不会报错，只表现为吞吐下降和延迟毛刺。

### BlockHound 检测阻塞调用

BlockHound 是 JVM 侧的检测工具（Java agent），它对常见阻塞 API（`Thread.sleep`、阻塞套接字、文件 I/O、锁等待等）做字节码增强，当这些调用发生在被 Reactor 标记为非阻塞的线程上时直接抛出 `BlockingOperationError`。Reactor 集成了相关标记，测试里安装即可：

```java
@BeforeAll
static void initBlockHound() {
    BlockHound.install();
}
```

它适合放在单元测试和集成测试里尽早暴露问题，不适合敞开跑在生产环境：字节码增强有开销，且只能抓到已知的阻塞入口，抓不到长时间 CPU 计算、锁竞争或自写 native 调用。确实需要调用无法替换的阻塞库时，用 `BlockHound.builder().allowBlockingCallsInside(...)` 写精确白名单，而不是把整条链路放行。

## Reactor 核心模型

Reactor 是 Reactive Streams 规范的实现之一，核心抽象是 `Publisher` 的两种形态：`Mono` 表示 0 或 1 个元素，`Flux` 表示 0 到 N 个元素。责任链上的操作符是惰性的，只有被订阅（`subscribe()`）才真正执行；WebFlux 与 Spring Cloud Gateway 的框架层会在合适的时机替代码发起订阅，过滤器里声明的通常是「被订阅后才跑」的 Reactor 管道。

### 冷流与热流

冷流（Cold Publisher）每次被订阅都从头执行一遍数据源逻辑，不同订阅者各自拿到一份结果，比如 `Mono.fromCallable(...)`、`WebClient` 的请求、`ReactiveRedisTemplate` 的查询。热流（Hot Publisher）不依赖订阅者触发，数据到了就广播给当前订阅者，晚订阅的人收不到之前的数据，典型例子是 `Sinks.many().multicast()`、网络事件桥接成的流。

冷流被订阅两次就会执行两次，鉴权过滤器里把同一个 token 校验结果既用来放行又用来写审计日志时，如果没有先 `cache()` 或 `share()`，下游会收到两次 Redis 查询。热流需要自己管理背压与订阅生命周期，网关里更常见的是把冷流通过 `cache()`、`replay()` 复用，或把并行分支用 `zip`、`flatMap` 组合起来。

### 线程切换：subscribeOn 与 publishOn

Reactor 不会自动把操作符扔到别的线程，线程切换由调度器（`Scheduler`）显式完成，常用的是 `subscribeOn` 与 `publishOn`：

| 操作符 | 影响范围 | 生效位置 | 典型用途 |
|---|---|---|---|
| `subscribeOn(Schedulers.boundedElastic())` | 订阅动作与上游数据源执行所在的线程 | 位置不敏感，链上通常只留一个；多个时最靠近源头的一个起决定作用 | 把旧阻塞客户端包进 `Mono.fromCallable` 后隔离到弹性线程池 |
| `publishOn(Schedulers.parallel())` | 该操作符之后的下游回调所在线程 | 只影响写在它之后的操作符 | 把一段 CPU 计算挪离 I/O 线程 |

`boundedElastic` 是线程数有上限、任务可排队的弹性线程池，专为隔离遗留阻塞代码准备，不是免费的并发；大量请求都切过去同样会把池子打满并堆积队列。`parallel` 的线程数固定为 CPU 核数，只适合短小的计算任务，在上面阻塞一样有害。`Schedulers.immediate()` 表示当前线程直接执行，`Schedulers.fromExecutor(...)` 可以适配已有线程池。业务代码里更推荐用非阻塞 I/O 本身，而不是把阻塞调用包装一层 `subscribeOn` 就当作响应式。

### 常用操作符与并发语义

| 操作符 | 作用 | 需要留意的点 |
|---|---|---|
| `map` | 同步地把元素 1:1 转换 | 函数体内不要做阻塞 I/O；抛异常会转成错误信号 |
| `flatMap` | 把每个元素映射成新的流并并发订阅 | 默认并发度 256，输出不保证顺序；下游调用会在并发下放大 |
| `concatMap` | 按顺序串行订阅内部流 | 保证顺序但吞吐受单元素耗时限制；也可用 `flatMapSequential(fn, concurrency)` 并发执行、按源顺序输出 |
| `switchIfEmpty` | 源流正常结束但没有元素时切换到备用流 | 源流抛错不会触发它，也不会触发源流产生元素但为空集合的场景（集合本身是一个元素） |
| `onErrorResume` | 捕获某类错误并切换到备用流 | 配合 `ResponseStatusException` 或降级值使用，注意别吞掉需要观测的错误 |
| `timeout(Duration)` | 在指定时间内没有下一个信号就发 `TimeoutException` | 只限制相邻信号间隔，整体耗时限制要结合调用方或 deadline |
| `retryWhen` / `retry(n)` | 出错后重新订阅源流 | 仅用于幂等操作，必须配退避与次数上限，避免重试风暴 |
| `then` / `zip` / `Mono.when` | 串联不关心结果的步骤、合并独立结果、等待多个流完成 | `zip` 会把多个冷流一起订阅；注意每个源的背压与取消传播 |

`flatMap` 的并发度参数决定同时订阅多少个内部流，`flatMap(fn, 8)` 把在途下游调用限制到 8 个，乱序依旧。需要保序又不想完全串行时用 `flatMapSequential(fn, concurrency)`，它会并发订阅，但把结果按源顺序排队输出，缓存本身也有内存代价。`concatMap` 在「同一用户的写操作为了顺序」这类场景更合适；只追求吞吐并且下游能承受并发时再放开 `flatMap` 的并发度，否则很容易在网关里把后端服务打满。

### 背压

背压（Backpressure）是消费者向生产者表达需求量的机制：Reactive Streams 协议里订阅者通过 `request(n)` 告知上游最多能接收多少元素，通过 `cancel()` 中止；操作符负责把需求向上游传播，并限制自身预取（prefetch）与缓冲的数量。`Flux` 上的 `limitRate(n)` 可以把下游一次请求的批量压小，`onBackpressureBuffer`、`onBackpressureDrop`、`onBackpressureLatest` 用在不同策略的边界上，其中无界缓冲版本不能用在流量不可控的网关入口。

背压不等于内存安全。网关里客户端上传慢、下游响应慢时，Netty 通过关闭自动读取把压力传回连接；一旦中间插入了 `DataBufferUtils.join`、无界缓冲、无并发限制的 `flatMap`，背压链条就断了，内存会直接上涨。`Flux` 的 `prefetch` 与 `flatMap` 的并发度都是会乘以每连接内存的参数，需要结合连接数评估。

### Context 传递

Reactor 的 `Context` 是挂在订阅链上的不可变键值容器，用来替代 `ThreadLocal` 在异步链路里传递请求级数据（租户 ID、traceId、用户身份）。写入用 `contextWrite`，它把数据提供给上游（更靠近源头的操作符）通过 `deferContextual(ctx -> ...)` 或 `transformDeferredContextual` 读取；普通操作符里不能直接取 Context，需要显式读取。网关过滤器把请求头里的追踪 ID 写入 Context 的写法：

```java
String traceId = exchange.getRequest().getHeaders().getFirst("X-Trace-Id");
String finalTraceId = traceId != null ? traceId : UUID.randomUUID().toString();

return chain.filter(exchange)
        .contextWrite(Context.of("traceId", finalTraceId));
```

`ThreadLocal` 和依赖它的 MDC 不会随 `publishOn` 或 `subscribeOn` 自动跨线程，`ThreadLocal` 里存的东西在下一个线程上往往读到 `null`，甚至读到上一个请求残留的值。日志 MDC 由 Micrometer Context Propagation 把 ThreadLocal 访问器接到 Reactor Context 上，开启 `Hooks.enableAutomaticContextPropagation()` 并配置好 SLF4J 访问器后，操作符切换线程时 MDC 才能被恢复；自定义逻辑则读取 Reactor Context 或 `ServerWebExchange` 的 attributes，而不是假定当前线程还能拿到 ThreadLocal。

## Spring Cloud Gateway 架构

网关按「路由匹配 → 过滤器链 → 转发 → 写回响应」处理请求，核心链路如下：

```text
Client
  -> Reactor Netty Server
  -> RoutePredicateHandlerMapping（按 order 遍历 Route，选出第一条匹配的）
  -> FilteringWebHandler（合并 GlobalFilter 与路由的 GatewayFilter，按 order 排序）
  -> 鉴权 / 改写请求头 / 限流 / StripPrefix 等过滤器
  -> NettyRoutingFilter（Reactor Netty HttpClient，转发到 uri）
  -> ReactiveLoadBalancerClientFilter（uri 为 lb:// 时选择实例）
  -> 下游服务
  -> NettyWriteResponseFilter（写回响应）
  -> Client
```

### Route 与 Predicate

Route 是网关配置的最小转发单元，包含 `id`（唯一标识，也用于指标和日志）、`uri`（目标地址，`http://`、`https://`、`lb://服务名` 等）、`predicates`（匹配条件）、`filters`（只对该路由生效的过滤器）以及 `order`、`metadata`。一条路由上的多个 Predicate 是「与」关系，全部匹配才命中；同一个 Predicate 写成多个条目同样是「与」，不会变成「或」。

| Predicate | 匹配依据 | 示例 |
|---|---|---|
| `Path` | 请求路径，支持 Ant 风格与 `{id}` 路径变量 | `Path=/api/users/**` |
| `Method` | HTTP 方法 | `Method=GET,POST` |
| `Query` | 查询参数是否存在或等于指定值 | `Query=debug,true` |
| `Header` | 请求头是否存在或匹配正则 | `Header=X-Tenant, \\d+` |
| `Host` | Host 头，支持通配符与模板变量 | `Host=**.example.com` |
| `Cookie` | Cookie 是否存在或匹配正则 | `Cookie=session, [A-Za-z0-9]+` |
| `After` / `Before` / `Between` | 基于当前时间的窗口 | `After=2026-01-01T00:00:00+08:00[Asia/Shanghai]` |
| `RemoteAddr` / `XForwardedRemoteAddr` | 来源 IP 或经代理转发的客户端 IP | `RemoteAddr=192.168.1.0/24` |
| `Weight` | 同组路由按权重分流 | `Weight=gray-group,80` 与 `Weight=gray-group,20` |

### Filter、order 与路由优先级

GatewayFilter 作用在单条路由上，通常在 YAML 的 `filters` 里声明，也可以用 `RouteLocator` 的 Java DSL 链式添加；GlobalFilter 是 Spring Bean，自动应用到所有路由。两者在 `FilteringWebHandler` 里合并成一条链，按 `getOrder()` 或 `@Order` 的数值升序执行：数值小的先执行，前置逻辑在 `chain.filter(exchange)` 之前，后置逻辑写在返回的 `Mono` 的 `then`、`doFinally` 里。

| 类别 | 作用范围 | 注册方式 | 典型例子 |
|---|---|---|---|
| GatewayFilter | 单条路由 | 路由配置的 `filters` 或自定义 `GatewayFilterFactory` | `StripPrefix`、`RewritePath`、`Retry`、`AddRequestHeader`、`CacheRequestBody` |
| GlobalFilter | 全部路由 | 实现 `GlobalFilter` 并注册为 Bean | JWT 校验、全链路追踪、统一响应头、审计日志 |

自定义鉴权过滤器通常比内置路由过滤器更早执行，order 设为负数（例如 `-100`）。内置过滤器的相对顺序大致是：`RouteToRequestUrlFilter` 在 10000 附近把路由 uri 解析为真实 URL，`ReactiveLoadBalancerClientFilter` 在其后约 10150 选择 `lb://` 实例，`NettyRoutingFilter` 接近最大整数负责真正转发，`NettyWriteResponseFilter` 的 order 为 `-1` 负责把下游响应写回客户端。自定义过滤器想要拿到已经解析好的目标 URL，就必须排在这些过滤器之后；想要在转发前短路请求或改写目标 uri，则要排在它们之前。

多条 Route 同时匹配时，`RoutePredicateHandlerMapping` 按 `order` 升序排序后取第一条命中的路由，数值越小优先级越高。默认路由 order 为 0，匹配顺序不靠路径长短或配置书写顺序来保证；`/api/**` 与 `/api/users/**` 同时存在时应显式给前者的 order 调大（或给后者设置更小值），否则请求可能先被宽泛的路由截走。灰度分流用的 `Weight` 路由组和发现组件自动生成的路由同理，都要显式规划 order，避免与手写路由抢同一批路径。

### 基于 Nacos 的服务发现路由

配置 `lb://user-service` 作为 `uri` 时，网关并不直接连接某个地址，而是把服务名下发给 Spring Cloud LoadBalancer，由其从注册中心（例如 Nacos）拿到实例列表，经负载均衡选出一个实例后改写请求 URL，再交给 `NettyRoutingFilter`。Nacos 侧需要引入 `spring-cloud-starter-alibaba-nacos-discovery`，网关侧需要 `spring-cloud-starter-loadbalancer`；Netflix Ribbon 已经退出主链路，不需要也不应该再引入。

```yaml
spring:
  application:
    name: api-gateway
  cloud:
    nacos:
      discovery:
        server-addr: 127.0.0.1:8848
    gateway:
      discovery:
        locator:
          enabled: true
          lower-case-service-id: true
      routes:
        - id: user-api
          uri: lb://user-service
          order: 0
          predicates:
            - Path=/api/users/**
            - Method=GET,POST
          filters:
            - StripPrefix=1
            - AddRequestHeader=X-Gateway, api-gateway
            - name: Retry
              args:
                retries: 1
                methods: GET
                series: SERVER_ERROR
                backoff:
                  firstBackoff: 50ms
                  maxBackoff: 300ms
                  factor: 2
```

`discovery.locator.enabled: true` 会为 Nacos 中的每个服务自动生成一条路由：默认以服务名为路径前缀（开启 `lower-case-service-id` 后改为小写），把前缀通过 `RewritePath` 去掉一段再转发到 `lb://服务名`。它省掉了逐服务手写路由，但自动路由与手写路由可能匹配同一路径，需要给手写路由设置更小的 order，或关闭 locator 改用显式路由。Spring Cloud Gateway 4.2 起这组配置正在迁往 `spring.cloud.gateway.server.webflux.*` 前缀，旧前缀仍有兼容，实际项目以所用版本的配置元数据为准。

全局 HTTP 客户端的连接与响应超时单独配置，不属于单条路由的 `filters`：

```yaml
spring:
  cloud:
    gateway:
      httpclient:
        connect-timeout: 2000
        response-timeout: 5s
```

### 自定义 GlobalFilter：JWT 校验与请求头改写

下面的 GlobalFilter 从 `Authorization: Bearer ...` 取 token，用非阻塞方式校验后把用户信息写入内部请求头，再继续过滤器链。`jwtService.parse` 返回 `Mono`，本地验签可以是 `Mono.fromCallable` 包一层纯 CPU 计算，需要远程校验时用 `WebClient`；绝不能在过滤器里调用阻塞的认证 SDK。

```java
@Component
@RequiredArgsConstructor
public class JwtAuthFilter implements GlobalFilter, Ordered {

    private final JwtService jwtService;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String token = resolveToken(exchange.getRequest());
        if (token == null) {
            return reject(exchange, HttpStatus.UNAUTHORIZED, "missing token");
        }
        return jwtService.parse(token)
                .flatMap(claims -> {
                    ServerHttpRequest request = exchange.getRequest().mutate()
                            .headers(headers -> {
                                headers.remove("X-User-Id");
                                headers.remove("X-User-Roles");
                            })
                            .header("X-User-Id", claims.userId())
                            .header("X-User-Roles", String.join(",", claims.roles()))
                            .build();
                    return chain.filter(exchange.mutate().request(request).build());
                })
                .onErrorResume(InvalidTokenException.class,
                        e -> reject(exchange, HttpStatus.UNAUTHORIZED, "invalid token"));
    }

    private String resolveToken(ServerHttpRequest request) {
        String header = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            return null;
        }
        return header.substring(7);
    }

    private Mono<Void> reject(ServerWebExchange exchange, HttpStatus status, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        byte[] body = ("{\"error\":\"" + message + "\"}").getBytes(StandardCharsets.UTF_8);
        DataBuffer buffer = response.bufferFactory().wrap(body);
        return response.writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
```

客户端带来的 `X-User-Id`、`X-User-Roles` 必须先删除再由网关写入，否则伪造请求头可以绕过鉴权；登录、健康检查等白名单路径在解析 token 前放行。过滤器实现 `Ordered` 并返回负数，才能保证在路由解析与转发过滤器之前完成鉴权并短路非法请求。短路时直接写响应并返回 `Mono<Void>`，不要再调用 `chain.filter`。

## 响应式链路里访问 Redis 与服务

网关的过滤器、限流器和鉴权组件如果需要读写 Redis，应使用响应式客户端：`ReactiveStringRedisTemplate`（或自定义序列化的 `ReactiveRedisTemplate`）由 `spring-boot-starter-data-redis-reactive` 自动配置，底层是支持响应式的 Lettuce；需要分布式对象、布隆过滤器等 Redisson 能力时用 `redisson-reactive` 的 `RedissonReactiveClient`，它返回的 `RBucketReactive`、`RMapReactive` 等同样暴露 `Mono` / `Flux`；直接使用 Lettuce 时通过连接上的 `reactive()` 拿到 `RedisReactiveCommands`，按 `Mono` 与 `Flux` 组合命令。三条路选一条即可，不要在同一过滤器里混用 `StringRedisTemplate`、`RedissonClient` 这类阻塞客户端。

```java
@Component
@RequiredArgsConstructor
public class SessionFilter implements GlobalFilter, Ordered {

    private final ReactiveStringRedisTemplate redis;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String token = exchange.getRequest().getHeaders().getFirst("X-Session");
        if (token == null) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }
        return redis.opsForValue().get("session:" + token)
                .switchIfEmpty(Mono.error(new IllegalStateException("session not found")))
                .flatMap(userId -> chain.filter(exchange.mutate()
                        .request(request -> request
                                .headers(headers -> headers.remove("X-User-Id"))
                                .header("X-User-Id", userId))
                        .build()))
                .onErrorResume(IllegalStateException.class, e -> unauthorized(exchange));
    }

    private Mono<Void> unauthorized(ServerWebExchange exchange) {
        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
        return exchange.getResponse().setComplete();
    }

    @Override
    public int getOrder() {
        return -50;
    }
}
```

上面示例为了缩短篇幅把错误响应简化为只设状态码；实际代码应与 JWT 过滤器一样写出明确的错误体。Redis 连接本身复用一个连接工厂，命令按订阅发起，慢命令或大 key 扫描依然会阻塞 Redis 服务端并拖慢所有依赖它的请求，网关侧的缓存查询要避免 `KEYS`、无界 `HGETALL` 与超大 value。

网关的职责边界是路由、鉴权、限流、请求头改写和协议适配，业务数据库读写不应放进网关过滤器。JDBC 没有响应式实现，R2DBC 虽能提供响应式数据库访问，但把事务与领域查询放到网关会让网关变成第二个业务服务；需要用户、权限、租户配置时，优先调后端的认证或配置服务。网关里访问其他服务用 `WebClient`（需要按服务名负载均衡时给 `WebClient.Builder` 加 `@LoadBalanced`），不要用 `RestTemplate`、`RestClient` 或阻塞式 OpenFeign 客户端。

确实存在无法替换的阻塞 SDK（例如早期 SDK 只有同步接口）时，隔离写法是把调用放进 `Mono.fromCallable`，用 `subscribeOn(Schedulers.boundedElastic())` 切离事件循环，同时在 `flatMap` 上限制并发、加超时和熔断：

```java
Mono<Result> call = Mono.fromCallable(() -> legacySdk.call(param))
        .subscribeOn(Schedulers.boundedElastic())
        .timeout(Duration.ofSeconds(2));
```

这种写法是用弹性线程池换兼容性，调用量一大仍会耗尽线程与内存，能换响应式客户端就换。

## 与 Servlet 体系混用

Spring Cloud Gateway 的 WebFlux 版本依赖 `spring-boot-starter-webflux`，不能与 `spring-boot-starter-web` 在默认配置下共存。两者同时在类路径时，Spring Boot 会按 Servlet 应用启动（`WebApplicationType.SERVLET`），Gateway 的响应式自动配置不生效或启动时报不兼容；排查时看启动日志里的 `web-application-type` 与是否加载了 DispatcherServlet 即可。正确做法是网关只引 `spring-boot-starter-webflux`，把 `spring-boot-starter-web` 从依赖（包括传递依赖）里排除；某些共享模块强制拉入 Servlet 且确认不需要 MVC 时，可用 `spring.main.web-application-type=reactive` 强制选定响应式 Web 应用类型。

```properties
spring.main.web-application-type=reactive
```

强制切换只解决「启动成哪种应用」，不会让依赖 Servlet API 的代码在 WebFlux 下工作：`HttpServletRequest`、Servlet Filter、JSP、`WebMvcConfigurer`、基于 Servlet 的 Spring Security 配置都不再可用，应换成 `ServerWebExchange`、`WebFilter`、`SecurityWebFilterChain`。Spring Cloud Gateway 另有基于 Servlet 的 WebMVC 版本，它用另一套依赖与模型（可配虚拟线程），和这里的 WebFlux 网关不是同一套过滤器体系，选型时不要混用文档。

| 关注点 | Spring MVC（Servlet） | Spring WebFlux |
|---|---|---|
| 默认容器 | Tomcat / Jetty（Servlet） | Reactor Netty |
| 请求上下文对象 | `HttpServletRequest` | `ServerWebExchange` |
| 过滤器/拦截器 | `Filter`、`HandlerInterceptor` | `WebFilter`、`GlobalFilter`、`GatewayFilter` |
| 请求级数据传递 | `ThreadLocal`、request attribute | Reactor Context、exchange attribute |
| 安全配置入口 | `SecurityFilterChain` | `SecurityWebFilterChain` |
| 控制器返回 | 普通对象、`Callable`、`DeferredResult` | `Mono`、`Flux` |

## Sentinel 网关流控

Sentinel 提供 Spring Cloud Gateway 适配器，通过 `SentinelGatewayFilter`、`GatewayFlowRule` 与 API 分组定义按路由或自定义请求属性做限流、熔断和热点参数控制，规则数据源与异常响应另行配置。

## 常见坑

### 日志与监控在事件循环上阻塞

Logback 默认的同步 appender 会把日志写到磁盘、控制台或远程日志服务，磁盘慢、日志盘打满或同步网络 appender 超时都会直接卡住 Event Loop。网关日志应使用带上限队列的异步 appender，关闭或减少逐请求正文打印，避免在大请求体上做 `log.info(body)`；Micrometer 指标不要用原始路径或用户 ID 做高基数 tag，应使用路由 ID 与归一化后的路径模板。同步调用 JMX、远程配置客户端或阻塞式审计服务同样会拖慢事件循环。

### ThreadLocal 与 MDC 失效

在过滤器入口把 traceId 写进 `ThreadLocal` 或 MDC，执行到 `publishOn` 之后的回调、或 Netty 的另一个回调线程时就读不到了；线程复用还会让相邻请求看到错误值。请求级数据放 Reactor Context 或 `ServerWebExchange` attributes，日志 MDC 依赖 Micrometer Context Propagation 与 `Hooks.enableAutomaticContextPropagation()` 从 Context 恢复，或者改写日志 appender 的上下文读取方式。自定义线程池时要显式桥接 Context，否则同样断链。

### 忘记订阅与游离订阅

Reactor 的冷流不订阅就不执行，过滤器返回的 `Mono` 由框架订阅，但过滤器内部顺手创建的旁路流（审计日志、异步通知）如果不 `return` 也不组合进主链，就永远不会执行；随手写 `.subscribe()` 又会让它脱离请求生命周期，出错无人处理、主响应先返回、日志里只剩 `Operator called default onErrorDropped`。旁路操作要返回并串联：不关心结果用 `.then(...)` 或 `Mono.when(...)`，需要并行用 `flatMap` / `zip` 合并；只有测试代码才用 `block()` 或 `StepVerifier` 等待结果。

### flatMap 并发与打爆下游

`flatMap` 默认并发度是 256，一个请求里若再嵌套 `flatMap` 或对集合展开，瞬时在途连接可能成百上千；大量网关实例叠加后下游连接池、线程池和 Redis 会一起被打满。对每个下游调用限定并发（`flatMap(fn, n)`）、超时和熔断，按需选择保序的 `concatMap` 或 `flatMapSequential`，并且把重试也计入并发上限。网关自身的限流只能挡住入口流量级，挡不住过滤器内部对下游的调用放大。

### 超时与重试

超时至少有三层：Reactor 操作符的 `timeout`、Gateway 全局的 `httpclient.response-timeout` 与连接超时、下游服务自己的超时。上游超时不应短于下游合理处理时间，也不应让每层各自重试导致重试次数相乘；重试只对幂等的 `GET` 等请求开启，并配置退避与重试次数上限，错误地把 POST 重试会造成重复下单。客户端断开后 Reactor 链应随取消信号中止，转发调用和超时计时器应随之释放，而不是继续占用下游连接。

### 大请求体与 DataBuffer 泄漏

用 `DataBufferUtils.join` 或 `CacheRequestBody` 在过滤器里读取完整请求体，会把整个 JSON 或文件上传缓存在堆外内存里，几百 MB 的上传并发几个就能把网关拖到 OOM；这类逻辑只应出现在确实需要读取小请求体的鉴权或签名过滤器上，并配合大小上限、内容类型限制与路由范围。读过的 `DataBuffer` 要按引用计数释放，包装响应体做加密或日志时，对 `DataBuffer` 的 `retain()` 与 `release()` 必须成对，漏释放表现为 Netty 的直接内存持续增长与 leak 警告，提前释放则会让下游读到空数据。转发大文件或流式响应时让数据块沿过滤链流过，不要聚合成一个大 buffer。

## 与 Nginx / Envoy 的分工

Nginx、Envoy 这类边缘网关运行在七层代理层，擅长 TLS 终结、HTTP/2 与 HTTP/3、连接与 TLS 会话复用、静态资源、DDoS 与 WAF、通用 L4/L7 转发，以及以 xDS 控制面驱动的服务网格数据面（Envoy sidecar 做 mTLS 与细粒度流量治理）；它们不懂 Java 业务语义，也不负责 JWT 业务鉴权、按用户角色改写内部请求头或调用认证服务。Spring Cloud Gateway 是应用层网关：依赖 Spring 生态做服务发现路由、业务鉴权、按路由限流、请求响应改写与审计，适合放在边缘代理之后，由 Nginx / Envoy 承接公网入口，再由 Spring Cloud Gateway 按 Java 规则分发到各个微服务；微服务之间的治理需求逐渐复杂时，再把通用部分下沉到服务网格，而不是把所有逻辑堆进网关过滤器。
