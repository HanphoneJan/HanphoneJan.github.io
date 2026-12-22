---
title: RabbitMQ
description: Erlang 实现的 AMQP 0-9-1 消息代理：交换机与队列模型、确认与重试机制、消息可靠性的三道闸门，以及与 Kafka 在吞吐与路由上的差异。
sidebar_position: 14
---

RabbitMQ 是用 Erlang 编写的独立消息代理进程（broker）。它实现了 AMQP 0-9-1 协议（另有 STOMP、MQTT、AMQP 1.0、Stream 等协议插件），生产者和消费者都以客户端身份通过 TCP 连上来收发消息。Erlang 的轻量进程和 supervisor 树让 broker 擅长维持大量并发连接，也让单机吞吐的上限通常低于以顺序写日志为核心的 Kafka。

## 核心模型

AMQP 0-9-1 把一次消息传递拆成几个命名对象：

| 对象 | 作用 |
|---|---|
| Producer | 发布消息的客户端，只负责把消息发给交换机 |
| Exchange | 交换机，按类型与绑定规则把消息路由到队列，自身不存消息 |
| Binding | 绑定，记录「交换机 → 队列」的规则，topic 类型还绑定一个匹配模式 |
| Queue | 队列，消息实际排队和存储的地方，消费端从这里取 |
| Consumer | 消费者，订阅队列并逐条拉取或接收推送的消息 |
| Connection | 到 broker 的 TCP 连接，复用成本高 |
| Channel | 连接上的逻辑通道，绝大多数 AMQP 操作都在 channel 上完成；客户端应每个线程或每次消费复用自己的 channel，而不是每条消息开一个连接 |

生产者只面向 Exchange 发布消息，不直接写队列（默认交换机除外）。消息带一个 routing key，Exchange 按类型和绑定把消息投到一个或多个 Queue，Queue 再推送给订阅它的 Consumer。同一个队列被多个消费者订阅时，消息按轮询等策略分发，每条消息只给其中一个消费者。

连接内部还有 virtual host（vhost）这一层隔离。一个 broker 可以划多个 vhost，各自有独立的交换机、队列、绑定和权限，客户端在连接时指定 vhost；不同环境的测试与生产、不同业务线常靠 vhost 隔开。用户在各 vhost 上分别授权 read、write、configure，权限错误在连接或声明阶段就会暴露，而不是等到发布时才报错。

常用 AMQP 方法按阶段分布：

| 阶段 | 方法 | 说明 |
|---|---|---|
| 声明 | `exchangeDeclare` / `queueDeclare` / `queueBind` | 定义拓扑，幂等但参数必须一致 |
| 发送 | `basicPublish` / `confirmSelect` | 发布消息；开启 confirm 后 broker 回 ack/nack |
| 路由兜底 | `basicReturn` | mandatory 消息不可路由时退回生产者 |
| 消费 | `basicConsume` / `basicDeliver` / `basicGet` | 订阅推送或主动拉一条 |
| 确认 | `basicAck` / `basicNack` / `basicReject` | 消费端反馈结果 |
| 流控 | `basicQoS` / `channel.flow` | prefetch 与暂停投递 |
| 关闭 | `queueDelete` / `exchangeDelete` / `channelClose` | 删除拓扑或释放 channel |

客户端通常把拓扑声明放在应用启动时执行（Spring 的 `RabbitAdmin`、或 `@Bean Queue/Binding/Exchange` 在连接建立后声明）。生产环境往往不让应用自动声明生产队列，而由运维或发布流程先创建并配合 policy 管理，应用只消费与发布，减少不同服务对同名队列参数打架的机会。policy 是 broker 侧按名称或模式给队列批量附加参数的机制，例如统一给某种前缀的队列设置 TTL、DLX 或副本数，优先级高于队列声明参数，调整时也比修改代码灵活。

## Exchange 类型

