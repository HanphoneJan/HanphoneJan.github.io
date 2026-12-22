---
title: Redis 基础
description: Redis 内存键值数据库的核心数据结构与命令、过期淘汰机制、RDB 与 AOF 持久化、常用运维命令及配置排坑。
sidebar_position: 11
---

Redis 是以内存为主要存储介质、以键值对组织数据的高性能数据库。它把数据结构和操作一起放进服务端，客户端只需发一条命令就能完成计数、排队、去重、排行榜等操作。下面从启动方式、核心数据结构、过期淘汰、持久化到运维配置逐项整理。

官方不建议在 Windows 下直接装 Redis，微软维护过 Windows 版本但已不是主流做法，用 Docker 跑最省事：

```bash
# 无持久化：容器删除后数据丢失
docker run -d --name redis -p 6379:6379 redis

# 持久化 + 命名卷 + 自动重启 + 开启 AOF
docker run -d --name redis -p 6379:6379 \
  -v redis-data:/data \
  --restart always \
  redis redis-server --appendonly yes
```

第二行比第一行多三样配置：

- `-v redis-data:/data`：把容器内 `/data` 挂到命名卷，容器删除重建后数据仍在，比匿名卷或宿主机绑定目录更省心。
- `--restart always`：宿主机重启或容器异常退出后自动拉起。
- `--appendonly yes`：开启 AOF（Append Only File）持久化，每条写命令追加到日志文件，重启后按日志恢复；不开启则默认只用 RDB 快照，可能丢失最近一段时间的写入。

## Docker 环境准备

下面两条不是 Redis 本身的配置，但缺少它们时容器命令要么次次要 `sudo`，要么 `docker pull` 直接失败。

### 当前用户加入 docker 组

Docker 守护进程默认只允许 root 和 `docker` 组访问 Unix socket。把当前用户加入该组后，日常命令可以不带 `sudo`：

```bash
sudo groupadd docker            # 组已存在时会提示，可忽略
sudo usermod -aG docker $USER
newgrp docker                   # 刷新当前终端的组身份，无需重启系统
docker ps                       # 无报错即生效
```

`docker` 组等价于 root 权限，只应把可信用户加进去。

### 配置国内镜像源

`docker pull` 报连接重置或超时，多半是访问 Docker Hub 不通，可以在守护进程配置里加镜像加速地址：

```bash
sudo mkdir -p /etc/docker
sudo vim /etc/docker/daemon.json
```

写入：

```json
{
  "debug": true,
  "experimental": false,
  "registry-mirrors": [
    "https://docker.1ms.run",
    "https://docker.m.daocloud.io",
    "https://lispy.org",
    "https://docker-0.unsee.tech",
    "https://docker.xuanyuan.me"
  ]
}
```

重启守护进程使配置生效：

```bash
sudo systemctl daemon-reload
sudo systemctl restart docker
docker info | grep -A5 "Registry Mirrors"
```

镜像源可用性会变化，失效时换一个地址或改用自建代理即可。

## 运行模型

Redis 进程以单线程事件循环处理客户端命令：一个主线程用 I/O 多路复用（epoll、kqueue 等）监听大量连接，有事件就绪时取出命令依次执行。Redis 6 起网络读写可以配置多个 I/O 线程分担，但命令执行阶段仍然是单线程的，因此不需要为共享数据结构加锁，也就不存在多线程竞争带来的上下文切换与死锁问题。

Redis 快的原因可以归到四点：

- 数据在内存里，读写不经过磁盘寻道。
- I/O 多路复用让单线程撑起大量并发连接，避免为每条连接开线程。
- 命令执行单线程，数据结构操作天然串行，省掉锁开销。
- 针对场景实现紧凑的数据结构与编码转换（如 SDS、listpack、跳表），减少内存占用和常数开销。

代价是单条慢命令会阻塞后面的所有命令，所以 `KEYS *`、对大集合做全量运算这类操作要避免在生产高峰执行；内存容量也远小于磁盘。

## 核心数据结构

