---
title: MQTT
description: 面向物联网的轻量发布/订阅协议：Topic 与通配符、QoS 0/1/2、Retained 消息、遗嘱、会话与 Keepalive，以及它和 WebSocket、SSE、RabbitMQ、Kafka 的边界。
sidebar_position: 1.5
---

MQTT（Message Queuing Telemetry Transport）是面向物联网等弱网、低带宽场景的**轻量级发布/订阅消息协议**。它本身不是消息队列产品，而是一套通信协议；客户端统一连到 MQTT Broker（消息代理），通过 Topic 发布和订阅消息，发布方与订阅方不需要知道彼此的存在。常见 Broker 实现有 Mosquitto、EMQX、HiveMQ、VerneMQ，云厂商的 IoT 平台也大多提供 MQTT 接入。

## IoT 与 MQTT 的关系

IoT（Internet of Things，物联网）是让物理设备采集数据、接受控制，并通过网络把设备和业务系统连起来的一整套系统。最小模型分四层：

1. **设备**：传感器、控制器等，负责感知和执行。
2. **网络与网关**：把设备接进来，必要时在本地汇总、过滤和缓存。
3. **云平台**：接收数据、下发命令，管理设备身份和在线状态。
4. **应用**：监控、告警、分析和人工操作。

设备往往算力弱、靠电池供电、走不稳定网络，还可能是海量连接，所以接入协议要轻，断线时要在本地缓存，部分判断要放到边缘做。**MQTT 只是设备接入和消息路由这一层的可选协议，不等于 IoT**；只会上报温度的设备不算完整系统，还要有平台、应用和设备管理。

## MQTT、WebSocket、SSE 对比

三者经常一起被问，但它们不在同一个层次：MQTT 是**应用层的发布/订阅协议**，WebSocket 是建立在 TCP 上的**全双工通道**，SSE 是 HTTP 上的**服务器到客户端单向推送**。WebSocket 和 SSE 只负责把数据送过去，消息怎么路由、怎么保证不丢、离线期间怎么办，要应用自己定义；MQTT 已经把这些做成了协议的一部分。

| 对比维度 | MQTT | WebSocket | SSE |
|---|---|---|---|
| 定位 | 应用层发布/订阅协议 | 全双工通信通道协议（RFC 6455） | 基于 HTTP 的单向事件流 |
| 通信方向 | 客户端发布、服务端分发，订阅方可收 | 客户端与服务端双向 | 仅服务器 → 客户端 |
| 底层传输 | 通常 TCP（TLS 加密为 8883），也可跑在 WebSocket 上 | 先 HTTP Upgrade 握手，之后直接走 TCP | 基于 HTTP Keep-Alive 的流式响应 |
| 服务端角色 | 必须有 MQTT Broker，负责路由与消息保存 | 任意 WebSocket 服务端，不内置路由 | 任意 HTTP 服务端，不内置消息代理 |
| 寻址与路由 | 按 Topic 发布/订阅，支持 `+`、`#` 通配符 | 按连接发送，应用自定义消息格式 | 按 HTTP 连接推送，无主题路由 |
| 投递语义 | 协议内置 QoS 0/1/2、Retained、遗嘱、会话 | 不保证，断线和重连由应用处理 | 有自动重连和 `Last-Event-ID`，不保证不丢 |
| 浏览器原生支持 | 否，浏览器要用 MQTT over WebSocket | 是 | 是（`EventSource`） |
| 典型场景 | 设备状态上报、远程控制、IoT 云平台 | 聊天、协同编辑、游戏、实时看板 | 通知推送、监控大屏、日志/大模型流式输出 |

选择上并不冲突：设备到云端用 MQTT；浏览器端的实时双向交互用 WebSocket；只需要服务器单向推送就用 SSE。浏览器直接接入 MQTT 时，因为浏览器不能开裸 TCP 连接，常见方案是 **MQTT over WebSocket**（Broker 开 WebSocket 监听端口，客户端用 WebSocket 作为传输层）。WebSocket 与 SSE 的握手、帧格式和 API 细节见 [实时通信：WebSocket、SSE 与 WebRTC](./Websocket与WebRTC.md)。

## 核心模型与常考概念