- **direct**：routing key 与绑定键完全相等才路由。最常用于点对点任务和按业务键分流。
- **fanout**：忽略 routing key，广播给所有绑定到该交换机的队列，用于事件通知、缓存失效广播。
- **topic**：绑定键是点分单词组成的模式，`*` 匹配恰好一个单词，`#` 匹配零个或多个单词。例如 `order.#` 匹配 `order.created` 与 `order.pay.success`，`order.*.paid` 只匹配三段中的第二段是任意单词的键。
- **headers**：不按 routing key，而按消息 headers 键值对与绑定参数匹配，`x-match=all` 要求全部匹配、`any` 要求任一匹配。路由信息已在 headers 里时有用，但可读性和性能不如 topic。

另有几个内置交换机：

- 默认交换机（默认名为空字符串）：把消息按 routing key 直接投到同名队列，队列不存在消息就被丢弃。初学者发的「消息去哪了」多半是这一步。
- `amq.direct` / `amq.topic` / `amq.fanout` / `amq.headers`：预置交换机，行为与对应类型一致。
- `amq.rabbitmq.trace`：开启 tracing 插件后用于把消息复制一份发给追踪队列。

队列声明参数决定队列的真实行为，声明同名队列时参数必须与首次声明完全一致，否则报 `406 PRECONDITION_FAILED`：

| 参数 | 含义 |
|---|---|
| `durable` | 队列元数据持久化到磁盘，broker 重启后队列仍在（消息本身是否留存还看消息是否持久化） |
| `exclusive` | 仅声明它的连接可用，连接断开队列自动删除，适合临时回调队列 |
| `autoDelete` | 最后一个消费者取消订阅后队列自动删除 |
| `arguments` | 绑定队列策略：消息 TTL、最大长度、溢出行为、死信交换机、队列类型（`x-queue-type` 为 `classic`/`quorum`/`stream`）、单活消费者等 |

## 一条消息的生命周期

```
Producer
  | basicPublish(exchange, routingKey, props, body)
  v
Exchange --(binding 匹配)--> Queue --(basicDeliver/basicGet)--> Consumer
  |                            |                                  |
  |                            +-- 队列满 / TTL 过期 / 拒收不重入 --+--> DLX
  +-- 无队列可投时，mandatory 消息退回给生产者（若开启）
```

确认（ack）发生在最后一段：消费者从队列拿到消息、业务处理完成后，向 broker 发送 `basicAck`，broker 才把这条消息从队列中移除。在此之前消息一直算「未确认」（unacked），消费者连接断开时会被重新入队。

管理界面和 `rabbitmqctl list_queues` 里能看到队列的几列计数，它们对应消息所在的阶段：

- ready：已入队、等待投递的消息数，路由和持久化都已完成。
- unacked：已经投给消费者但还没收到 ack 的消息数，占用队列内存配额；消费者断开后这部分会回到 ready。
- consumers：当前订阅该队列的消费者数量。

投递方式有两种。`basicConsume` 是长期订阅，broker 主动推送，适合常驻消费服务，prefetch 限制在途数量；`basicGet` 是单条拉取，不订阅、不占用 prefetch，常用于排查或低频批处理，循环拉取效率低，不要用它写高吞吐消费器。无论哪种，消息被投出后都进入 unacked，除非队列声明为 autoDelete 且无人消费或消息在队列阶段就过期死信。

## 消费确认

消费端有两种确认模式：

- `autoAck=true`（AMQP 的 no-ack）：broker 把消息一写进 socket 就视为已消费，不等业务结果。消费者进程崩溃、处理抛异常、消费者被重启，这批消息全部丢失。它只适合可以丢的日志或指标上报。
- 手动确认：消费代码拿到投递标签（delivery tag）后显式调用：
  - `basicAck(deliveryTag, multiple)`：确认；`multiple=true` 把该 channel 上小于等于它的所有未确认消息一起确认。
  - `basicNack(deliveryTag, multiple, requeue)`：拒绝，`requeue=true` 放回队列，`false` 丢弃或按队列的死信策略处理。
  - `basicReject(deliveryTag, requeue)`：单条拒绝，语义同 nack 的单条版本。

几个必须知道的后果：