| 类型 | 典型命令 | 常见场景 | 底层编码（简述） |
|---|---|---|---|
| String | `SET` `GET` `INCR` `SETNX` `EX` | 缓存对象、计数器、分布式锁标识、限流 | SDS |
| List | `LPUSH` `RPOP` `LRANGE` `BLPOP` | 简单队列、栈、最新列表 | quicklist（内部为 listpack 节点） |
| Hash | `HSET` `HGET` `HGETALL` | 对象字段、购物车、配置集合 | listpack / hashtable |
| Set | `SADD` `SISMEMBER` `SINTER` | 去重、标签、共同好友、抽奖 | intset / listpack / hashtable |
| ZSet | `ZADD` `ZRANGEBYSCORE` `ZRANK` | 排行榜、延时队列、按分数范围查询 | listpack / skiplist + hashtable |
| Bitmap | `SETBIT` `GETBIT` `BITCOUNT` | 签到、布尔状态统计 | String 的位操作 |
| HyperLogLog | `PFADD` `PFCOUNT` `PFMERGE` | 超大规模基数统计（UV） | 稀疏/稠密 HLL |
| GEO | `GEOADD` `GEOSEARCH` `GEODIST` | 附近的人、距离计算 | 基于 ZSet 的 GeoHash |
| Stream | `XADD` `XREAD` `XGROUP` | 消息队列、消费组 | radix tree + listpack |

底层编码不是协议的一部分，Redis 会按元素数量和大小自动在紧凑编码与通用编码之间转换，同一类型在不同数据量下占用差别很大。

### String

String 是二进制安全的字节串，可以存文本、JSON、序列化对象、整数甚至图片。常用命令：

```redis
SET user:1:name "alice"          # 写入
GET user:1:name                  # 读取
SET user:1:name "bob" EX 60      # 写入并带 60 秒过期
SETNX lock:order:1 token         # 仅当键不存在时写入，常配合过期做互斥标识
INCR page:view:today             # 原子自增，做计数
EXPIRE user:1:name 300           # 已有键补设过期
```

`SET` 的 `EX`、`PX`、`NX`、`XX` 选项可以一条命令完成写入和过期/存在性判断，比先 `SET` 再 `EXPIRE` 少一次往返，也避免中间失败留下永不过期的键。底层用 SDS（Simple Dynamic String）存储，记录了长度，取长度是 O(1)，追加时按需扩容并支持二进制内容。

### List

List 是有序、可重复的双向链表语义结构，两端插入删除都是 O(1)，按下标访问是 O(n)。适合做简单队列或最新动态列表：

```redis
LPUSH queue:mail msg1 msg2      # 从左侧入队
RPOP queue:mail                 # 从右侧取出
LRANGE queue:mail 0 -1          # 查看全部（大列表慎用）
BLPOP queue:mail 5              # 阻塞等待最多 5 秒，队列空则挂起
```

`BLPOP`/`BRPOP` 让消费端阻塞等待，避免空轮询。需要注意 `LRANGE key 0 -1` 在大列表上是 O(n)，只取前 N 条用 `LRANGE key 0 9`。底层编码早期是 ziplist 加 linkedlist，现在用 quicklist 把多个 listpack 串起来，兼顾内存紧凑和两端操作效率。

### Hash

Hash 是字段到值的映射，适合表示一个对象的多个字段，避免把整个对象序列化成一个大 String 后每次读取都要反序列化：

```redis
HSET user:1 name alice age 30 city shanghai
HGET user:1 name
HGETALL user:1
HDEL user:1 city
```

字段少且值小时底层用 listpack 连续存储，字段变多或值变大后转成 hashtable。`HGETALL` 会返回全部字段，大 Hash 上应改用 `HMGET` 取指定字段或 `HSCAN` 分批遍历。

### Set

Set 是无序、不重复的字符串集合，支持交并差运算：

```redis
SADD article:1:tags redis cache
SISMEMBER article:1:tags redis
SINTER article:1:tags article:2:tags     # 共同标签
SADD user:1:follow 1001 1002
SCARD article:1:tags                     # 元素个数
```

元素全是整数且数量不多时用 intset，否则小集合用 listpack，大集合用 hashtable。去重计数、共同关注、随机抽选（`SRANDMEMBER`、`SPOP`）都适合用 Set；集合交集在元素很多时有 O(n*m) 风险，应控制规模或改用预计算。

### ZSet

ZSet（有序集合）为每个成员关联一个分数，按分数排序，分数相同按成员字典序排列：

```redis
ZADD rank:game 100 alice 120 bob 90 carol
ZRANGE rank:game 0 9 WITHSCORES          # 按分数从低到高取前 10
ZREVRANGE rank:game 0 9 WITHSCORES       # 从高到低
ZRANGEBYSCORE rank:game 100 120          # 按分数区间查询
ZRANK rank:game alice                    # 升序排名，从 0 开始
ZINCRBY rank:game 10 alice               # 加分
```