- **Broker 与客户端**：所有客户端都只和 Broker 建立连接；发布者把消息发给 Broker，Broker 按订阅关系转发给匹配的客户端。
- **Topic**：按 `/` 分层的 UTF-8 字符串，区分大小写，例如 `home/room1/temp`。Topic 不是队列，多个客户端订阅同一个 Topic 时，每个匹配的订阅者默认都会收到一份消息。
- **通配符**：订阅时 `+` 匹配某一层，`#` 匹配后面所有层（只能出现在末尾）。例如 `home/+/temp` 匹配 `home/room1/temp`，`home/#` 匹配 `home` 下所有层级。通配符只用于订阅，发布时不能使用。
- **QoS**：`0` 最多一次、`1` 至少一次、`2` 恰好一次，见下一节。
- **Retained（保留消息）**：Broker 为每个 Topic 保留最后一条带 retain 标记的消息；之后新订阅该 Topic 的客户端会立即收到它。Retained 只存最新一条，不是消息历史；每次新发布覆盖旧值，发布零长度 payload 可清除。
- **遗嘱消息（LWT）**：客户端建立连接时可以预先登记遗嘱 Topic、payload 和 QoS；连接异常断开时由 Broker 代为发布，用于通知其他设备“这个设备掉线了”。正常发送 `DISCONNECT` 断开时不会触发遗嘱。
- **Keepalive**：连接时约定心跳间隔，客户端定期发 `PINGREQ`、Broker 回 `PINGRESP`；超过约 1.5 个间隔没有收到任何报文，Broker 会判定连接失效并断开（通常此时触发遗嘱）。间隔为 0 表示关闭心跳。
- **会话（Session）**：`Clean Session`（MQTT 3.1.1）或 `Clean Start + Session Expiry Interval`（MQTT 5.0）决定断开后 Broker 是否保留订阅关系和离线消息。非持久会话断开即清空状态；持久会话下，Broker 会为离线客户端保留订阅并暂存 QoS 1/2 的消息，客户端重连后补发。
- **ClientId**：每个客户端的唯一标识。同一个 ClientId 重复连接时，Broker 会先断开旧连接再接入新连接，所以不能让多个实例共用一个 ClientId。
- **共享订阅**：`$share/<group>/<topic>` 让同一组的多个消费者竞争同一条消息（负载均衡），而不是每人各收一份；MQTT 5.0 正式纳入规范，不少 Broker 在 3.1.1 上也已支持。

## QoS：三档投递语义

| QoS | 语义 | 交互 | 特点 |
|---|---|---|---|
| 0 | 最多一次 | `PUBLISH`，不等确认 | 开销最小，可能丢消息 |
| 1 | 至少一次 | `PUBLISH` → `PUBACK` | 协议层保证不丢，但超时重发或重连补发可能重复，消费方要幂等 |
| 2 | 恰好一次 | `PUBLISH` → `PUBREC` → `PUBREL` → `PUBCOMP` | 协议层避免重复和丢失，至少两轮往返，开销最大 |

两个常考细节：

- 消息实际投递的 QoS 取**发布消息的 QoS** 与**订阅时申请的 QoS** 中的较小值。发布用 QoS 1、订阅用 QoS 2，最终按 QoS 1 投递。
- QoS 2 只保证协议层“不丢不重”（依赖会话状态完成握手）；应用层超时重试、跨系统转发仍可能重复，端到端幂等仍要业务自己保证。

QoS 0 适合高频、可丢的传感器采样；QoS 1 是最常用的可靠档位（配合业务幂等）；QoS 2 只在确实无法接受重复且业务不好做幂等的场景下使用。

## 一次连接与消息投递

1. 客户端发起 TCP（或 TLS）连接，发送 `CONNECT`，携带 ClientId、Keepalive、Clean Start、遗嘱和认证信息；Broker 返回 `CONNACK`（MQTT 5 带原因码）。
2. 客户端发送 `SUBSCRIBE` 订阅 Topic 及期望的 QoS，Broker 返回 `SUBACK`。
3. 客户端发送 `PUBLISH` 发布消息；按 QoS 进行 `PUBACK` 或 `PUBREC/PUBREL/PUBCOMP` 确认。Broker 把消息转发给匹配的订阅者。
4. 客户端发送 `DISCONNECT` 正常断开；未发送就断线时，由 Keepalive 超时或网络错误触发遗嘱。

协议层的报文类型还包括 `UNSUBSCRIBE/UNSUBACK`、`PINGREQ/PINGRESP`，MQTT 5 增加了 `AUTH` 报文用于增强认证。面试和日常使用掌握到“连接、订阅、发布、确认、断开”这条主线即可。

## MQTT 5.0 常提的改进

MQTT 3.1.1 是长期广泛部署的版本，MQTT 5.0 在此基础上补了几个常见问题：