- **requeue 不做退避**。处理失败后 `basicNack(..., requeue=true)` 会立刻把消息放回队列，马上又投出来，形成没有间隔的死循环，CPU 和日志被同一批坏消息刷满。重试要么在消费端做有限次原地重试再确认或进死信，要么靠延时队列；不要把无条件的 requeue 当作重试。
- **unacked 消息有上限**，由 prefetch（`basicQoS`）控制。`basicQoS(prefetchCount=250, global=false)` 表示该 channel 上的每个消费者最多同时持有 250 条未确认消息，达到上限 broker 不再投递。RabbitMQ 3.x 默认就是每个新消费者 250；设得太大会让所有消息堆在消费者内存里而不是队列里，一个慢消费者可能把整批任务占住，也让队列堆积在管理界面看起来「消费很快」其实只是全进了内存。按单条处理成本设成 1 到几十比较常见。`global=true` 作用于整个 channel 而非单个消费者，行为容易混淆，一般不用。
- 消费者并发靠同一个队列上开多个消费者（多实例、多线程或单连接多 channel）实现。多条消息被并行处理，天然不保证全局顺序；并发度和 prefetch 共同决定在途消息数。Spring 里由 `concurrency` / `maxConcurrency` 控制消费者数量。

手动确认要在业务完成后发；如果在处理前 ack，效果等于自动确认，崩溃照样丢消息。数据库事务与 MQ 确认之间也不是原子的，这是「至少一次」语义的来源，下游需要幂等。

## 发送可靠性

生产端最容易忽略的是「发布」本身没有回执：`basicPublish` 只是写给 socket，交换机不存在、路由不到队列、broker 落盘前宕机，客户端都不会知道。

**Publisher confirm** 让 broker 对每条消息回应一次确认（成功写入队列后 `basicAck`，否则 `basicNack`）：

- 单条确认 `waitForConfirmsOrDie()`：每发一条就阻塞等一次，安全但吞吐差。
- 批量确认：攒若干条发 `waitForConfirms()`，成功返回，任一条失败抛异常；批量确认失败时无法定位是哪一条，只能整批重发，因此需要幂等。
- 异步回调最常用：开启 confirm 模式后注册回调，broker 确认到达时按 sequence 编号回调，生产者不阻塞，失败时自行补偿或重发。

**mandatory 与 alternate exchange** 处理「消息到了 broker，但没有队列接收」的情况。`mandatory=true` 时不可路由的消息会通过 `basic.return` 退回生产者；只设置 mandatory 而不监听退回会更糟，消息被静默丢弃。也可以在声明交换机时设置 `alternate-exchange` 参数，把不可路由的消息转到一个备用交换机（通常是 fanout），再由它送入兜底队列供排查。

**消息持久化** 需要两侧都落实：交换机与队列声明为 `durable=true`，消息发布时 `deliveryMode=2`（持久化）。只设队列 durable 而消息是 transient，重启后队列还在但消息没了。持久化消息在 confirm 成功后才保证已刷盘；对性能和磁盘占用有成本，可以按业务选择。

**事务**（`txSelect` / `txCommit` / `txRollback`）同步且性能差，只在极少数强一致嵌入场景考虑，生产环境用 publisher confirm 代替；也不要把它和 confirm 混用。

所谓「不丢消息」是三段独立的保证，缺任何一段都会漏：

1. 生产端：开启 publisher confirm 并处理失败；不可路由的消息用 mandatory 或 alternate exchange 兜住。
2. broker：队列与消息都持久化，并部署可复制的队列（Quorum Queue），否则 broker 节点磁盘坏了消息仍会丢。
3. 消费端：手动 ack，业务成功后再确认；失败走有限重试加死信，而不是无限 requeue。

即使三段齐备，仍然是「至少一次」：confirm 超时或消费 ack 丢失时消息会重投，消费端按业务主键做幂等（去重表、唯一索引、状态机判断）。