ZSet 同时维护一张 hashtable（成员到分数，O(1) 查分数）和一个跳表（按分数有序，支持范围查询与排名）。跳表在链表之上加多级索引，查询、插入、删除平均 O(log n)；因为底层始终按分数有序且节点带跨度信息，才能高效地按分数区间扫描（`ZRANGEBYSCORE`）和计算排名（`ZRANK`）。排行榜、延时任务（把执行时间戳当分数）、范围检索都靠这些能力。

### Bitmap、HyperLogLog、GEO 与 Stream

Bitmap 不是独立类型，而是在 String 上按位读写，一个 bit 表示一个布尔状态，适合签到、活跃统计等海量布尔场景：

```redis
SETBIT sign:user:1:202612 21 1
GETBIT sign:user:1:202612 21
BITCOUNT sign:user:1:202612
```

HyperLogLog 是基数估算结构，用固定约 12KB 内存统计亿级 UV，结果是近似值，标准误差约 0.81%，只支持添加和合并、不能取出成员：

```redis
PFADD uv:202612:home user:1 user:2
PFCOUNT uv:202612:home
PFMERGE uv:202612:all uv:202612:home uv:202612:detail
```

GEO 基于 ZSet 实现，把经纬度编码成 GeoHash 作为分数，支持距离计算和附近查询：

```redis
GEOADD shop:loc 121.47 31.23 shop1 121.48 31.24 shop2
GEODIST shop:loc shop1 shop2 km
GEOSEARCH shop:loc FROMLONLAT 121.47 31.23 BYRADIUS 5 km ASC
```

Stream 是追加型消息日志，支持消息 ID、消费组、待处理列表，适合做轻量消息队列：

```redis
XADD orders * orderId 1001 status created
XLEN orders
XREAD COUNT 10 STREAMS orders 0
XGROUP CREATE orders group1 0 MKSTREAM
XREADGROUP GROUP group1 consumer1 COUNT 10 STREAMS orders >
```

Stream 能保留历史消息并支持多个消费组独立消费，比用 List 做队列多了确认和重试语义，但持久化、堆积清理和运维复杂度仍需自己权衡。

## 过期与淘汰

### 键过期

给键设置存活时间后到达期限即视为过期，常用命令：

```redis
SET session:abc token EX 3600    # 写入时设置 3600 秒过期
EXPIRE session:abc 600           # 重新设置过期秒数
PEXPIRE session:abc 600000       # 毫秒级
TTL session:abc                  # 剩余秒数：-1 未设置，-2 不存在
PTTL session:abc                 # 剩余毫秒
PERSIST session:abc              # 移除过期时间
```

过期键不是到点立刻从内存删除，而是「惰性删除 + 定期抽样删除」：访问键时先检查是否过期，过期就删掉并当作不存在；同时后台任务周期性随机抽取一批带过期时间的键检查，删掉已过期的。因此一个再也没人访问的过期键可能停留一段时间，内存统计上仍占空间，直到被抽样命中或被淘汰策略清理。

### 内存淘汰

`maxmemory` 限制 Redis 可用内存上限，达到上限后按 `maxmemory-policy` 决定如何处理新写入。八种策略：

| 策略 | 范围 | 行为 |
|---|---|---|
| `noeviction` | 全部键 | 不淘汰，写命令直接报错（读仍然允许），默认值 |
| `allkeys-lru` | 全部键 | 在全部键中按最近最少使用淘汰 |
| `volatile-lru` | 仅设置了过期时间的键 | 按 LRU 淘汰，没设过期的键不会被删 |
| `allkeys-lfu` | 全部键 | 在全部键中按访问频率最低淘汰 |
| `volatile-lfu` | 仅设置了过期时间的键 | 按 LFU 淘汰 |
| `allkeys-random` | 全部键 | 在全部键中随机淘汰 |
| `volatile-random` | 仅设置了过期时间的键 | 在已设过期时间的键中随机淘汰 |
| `volatile-ttl` | 仅设置了过期时间的键 | 优先淘汰剩余存活时间最短的键 |

选择建议：