- **原因码**：`CONNACK`、`PUBACK`、`SUBACK`、`DISCONNECT` 等携带明确的原因码，客户端能区分“没权限”“Topic 非法”“消息过期”等情况。
- **会话与消息过期**：`Session Expiry Interval` 替代二元化的 Clean Session，可以精确控制离线会话保留多久；`Message Expiry Interval` 让离线/转发中的消息过期后不再投递。
- **共享订阅**：多消费者按组竞争消费同一 Topic，适合需要水平扩容的消费端。
- **User Properties**：在报文上附加自定义键值对，方便传递追踪信息或业务元数据。
- **流控与增强认证**：通过 `Receive Maximum` 限制在途 QoS 消息数，通过 `AUTH` 报文支持多轮认证（如 SCRAM）。

## 与 RabbitMQ、Kafka 怎么选

MQTT 是**协议**，RabbitMQ 和 Kafka 是**消息系统**，三者不是同一层面的替代关系：

- RabbitMQ 实现了 AMQP，也可以通过 MQTT 插件接受 MQTT 客户端连接；适合已经有 RabbitMQ 集群、设备接入规模不大的场景，具体支持的 MQTT 版本和特性以插件为准。
- Kafka 不是 MQTT Broker，原生不处理 MQTT 连接；设备要接入 Kafka 通常需要 MQTT Broker 加桥接/连接器，把消息转入 Kafka。Kafka 的强项是高吞吐的流式数据和日志管道，不擅长直接面对海量弱网设备。
- 实际架构中常见分工：设备 → MQTT Broker（负责连接、订阅、离线会话）→ 桥接或规则引擎 → Kafka / RabbitMQ / 后端服务。MQTT 负责设备接入和最后一公里，Kafka 负责后端数据流。

## Broker 与部署常识

- **常见 Broker**：Mosquitto 轻量、配置简单，适合单机和小规模/开发环境；EMQX 基于 Erlang，擅长大量并发连接和集群，带规则引擎；HiveMQ、VerneMQ 以及云厂商 IoT 平台也常作为生产选型。选型主要看单机连接数、消息吞吐和是否需要集群/规则引擎。
- **端口**：`1883` 是 MQTT 明文端口，`8883` 是 TLS 加密端口；WebSocket 监听端口由 Broker 配置，常见为 `8083/8084` 或 `9001`，接入时 URL 通常使用 `ws://` 或 `wss://`。
- **安全**：生产环境至少启用 TLS；设备身份可以用客户端证书（mTLS）、用户名密码或 Token；用 Topic ACL 限制每个设备能发布和订阅的范围，避免设备越权读写其他 Topic。
- **容量与运维**：要同时看“并发连接数”和“消息吞吐”两项指标，连接多不等于消息量大；集群部署要关注会话和订阅状态的同步/持久化；需要和上层系统集成时可用 Broker 的桥接（bridge）或规则引擎。

## 最小上手示例

以下命令基于 mosquitto 客户端，实际使用时替换 Broker 地址：

```bash
# 终端 A：订阅 home 下任意一层的 temp 主题，QoS 1
mosquitto_sub -h broker.example.com -t 'home/+/temp' -q 1

# 终端 B：发布一条消息
mosquitto_pub -h broker.example.com -t 'home/room1/temp' -m '24.5' -q 1

# 发布 retained 消息：之后新订阅 home/room1/state 的客户端会立即收到最后一条
mosquitto_pub -h broker.example.com -t 'home/room1/state' -m 'online' -q 1 -r

# 发布零长度 retained 消息可清除保留值
mosquitto_pub -h broker.example.com -t 'home/room1/state' -m '' -q 1 -r
```

观察结果：终端 A 收到 `24.5`；新开一个终端订阅 `home/room1/state`，即使没有新消息发布，也能立刻看到 `online`。

## 小结

- MQTT 是运行在 TCP/TLS 或 WebSocket 之上的轻量发布/订阅协议，核心是 Broker、Topic、发布/订阅解耦。
- QoS 0/1/2 分别对应最多一次、至少一次、恰好一次；实际 QoS 取发布与订阅的较小值；QoS 1 重复要靠业务幂等兜住。
- Retained 只保留最后一条，遗嘱只在异常断开时触发；会话和 Keepalive 决定掉线后的行为与连接存活判断。
- 和 WebSocket、SSE 不是替代关系：设备接入用 MQTT，浏览器推送用 WebSocket/SSE，浏览器接 MQTT 用 MQTT over WebSocket。
- 和 RabbitMQ 对比看它是 AMQP 实现、可通过插件接 MQTT；Kafka 需要 MQTT Broker 和桥接配合。

延伸阅读：[RabbitMQ](./RabbitMQ.md)、[实时通信：WebSocket、SSE 与 WebRTC](./Websocket与WebRTC.md)。