发布端常见的补偿写法是「本地消息表 + 异步重发」：业务事务里同时写业务表和待发消息表，事务提交后由定时任务或事务消息流程发送到 MQ，confirm 成功后标记已发送，失败则按退避策略重试。相比在业务事务里直接 `send` 再猜是否成功，这种方案把「业务成功」和「消息已到 broker」拆成可恢复的两步，代价是消息有延迟，发送前宕机由任务补发。另一个方向是业务先提交再发消息，发失败就靠任务扫表补偿；两种做法都需要消费端幂等来 absorb 重复。

网络或 broker 短暂不可用时，`RabbitTemplate` 默认可能直接抛异常，应用要决定是快速失败让上游重试，还是本地缓存后重发。开启 connect/listener 自动恢复能处理连接断开，但恢复期间的发送仍需业务侧处理；Spring 的 `RabbitTemplate` 默认启用 publisher returns 回调时，return 与 confirm 的顺序是 return 先到、confirm（nack）后到，日志里两者要一起看。

## 死信与重试

死信交换机（DLX）是普通交换机，只是通过队列参数指定：

- `x-dead-letter-exchange`：消息变成死信后投递到的交换机。
- `x-dead-letter-routing-key`：可选，改写 routing key，便于死信落到不同队列。
- `x-dead-letter-strategy`（Quorum Queue 下支持 `at-least-once` / `at-most-once`）。

三种情况消息进入死信：消费者 `basicReject`/`basicNack` 且 `requeue=false`、消息 TTL 过期、队列达到最大长度（通过 `x-max-length` 等限制，被挤出的 oldest 或 rejected 消息）。消费重试次数本身不在 broker 里记录，常见做法是两种：

- **重试队列加 TTL 回弹**：业务队列绑定死信到重试交换机，重试队列设 `x-message-ttl` 并在到期后通过自己的 DLX 回到业务队列，形成延时重试。每轮可读 `x-death` 头部里的 `count` 判断已重试几次，超过上限转入最终死信队列供人工处理。
- **单队列原地重试加计数**：用消息头记录重试次数，在消费端发生延迟重发。实现简单但占着消费线程，且头信息由应用维护。

RabbitMQ 官方有 delayed message 插件，也存在基于它的延迟队列方案；生产上更常见的是无插件的 TTL 加 DLX 组合。无论哪种，都要明确重试上限、退避时间、最终死信的落点和告警，并保证消费逻辑幂等——重试与重投都会让同一条消息被执行多次。

## 顺序性

RabbitMQ 只保证单条队列里「按入队顺序投递」，不保证业务处理顺序：

- 单队列单消费者且 prefetch 为 1 时，一条处理完确认后再取下一条，顺序才成立。
- 多个消费者并行处理同一队列，或 prefetch 大于 1，消息完成顺序会被打乱。
- 消费失败 requeue 会把消息放回队列，可能排到后续消息后面，顺序被打破。
- 交换机路由到多个队列，队列之间没有顺序关系。

需要按业务键保序时，按 key 做路由：把同一订单或同一用户的消息固定路由到同一个队列（direct 路由到按分片命名的队列，或 consistent hash exchange），每个队列只配一个消费者（单活）。这会牺牲并行度，扩容只能按分片增加队列。如果业务要求全局顺序或高吞吐回放，通常不是 RabbitMQ 的强项，应评估 Kafka 按分区保序的方案。

## 集群与高可用

单节点 broker 挂了，非持久化或未复制到其他节点的消息就不可用。RabbitMQ 的集群分两种朴素理解：

- **普通集群**：节点间复制的是元数据（队列定义、绑定、用户等），队列的实体和消息仍只存在声明它的那个节点上。客户端连到其他节点会被转发到 owner 节点。它解决的是管理面连通性和部分扩展性，不提供队列级高可用。
- **镜像队列（Mirrored Queue）**：经典队列在多个节点复制一份，3.9 起被标记为废弃，3.12 不再推荐，4.0 已移除，新系统不应使用。
- **仲裁队列（Quorum Queue）**：基于 Raft 的复制队列，`x-queue-type: quorum`，3 副本容忍一个节点故障，是当前官方推荐的高可用队列类型。它不支持 exclusive、非持久化等特性，也不支持随意 purge 之外的某些操作，声明时要明确队列类型。队列在多个节点上同步写入，延迟高于经典队列。
- **流式队列（Stream）**：`x-queue-type: stream`，消息追加到日志并按 offset 保存，支持多个消费者各自从不同位置读、重放，语义接近 Kafka，适合大吞吐事件流和需要回放的场景；这里只作为概念了解，选型时按实际版本能力验证。