- 纯缓存场景用 `allkeys-lru` 或 `allkeys-lfu`，所有键都可以丢，行为最直观。
- 同一实例里混放缓存数据和需要保留的数据时，给可丢的键都设置过期时间，再用 `volatile-lru` 或 `volatile-ttl`，避免把没设过期的持久数据淘汰掉。
- 希望写入超限时明确报错而不是静默丢数据，用 `noeviction`，并做好监控。
- 访问分布均匀、很难判断冷热时用 `allkeys-random`；存在明显热点但总量大时 `allkeys-lfu` 比 LRU 更稳。

LRU 按「上次访问时间」排序，长时间不访问的冷数据优先被淘汰，但它只看最近一次访问，偶然访问一次的冷键可能顶掉常用键。LFU（Least Frequently Used）按访问次数排序，并带时间衰减，能区分偶尔访问和长期高频的热点；缺点是计数需要额外内存，且对短期热度反应慢，可通过 `lfu-decay-time`、`lfu-log-factor` 调整。

需要明确：过期和淘汰是两件事。过期由 TTL 到期触发，针对单个键；淘汰是内存达到 `maxmemory` 时按策略主动删键，即使没有设置过期时间也会发生。另外，设置了过期时间的键在淘汰时同样参与内存回收，`volatile-*` 策略在没有可淘汰键时会退化为报错。

## 持久化

Redis 提供 RDB 快照与 AOF 日志两种持久化方式，可以单独使用，也可以同时开启。

### RDB

RDB 把某一时刻的全量数据写成二进制快照文件（默认 `dump.rdb`）。`SAVE` 在主线程执行，会阻塞；线上由配置触发 `BGSAVE`：主进程 `fork` 出子进程，子进程共享父进程内存页并写快照，写入过程中修改的页由写时复制（Copy On Write，COW）生成副本，父进程继续服务请求。配置示例：

```conf
save 900 1        # 900 秒内至少 1 次写操作触发
save 300 10
save 60 10000
dbfilename dump.rdb
dir /data
stop-writes-on-bgsave-error yes
```

优点是文件紧凑、恢复速度快，适合做备份和主从同步的全量基线；缺点是两次快照之间的写入在宕机时会丢失，`fork` 瞬间在内存大时还会带来额外内存占用和短暂停顿。

### AOF

AOF 把每条写命令追加到日志文件，重启时重放命令恢复数据。`appendfsync` 决定刷盘时机：

```conf
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
```

| 取值 | 行为 | 丢失窗口 |
|---|---|---|
| `always` | 每条写命令都同步落盘 | 理论上几乎不丢，性能最差 |
| `everysec` | 每秒同步一次，默认值 | 最多丢约 1 秒 |
| `no` | 交给操作系统决定何时刷盘 | 丢数窗口不确定，性能最好 |

AOF 文件会随写入不断变大，Redis 通过 AOF 重写（`BGREWRITEAOF` 或自动触发）生成一份等价的最小命令集，替换旧文件。重写期间新命令同时写入重写缓冲区，完成后追加到新文件，避免丢更新。

### 混合持久化

同时启用 RDB 和 AOF 时，Redis 重启优先使用 AOF 恢复，因为 AOF 通常比 RDB 完整；只有关闭 AOF 时才走 RDB。Redis 4 起支持混合持久化：

```conf
aof-use-rdb-preamble yes
```

开启后 AOF 重写生成的文件前半部分是 RDB 格式的全量快照，后半部分是增量命令日志。重启时先加载 RDB 部分再重放增量命令，兼顾 RDB 的加载速度和 AOF 的少丢数据。

选择建议：只做缓存、数据可重建时可以只用 RDB 甚至不持久化；对丢失窗口敏感的业务开启 AOF 并使用 `everysec`，同时保留 RDB 做定期备份；对数据完整性要求高且能接受性能开销时用 `always` 并配合主从/集群多副本。

## 常用运维命令

```redis
INFO                             # 查看版本、内存、连接、持久化、复制等汇总
INFO memory                      # 只看内存相关段落
CONFIG GET maxmemory             # 查看配置项
CONFIG SET maxmemory 4gb         # 运行时修改部分配置
CONFIG REWRITE                   # 把运行时修改写回 redis.conf
SLOWLOG GET 10                   # 最近 10 条慢查询
SLOWLOG RESET                    # 清空慢日志
MEMORY USAGE user:1              # 估算单个键占用的内存字节数
MEMORY DOCTOR                    # 内存使用诊断提示
SCAN 0 MATCH user:* COUNT 100    # 游标分批遍历，不阻塞
FLUSHDB                          # 删除当前库所有键，危险
FLUSHALL                         # 删除所有库所有键，危险
```