节点间靠 Erlang 分布式通信，网络分区（partition）会让两组节点各自认为对方失联，若不做处理会出现脑裂和消息不一致。RabbitMQ 默认的 `pause_minority` 策略让少数派节点暂停服务以保一致，部署时节点数取奇数（3 或 5）、跨机架放置、保证网络延迟低且稳定，并配置分区处理策略。

## 端口与本地启动

| 端口 | 用途 |
|---|---|
| 5672 | AMQP 0-9-1 明文 |
| 5671 | AMQP over TLS |
| 15672 | 管理界面与 HTTP API（需启用 management 插件，镜像自带） |
| 4369 / 25672 | epmd 与 Erlang 节点间通信（集群） |
| 1883 / 8883 | MQTT 插件 |

官方镜像自带 management 插件，启动示例：

```bash
docker run -d --name rabbitmq \
  -p 5672:5672 -p 15672:15672 \
  -e RABBITMQ_DEFAULT_USER=admin \
  -e RABBITMQ_DEFAULT_PASS=change-me \
  rabbitmq:3.13-management
```

页面地址 `http://localhost:15672`。默认账号 `guest` 密码 `guest` 只允许从 localhost 登录，容器里或远程访问会直接报 `PLAIN login refused`，所以已习惯通过环境变量换账号；不设置时用 `rabbitmqctl add_user` 手工创建。生产中应改掉默认密码并限制 15672 只对内网开放。

## Spring AMQP 配置

Spring Boot 的 `spring-boot-starter-amqp` 封装了连接、`RabbitTemplate` 和监听容器。关键的可靠性配置在 `application.yml`：

```yaml
spring:
  rabbitmq:
    host: 127.0.0.1
    port: 5672
    username: admin
    password: change-me
    virtual-host: /
    publisher-confirm-type: correlated   # 开启异步 confirm
    publisher-returns: true              # 开启 mandatory 退回回调
    template:
      mandatory: true
    listener:
      simple:
        acknowledge-mode: manual         # 手动 ack
        prefetch: 10
        concurrency: 2
        max-concurrency: 8
        retry:
          enabled: false                 # 重试策略交给自己控制，避免与手动 ack 混淆
```

`publisher-confirm-type` 设为 `correlated` 后要给 `RabbitTemplate` 注册回调：

```java
@Bean
public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory) {
    RabbitTemplate template = new RabbitTemplate(connectionFactory);
    template.setMessageConverter(new Jackson2JsonMessageConverter());

    template.setConfirmCallback((correlationData, ack, cause) -> {
        if (!ack) {
            // 记录日志、落库或重发；correlationData 可用于定位业务消息
        }
    });

    template.setReturnsCallback(returned -> {
        // 消息已被 broker 接收但无法路由到队列，在这里告警
    });
    return template;
}

@Bean
public MessageConverter jsonMessageConverter() {
    return new Jackson2JsonMessageConverter();
}
```

`Jackson2JsonMessageConverter` 让消息体按 JSON 序列化并带上 `__TypeId__` 头，消费端可直接映射成 DTO/POJO。跨语言或长期演进时建议显式指定目标类型（如 `setTypePrecedence` 或自定义类映射），避免生产端类名变更导致消费端反序列化失败，也避免不可信消息触发类型加载。

手动 ack 的监听器写法：

```java
@RabbitListener(queues = "order.created")
public void onMessage(OrderEvent event, Channel channel,
                      @Header(AmqpHeaders.DELIVERY_TAG) long deliveryTag) throws IOException {
    try {
        orderService.handle(event);
        channel.basicAck(deliveryTag, false);
    } catch (BusinessRejectException e) {
        // 明确不重试，直接进死信
        channel.basicNack(deliveryTag, false, false);
    } catch (Exception e) {
        // 有限次重试后进死信，避免 requeue=true 死循环
        retryService.scheduleRetry(event);
        channel.basicAck(deliveryTag, false);
    }
}
```

监听容器的 `ackMode=MANUAL` 意味着代码不 ack 的消息不会自动确认；用 `AcknowledgeMode.AUTO`（Spring 的 AUTO 实际是 broker 正常返回后 ack，类似原生命令的手动 ack + 自动发送）时异常会被 container 处理，配置不当同样会丢消息或无限 requeue。手动模式下注意不要在 ack 之后再抛异常，否则消息已确认且无法回退。监听器抛异常又开启容器重试时，需确认重试次数和死信路径，别让 requeue 走成无限循环。

不用配置文件时也可以通过 bean 定制容器工厂：

```java
@Bean
public SimpleRabbitListenerContainerFactory manualAckFactory(ConnectionFactory cf,
        MessageConverter converter) {
    SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
    factory.setConnectionFactory(cf);
    factory.setMessageConverter(converter);
    factory.setAcknowledgeMode(AcknowledgeMode.MANUAL);
    factory.setPrefetchCount(10);
    factory.setConcurrentConsumers(2);
    factory.setMaxConcurrentConsumers(8);
    factory.setMissingQueuesFatal(true); // 队列不存在时启动失败，而不是静默空转
    return factory;
}
```

JSON 转换器要同时配到 `RabbitTemplate` 和监听容器上，只配发送端会出现发送时是 JSON、接收端按 `SimpleMessageConverter` 反序列化成 `byte[]` 或报类型转换错误。`@RabbitListener(queues = ...)` 可写队列名或监听 `@RabbitListener(queuesToDeclare = ...)` 自动声明临时队列；队列参数若与已存在队列不符，监听容器会不断重连并打印 `406 PRECONDITION_FAILED`，看起来像消费者启动失败而不是拓扑问题。

延迟消息也可以用 `x-delayed-message` 插件或 TTL 加 DLX 实现。插件方案在交换机上声明 `x-delayed-type`，发送时加 `x-delay` 头；它在 RabbitMQ 里通过延迟存储后重新入队实现，重启或节点故障时延迟消息可能受影响，需要延迟精度和高可用时优先评估 TTL+DLX 或仲裁队列方案。

## 运维命令与监控

`rabbitmqctl` 在容器内或节点 shell 里执行，常用命令：

```bash
rabbitmqctl cluster_status                      # 集群节点与分区状态
rabbitmqctl list_queues name messages messages_ready messages_unacknowledged consumers
rabbitmqctl list_consumers                      # 每个消费者的 prefetch 与 ack 模式
rabbitmqctl list_connections channels client_properties
rabbitmqctl list_exchanges name type durable auto_delete
rabbitmqctl list_policies                       # 当前生效的 policy
rabbitmqctl set_policy ttl '^tmp\.' '{"message-ttl":60000}' --apply-to queues
rabbitmqctl list_queues name type arguments     # 查看队列类型与 arguments
```

需要盯的指标：ready 与 unacked 的持续趋势、队列 consumer 数为 0、连接与 channel 泄漏、磁盘与内存水位告警、消息确认失败率和基本连接重连次数。broker 内存或磁盘触发 high watermark 时会阻塞发布端（流控），发送方会看到连接卡住或 confirm 变慢，此时应先查消费者是否堆积以及是否有大批非持久化消息占内存，而不是先扩生产者。management 插件的 HTTP API 与管理界面同源，便于接入 Prometheus 或自建巡检；删除队列、清空队列（purge）和重置节点应限制为运维操作，避免在应用里调用。

## 选型与演进

从早期单机经典队列起步的项目，演进到高可用时通常按顺序调整：先把关键队列改成 `x-queue-type: quorum` 并用 policy 统一管理，再补死信队列、告警和幂等，之后根据峰值评估是否需要拆队列、增加消费者或迁移到流式队列/Kafka。Quorum Queue 与经典队列可以在同一集群共存，但同一个队列不能中途改类型，迁移要新建队列、双写过渡并切换消费端。