`SCAN` 用游标分批返回键，虽然单次结果可能重复、总量不保证一致性，但不会像 `KEYS *` 那样一次遍历全库阻塞主线程。`SLOWLOG` 的阈值由 `slowlog-log-slower-than`（微秒）和 `slowlog-max-len` 控制。`INFO` 里重点看 `used_memory`、`used_memory_rss`、`mem_fragmentation_ratio`、`evicted_keys`、`keyspace_hits/misses`、`rdb_last_bgsave_status`、`aof_last_bgrewrite_status`。

延迟排查可以在客户端用 `redis-cli --latency`、`redis-cli --latency-history`、`redis-cli --bigkeys`、`redis-cli --hotkeys`（需开启 LFU）观察：

```bash
redis-cli --latency
redis-cli --latency-history -i 5
redis-cli --bigkeys
redis-cli --intrinsic-latency 60
```

`FLUSHDB`/`FLUSHALL` 默认立即清空，执行前确认连的是哪个实例和哪个库；配置 `rename-command` 禁用或改名高危命令可降低误操作概率。

## 配置与连接

`redis.conf` 中常调整的项：

```conf
bind 127.0.0.1 -::1      # 监听地址，对外服务要明确放开并配合防火墙
protected-mode yes       # 无密码且未绑定特定地址时拒绝外部连接
requirepass something    # 客户端认证密码
port 6379
timeout 300              # 空闲连接超时秒数，0 表示不超时
daemonize no             # 容器中保持前台运行，交给 Docker 管理
maxmemory 2gb            # 内存上限
maxmemory-policy allkeys-lru
databases 16             # 逻辑库数量
```

容器里启动时用命令行参数或挂载配置文件覆盖，例如 `redis-server /usr/local/etc/redis/redis.conf`，不要把容器里默认的 `daemonize` 改成 `yes`，否则进程后台化会让容器以为主进程退出而反复重启。

客户端方面，Java 常用 Lettuce（基于 Netty、线程安全、支持响应式，Spring Boot 默认）和 Jedis（轻量直接、连接池用法直观）；其他语言选择对应官方或社区客户端即可。连接池要设置最大连接数、超时和空闲检测，避免服务端连接暴涨。

## 常见坑

- **`KEYS *` 在生产执行**：一次性遍历全部键并返回，键多时阻塞主线程，改用 `SCAN` 游标遍历或维护业务索引。
- **误以为过期就立即删除**：惰性删除加定期抽样意味着过期键可能短暂留存，占用内存；不要用 `TTL` 是否还有效来推断内存已释放，也不要依赖过期瞬间触发业务逻辑。
- **`SETNX` 加锁后没设过期**：持有者崩溃或忘记释放会让锁永远存在，形成死锁。用一条 `SET key token NX EX 30` 同时完成加锁和过期；锁的续期和释放校验属于分布式锁话题。
- **大 key**：单个 String 很大、List/Hash/Set/ZSet 元素极多时，读写和删除都可能长时间阻塞，网络传输与内存分布也不均匀。用 `MEMORY USAGE`、`redis-cli --bigkeys` 找出大 key，拆分成多个小键或分批删除（`UNLINK` 异步释放）。
- **没设 `maxmemory` 或策略选错**：不设上限时内存涨满会触发系统 OOM 杀掉进程或触发 swap 导致性能骤降；设了上限但选了 `noeviction`，写入会开始报错；混放持久数据却用 `allkeys-*`，可能把不可丢的数据淘汰掉。
- **同时开启 AOF 与 RDB 的恢复优先级**：重启优先加载 AOF，以为 RDB 更新而实际恢复了较旧的 AOF（或反之）会造成数据回退；明确 `appendonly` 开关和重写状态。
- **容器持久化卷未挂载**：只做了 `-v` 之外的重建，或者把数据写在 `/data` 以外路径，容器删除即丢数据；确认数据目录与 `dir` 配置一致且命名卷存在。
- **慢命令拖垮整实例**：对全量集合做排序、交集、聚合，或删除超大 key，都会在主线程上耗时；用 `SLOWLOG` 定位，必要时把重计算移到离线任务或客户端分批处理。
- **公开端口无认证**：`bind 0.0.0.0` 且 `requirepass` 为空、`protected-mode no` 时，实例可能被扫描并写入或清空数据；对外暴露至少要求认证、限制来源并禁用危险命令。