Stream 与 Kafka 的取舍集中在消费模型：Stream 保留日志、允许独立消费者按 offset 重放，但仍以 RabbitMQ 的队列与权限模型管理，适合已经在用 RabbitMQ 又不愿再引入一套 Kafka 运维的团队；如果已经需要多分区并行、跨系统数据管道和海量追溯，直接上 Kafka 更省事。两者不是互斥的，不少系统用 RabbitMQ 处理业务任务与延迟重试，用 Kafka 承载事件流和日志。

容量规划时关注单队列深度与磁盘：持久化消息在队列里按存储占用计费，大量积压会触发磁盘告警并阻塞发布，队列长度上限和溢出策略（`x-overflow` 的 `drop-head` / `reject-publish`）决定积压时的行为。`reject-publish` 让发布端收到 nack 并自行承担重试或降级，比默默丢掉头部消息更适合不能丢数据的队列。

## RabbitMQ 与 Kafka 对比

| 维度 | RabbitMQ | Kafka |
|---|---|---|
| 模型 | 交换机 + 队列的 broker 路由，消费后删除 | 分区日志，消费后按 offset 保留 |
| 吞吐 | 单机一般几万条每秒，受确认、持久化和路由影响 | 单机可到几十万上百万条每秒，适合大批量 |
| 路由灵活度 | direct/fanout/topic/headers 与多绑定，按消息灵活分流 | 主题与分区，主要按 key 选分区，路由能力弱 |
| 消息保留与回放 | 确认即删除；靠 Stream 或外部存储才能回放 | 按时间或大小保留，消费者可重置 offset 重放 |
| 顺序粒度 | 单队列单消费者才能严格有序，多个队列间无序 | 单分区内有序，按 key 保序，扩展靠分区数 |
| 消费确认 | 逐条 basicAck，支持 prefetch 与 requeue | 按 offset 提交，批量提交，重平衡时可能重复 |
| 典型场景 | 业务解耦、任务队列、延迟重试、复杂路由、低延迟单条消息 | 事件流、日志采集、数据管道、大规模分发与追溯 |

需要按规则把消息投到不同业务队列、需要延迟和死信、消息量以任务为主时 RabbitMQ 更直接；需要高吞吐、消息回放、多个下游独立消费与追数据时 Kafka 更合适。两者都有至少一次语义，幂等都是应用层的责任。

## 常见坑

- **自动 ack 加消费失败**：消息已被 broker 删除，业务未处理成功就永久丢失。除可丢监控外一律手动确认。
- **消费异常无条件 requeue**：CPU 打满、同一坏消息反复投递、日志爆炸，正确做法是有限次重试后 `requeue=false` 进死信。
- **没配死信队列**：nack 不重入或过期、超长的消息直接被丢弃，出问题时无从排查。至少给关键队列配一个死信队列和监控。
- **prefetch 过大**：大量未确认消息堆在消费端内存，消费端重启后整批重新入队并重投，其他消费者得不到公平分发；慢消费者也会占住一堆消息。
- **生产端不确认**：以为 `convertAndSend` 成功就等于消息可靠，交换机不存在或路由不到队列时消息静默消失。开启 publisher confirm、mandatory 与 returns 回调。
- **只设队列 durable 不设消息持久化**：重启后队列还在，消息全没；还可能是队列声明为 durable 但发送时消息是 transient。
- **队列 arguments 不一致**：不同服务声明同名队列，TTL、DLX、queue-type 等参数稍有差异就报 `406 PRECONDITION_FAILED`，导致消费端反复重启。队列声明集中到一处或启动前统一确认，变更参数通常要换队列名或先删除旧队列。
- **消息体过大**：大消息占内存、拖慢吞吐、触及帧或消息大小限制，只把 ID 和小字段放消息里，大文件走对象存储并在消息里带地址。
- **管理界面堆积不降**：先看未确认（unacked）与 ready 的比例，unacked 大说明消费端卡住或 prefetch 太大；ready 持续上涨则是消费能力不足或消费者掉了，再看磁盘与流控告警。
