---
title: MySQL 主从复制
description: MySQL 主从复制的原理与落地：binlog 格式、复制线程、GTID、异步与半同步、主从延迟与读写分离、故障切换及常见报错排查。
sidebar_position: 3
---

MySQL 主从复制是把一个实例（主库，source）上产生的事务日志持续发送到另一个或多个实例（从库，replica），从库按同样的顺序重放，使两边数据保持一致。复制是异步流式协议：主库提交事务后把变更写入二进制日志（binlog），从库拉取并回放，从库落后主库是一个常态而非异常。

## 复制能做什么，不能做什么

主从复制解决的是一致性与可用性问题，不是写入规模的扩展方案。

| 用途 | 说明 |
|---|---|
| 读扩展 | 读请求分散到多个从库，配合读写分离 |
| 高可用切换 | 主库故障时把从库提升为主库 |
| 备份与恢复 | 在从库上做物理/逻辑备份，避免影响主库 |
| 数据分析与离线任务 | 专用从库承担报表、ETL、大范围扫描 |
| 零停机升级/迁移 | 新版本或新机型实例先做从库追赶，再切流量 |

复制**不解决**以下问题：

- **写扩展**：所有写请求仍然全部落在主库，从库默认只读，复制不是分片。写入瓶颈要靠分库分表、读写业务改造或换引擎解决。
- **强一致读**：异步复制下从库随时比主库旧，读从库可能读到过期数据。
- **数据自动修复**：复制只重放 SQL/行事件，不会比对两边是否一致；主从数据一旦分叉会一直错下去，需要 `pt-table-checksum` 等工具发现。
- **分片路由**：多个主库之间的数据切分、跨片查询、全局 ID 都不属于复制的范畴。

## binlog：复制的数据源

binlog（Binary Log）是 MySQL Server 层的逻辑日志，记录所有会改变数据的操作（写、DDL、事务提交标记），默认不记录纯读。它按文件顺序追加，文件名形如 `mysql-bin.000001`，配合 `mysql-bin.index` 索引文件。

binlog 有三个作用：

- 复制的主库侧数据来源；
- 时间点恢复（PITR）的依据：全量备份 + binlog 重放；
- 审计与变更追踪的底料。

### 三种记录格式

`binlog_format` 决定事件里记的是 SQL 文本还是行前后镜像。

| 格式 | 内容 | 优点 | 缺点 |
|---|---|---|---|
| `STATEMENT` | 原始 SQL 文本 | 日志小、可读 | 含 `UUID()`、`NOW()`、`LIMIT` 无排序等不确定函数/语句时主从结果可能不一致 |
| `ROW` | 每一行的修改前后镜像 | 最安全、符合复制语义，利于 CDC 解析 | 日志体积大，批量更新可能写大量行事件 |
| `MIXED` | 默认 STATEMENT，遇不确定语句切 ROW | 折中 | 两种格式混用，排障和解析都需要兼容 |

MySQL 8.0 默认是 `ROW`，生产环境的主流选择也是 `ROW`：复制正确性优先级高于日志体积。使用 `ROW` 时要关注 `binlog_row_image`：

- `FULL`（默认）：记录修改前后完整列，从库回放和恢复最稳；
- `MINIMAL`：只记录主键和被修改列，日志最小，但某些依赖旧值的触发器、订阅方会读不全；
- `NOBLOB`：大字段未变时不记录。

关掉 binlog 的行数上限类参数还有 `binlog_row_metadata`（控制表元数据写入）、`binlog_row_value_options`（记录 JSON 部分更新，8.0.23+）。

### binlog 与 redo log、undo log 的区别

三个日志处在不同层、服务不同目的：

| 日志 | 所在层 | 类型 | 作用 |
|---|---|---|---|
| binlog | MySQL Server 层 | 逻辑日志，按提交追加，可长期保留 | 复制、时间点恢复 |
| redo log | InnoDB 引擎层 | 物理日志，固定大小的循环写文件 | 崩溃恢复，保证已提交事务不丢（WAL） |
| undo log | InnoDB 引擎层 | 逻辑日志 | 事务回滚与 MVCC 多版本读 |

### 两阶段提交与 binlog 一致性

InnoDB 内部事务提交时，redo log 与 binlog 需要一致：否则主库认为已提交、binlog 未落盘，或反过来，都会让主从或崩溃恢复出现分歧。两阶段提交（two-phase commit）的做法是：

1. 事务修改写入 redo log，状态置为 `prepare` 并刷盘；
2. 写 binlog 并刷盘（`sync_binlog` 控制刷盘频率）；
3. redo log 写入 `commit` 标记，事务完成。

重启恢复时，若 redo 中有 `prepare` 且 binlog 已完整写入则提交，否则回滚。这保证了 binlog 中的事务集合与存储引擎最终提交的事务集合一致。对应的耐久性参数：`innodb_flush_log_at_trx_commit=1` 与 `sync_binlog=1` 同时开启才能保证崩溃后事务不丢，代价是每次提交两次刷盘。

## 复制原理与线程模型

复制链路按角色分三条线程：

```text
主库 source
  ┌────────────────────────────┐
  │ 事务提交 → 写 binlog        │
  │ binlog dump 线程读 binlog ──┼── 发送 binlog 事件 ──▶ 从库
  └────────────────────────────┘
                                      ┌────────────────────────────┐
                                      │ I/O 线程接收并写 relay log  │
                                      │ SQL 线程读 relay log 回放   │
                                      │ 数据变更 + 更新位点          │
                                      └────────────────────────────┘
```

- **binlog dump 线程**（主库）：每个从库连接对应一个，读 binlog 并从上次确认的位置继续发送。
- **I/O 线程**（从库）：连接主库拉取 binlog，写入本地的 relay log。
- **SQL 线程**（从库）：读 relay log 回放。MySQL 5.7+ 支持多线程回放（MTS），默认按组提交并行。

回放时更新两个位点：`Relay_Log_Pos`（当前 relay log 内位置）和 `Exec_Master_Log_Pos`（已执行到主库 binlog 的位置），最终都写入 `mysql.slave_master_info` / `mysql.slave_relay_log_info`（或旧版本的数据文件）。

### 异步、半同步与组复制

按主库等待从库的时机划分：

- **异步复制**（默认）：主库提交即返回客户端，不等从库收到。性能最好，主库宕机可能丢未传出的数据。
- **半同步复制**：主库提交时至少等一个从库确认收到 binlog。由插件 `rpl_semi_sync_source` / `rpl_semi_sync_replica`（旧名 `...master/...slave`）提供，参数 `rpl_semi_sync_source_enabled`、`rpl_semi_sync_source_timeout`。等待点有两种：
  - `AFTER_SYNC`（默认，更安全）：主库先写 binlog，等从库 ack 后再提交事务并返回客户端；此时从库至少已收到日志，切主不丢已告知客户端的事务，但可能收到尚未在从库回放的事务。
  - `AFTER_COMMIT`：主库先提交再等 ack；若等超时，客户端看到失败但事务已提交，主从都可能出现“已提交但客户端认为失败”的不一致，一般不推荐。
  半同步退化为异步的条件是等待超时（`rpl_semi_sync_source_timeout`）或从库数不足，可用 `SHOW STATUS LIKE 'Rpl_semi_sync_source_status'` 观察。
- **组复制 MGR**：基于共识协议（Paxos 变种）的多主/单主复制插件，事务按多数派认证后提交，支持自动选主与冲突检错。它是 MySQL 内置的一套一致性集群方案，定位上比半同步更强，但配置、网络和故障处理要求高，下文只涉及高可用部分。

## GTID：全局事务标识

GTID（Global Transaction Identifier）给每个在主库上提交（或从库启用后本地提交）的事务分配全局唯一编号，格式为 `uuid:transaction_id`，例如 `3e11fa47-71ca-11e1-9e33-c80aa9429562:23`。一个实例的 `gtid_executed` 记录已执行事务集合，可压缩表示为区间（如 `uuid:1-10`）。复制进度不再依赖“哪个 binlog 文件第几个字节”，而是“已经执行到哪些 GTID”。

### 与传统 file+pos 位点的区别

| 维度 | file + pos | GTID |
|---|---|---|
| 位点表示 | 主库 binlog 文件名 + 偏移量 | 事务集合 |
| 换主库/日志截断 | 需要人工找位点，容易错 | 自动按集合去重与补缺 |
| 从库重连主库 | 需对齐 `MASTER_LOG_FILE` | 自动跳过已执行事务 |
| 切换与提升 | 人工维护位点 | 新主库直接用自身执行集合，其他从库 `SOURCE_AUTO_POSITION=1` 自动同步 |
| 故障恢复 | 易出现重复执行或漏执行 | 事务幂等跳过，减少 1062 类问题 |

GTID 让“换主库”“加从库”“重建从库”的流程大幅简化：从库只要开启 GTID 并开启自动定位，主库会发送从库缺少的事务，从库已执行的事务被直接跳过。

### 开启 GTID 的前提

GTID 模式下必须同时设置：

```ini
gtid_mode = ON
enforce_gtid_consistency = ON
```

`enforce_gtid_consistency` 会拒绝无法安全分配唯一 GTID 的语句，比如在同一个事务里更新事务表和非事务表、`CREATE TABLE ... SELECT` 在旧版本里会被禁止。主从两端这两个参数要一致，否则从库开启 GTID 后拒绝回放，报 `GTID_MODE` 不匹配类错误。在线从 `OFF` 切换到 `ON` 需要经过 `OFF_PERMISSIVE`、`ON_PERMISSIVE` 两级，期间先改主从一致再切换，不能直接跳到 `ON`。

## 主从配置步骤

以下示例以 MySQL 8.0.28+ 为准，主库 `10.0.1.10`、从库 `10.0.1.11`，版本和参数在主从两端保持一致。

### 1. my.cnf 参数

两端参数放在同一个配置里，按角色取用：

```ini
# 公共部分
binlog_format                = ROW
binlog_row_image             = FULL
gtid_mode                    = ON
enforce_gtid_consistency     = ON
log_bin                      = mysql-bin
log_replica_updates          = ON
sync_binlog                  = 1
innodb_flush_log_at_trx_commit = 1

# 主库（10.0.1.10）
server-id                    = 1

# 从库（10.0.1.11）
server-id                    = 2
relay_log                    = relay-bin
read_only                    = ON
super_read_only              = ON
```

几点说明：

- `server-id` 在整个复制拓扑内必须唯一，冲突会导致连接被拒或中继日志错乱。
- 从库开 `log_bin` 与 `log_replica_updates`（旧名 `log_slave_updates`），让从库把回放的事务写入自己的 binlog，支持级联复制、从库再挂从库以及基于从库做时间点恢复。级联中间节点必须开，否则下游收不到事件。
- `super_read_only=ON` 不仅拒绝普通账号写，连具备 `SUPER`/`CONNECTION_ADMIN` 权限的账号也拒绝，避免运维脚本误写从库。
- MySQL 8.4 已将 `log_bin` 默认打开，部分参数命名与默认值有变化，沿用旧模板时留意废弃告警。

### 2. 主库创建复制账号

```sql
CREATE USER 'repl'@'10.0.1.11' IDENTIFIED WITH mysql_native_password BY 'Repl_Strong_Pass_2026';
GRANT REPLICATION SLAVE, REPLICATION CLIENT ON *.* TO 'repl'@'10.0.1.11';
FLUSH PRIVILEGES;
```

如果使用 `caching_sha2_password` 认证插件，需要主从之间配置 TLS 或 `--get-server-public-key`，否则从库的复制连接会因认证失败。生产上应开启 TLS，或用 `RSA` 密钥交换完成认证（见后文排查）。

### 3. 初始化从库数据

从库初始数据必须与主库某个一致的时间点对齐，推荐使用 `clone` 插件（物理克隆，速度快）或 `mysqldump`/`xtrabackup`（逻辑/物理备份）。

物理克隆：

```sql
-- 从库执行（需要依赖 MySQL Shell 的 clone 插件或 8.0.17+ 自带 clone）
INSTALL PLUGIN clone SONAME 'mysql_clone.so';
CLONE INSTANCE FROM 'repl'@'10.0.1.10':3306 IDENTIFIED BY 'Repl_Strong_Pass_2026';
```

`CLONE INSTANCE` 会清空从库本地数据并拷贝主库数据与复制位点，要求克隆账号有 `BACKUP_ADMIN` 权限，且主从版本兼容、数据目录大小足够。

逻辑导出（一致性快照 + 位点）：

```bash
mysqldump -uroot -p \
  --single-transaction --master-data=2 --set-gtid-purged=ON \
  --routines --triggers --events \
  --all-databases > full.sql

# 在从库导入
mysql -uroot -p < full.sql
```

`--single-transaction` 对 InnoDB 建立一致性快照而不锁表，`--master-data=2` 把当时的 binlog 位点以注释写入导出文件，`--set-gtid-purged=ON` 会写入 `SET @@GLOBAL.GTID_PURGED` 语句，保证从库导入后已执行集合与位点一致。

物理备份（Percona XtraBackup）用 `xtrabackup --backup --target-dir=/backup/full` 备份、`xtrabackup --prepare --target-dir=/backup/full` 准备，目录里的 `xtrabackup_binlog_info` 记录对应的 GTID 集合或 binlog 位点，导入从库后据此设置 `GTID_PURGED` 或复制起点。

### 4. 建立复制关系并启动

MySQL 8.0.23 之后，`CHANGE MASTER TO` / `START SLAVE` 被新语法取代：

```sql
-- 8.0.23+ 推荐语法
STOP REPLICA;
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST = '10.0.1.10',
  SOURCE_PORT = 3306,
  SOURCE_USER = 'repl',
  SOURCE_PASSWORD = 'Repl_Strong_Pass_2026',
  SOURCE_AUTO_POSITION = 1,
  SOURCE_SSL = 1;
START REPLICA;
```

8.0.23 之前的旧语法是 `CHANGE MASTER TO MASTER_HOST = ... MASTER_AUTO_POSITION = 1` 配合 `START SLAVE`，新实例和迁移脚本应统一用 `SOURCE`/`REPLICA` 命名。

`SOURCE_AUTO_POSITION = 1` 只在 GTID 模式下可用，表示按 GTID 集合自动定位，而不是手工填 `SOURCE_LOG_FILE` / `SOURCE_LOG_POS`。用 `mysqldump` 初始化时确认导出文件中的 `GTID_PURGED` 正确导入，否则从库可能报找不到事务或重复执行。停止、重启与重置分别用 `STOP REPLICA`、`START REPLICA`、`RESET REPLICA ALL`。

### 5. 检查复制状态

```sql
SHOW REPLICA STATUS\G
```

重点字段：

| 字段 | 含义 |
|---|---|
| `Replica_IO_Running` | I/O 线程是否运行，正常为 `Yes` |
| `Replica_SQL_Running` | SQL 线程是否运行，正常为 `Yes` |
| `Last_IO_Error` / `Last_SQL_Error` | 最近一次连接或回放错误，排查 1062/1236 先看这里 |
| `Source_Log_File` / `Read_Source_Log_Pos` | 从主库读到的最新位点 |
| `Relay_Log_File` / `Relay_Log_Pos` | 中继日志进度 |
| `Exec_Source_Log_Pos` | 已回放到主库 binlog 的位置 |
| `Retrieved_Gtid_Set` / `Executed_Gtid_Set` | 已拉取 / 已执行的 GTID 集合 |
| `Auto_Position` | 是否为 GTID 自动定位 |
| `Seconds_Behind_Source` | 粗略的延迟秒数 |
| `Last_SQL_Error_Timestamp` | 最近 SQL 错误时间 |

在 8.0.22+ 也可以用性能模式表：`performance_schema.replication_connection_status`、`replication_applier_status_by_worker`，按 worker 看回放进度与最近错误。

## 主从延迟

### 延迟的常见来源

- **主库大事务**：一次删除/更新几百万行的事务，binlog 事件量大，既拖慢主库提交，也让从库长时间回放。
- **DDL**：`ALTER TABLE` 等 DDL 串行执行且可能重建表，从库回放时间远超主库，并阻塞后续事务。
- **无主键表的行更新**：`ROW` 模式下无主键表更新按全表扫描匹配行，回放开销剧增；生产表必须显式主键。
- **从库回放能力不足**：单线程 SQL 线程重放全部事务，或并行复制按库分发而实际只有单个库写入。
- **硬件、IO、网络与额外负载**：从库磁盘慢、刷脏慢、主从带宽不足，或从库承担报表、备份、大查询抢占资源。
- **从库上的锁与长事务**：从库 `SELECT ... FOR UPDATE` 或备份工具锁表导致回放等待。

### 并行复制（MTS）

MySQL 5.7+ 支持多线程回放（多线程复制，Multithreaded Replication），由 `replica_parallel_workers` 控制 worker 数，`replica_parallel_type` 控制分发策略：

- `DATABASE`：按库名分发给不同 worker，单库写入场景没有效果。
- `LOGICAL_CLOCK`：利用主库组提交信息，同一组内、互不冲突的事务可以并行回放，是现代默认策略。依赖 `binlog_transaction_dependency_tracking` 记录事务依赖。
- 基于 `WRITESET`（`binlog_transaction_dependency_tracking=WRITESET`）：按事务修改的行集合判断冲突，进一步减少主库串行事务之间的依赖，提升从库并行度；需要 `binlog_row_image=FULL`。
- GTID 模式下所有策略都基于 GTID 定位，`replica_parallel_type` 的 DATABASE 已不推荐。

开启并行复制还要保证 `replica_preserve_commit_order=ON`，让 worker 按主库提交顺序对外可见，避免从库读到乱序数据；同时注意 `replica_checkpoint_group`、`replica_checkpoint_period` 影响位点刷新的粒度。

### 监控与判断真实延迟

`SHOW REPLICA STATUS` 里的 `Seconds_Behind_Source` 是启发式估算：它比较当前正在回放的事件时间戳与从库系统时间，问题不少：

- 回放空闲时返回 0，但可能是复制已经断了、I/O 线程还没拉到新事件；
- 主库大事务执行过程中从库可能显示 0，等事务提交后才突然变大；
- 多线程回放时取的是某个位点的时间差，不精确；
- 主库系统时钟回拨或时区不一致会让它失真。

更可靠的做法是直接比对 GTID 集合：

```sql
-- 主库
SELECT @@GLOBAL.gtid_executed;

-- 从库
SELECT @@GLOBAL.gtid_executed;
SELECT RECEIVED_TRANSACTION_SET FROM performance_schema.replication_connection_status;
```

判断“从库落后多少事务”，看主库 `gtid_executed` 减去从库 `gtid_executed`。也可以用心跳表或复制延迟工具（Percona `pt-heartbeat`）：在工具表里写时间戳，主从对比差值得到真延迟，不依赖时钟同步。

### 读写分离下如何处理延迟

- **强制走主库**：写后立即读、支付、库存扣减等关键路径读主库；按业务标记或事务上下文路由。
- **等位点读**：写操作返回时记录当前 GTID 或位点，后续读请求要求从库 `WAIT_FOR_EXECUTED_GTID_SET(gtid, timeout)` 或比对位点后再读。
- **半同步**：保证主库提交时至少一个从库收到日志，减弱“主库已返回而从库还没收到”的窗口，但不能保证从库已回放，读从库仍可能有延迟。
- **从库分组隔离**：报表/离线从库与在线读从库分开，避免慢查询影响在线延迟。
- **降级切换**：延迟超过阈值时路由层自动把读流量切回主库，同时告警。

## 读写分离的接入方式

读写分离的架构位置主要有三类：

| 方式 | 做法 | 特点 |
|---|---|---|
| 应用层多数据源 | 代码里配置主从两套连接池，用注解/AOP/上下文决定走哪个 | 无额外组件、行为透明，但每个语言和框架都要重复实现，动态路由和事务传播容易写错 |
| 中间件/代理 | 部署代理层（ShardingSphere-Proxy、MySQL Router、ProxySQL、MaxScale、Vitess 等），应用连代理 | 协议兼容 MySQL，支持读写路由、负载均衡、延迟感知、故障摘除；多一跳网络与代理运维成本 |
| 驱动层/ORM | 驱动或框架内置主从模式（如某些链接池、ORM 的读写分离插件） | 接入简单，能力受限于驱动，跨语言支持不一致 |

架构上要注意：事务内一律走主库，否则会破坏一致性，路由组件必须在事务边界强制主库；写后读一致性靠延时双写、强制主库或等位点读兜住复制延迟；代理按 `Seconds_Behind_Source` 或 `pt-heartbeat` 摘除延迟从库；从库开 `read_only` 与 `super_read_only` 防止误写；连接池与预编译语句要避免会话级的“当前走从库”状态残留。读写分离只解决读扩展，写入拆分与分布式事务属于分库分表方案，二者经常同时使用但路由层分开配置。

## 高可用与故障切换

### 切换时的数据丢失窗口

异步复制下主库宕机，已经提交但尚未传到从库的事务会丢，丢失窗口等于主从复制延迟。半同步（`AFTER_SYNC`）可以把窗口缩小到“已收到但未回放”的事务，仍不是零。若要强一致需要 MGR 或基于共识的云数据库多可用区部署。

故障切换要回答三个问题：谁是新主、旧主恢复后如何重新加入、如何防止两个主同时被写入。

### 脑裂与 fencing

脑裂指网络分区或旧主未真正宕机时，两个实例都认为自己是主库并接受写入。避免手段：

- **多数派确认**：选主和提升需要集群多数节点同意（MGR、Paxos/Raft 类方案）。
- **fencing**：通过 STONITH、VIP 摘除、云主机隔离、代理层只路由到新主等方式先让旧主不可写，再提升新主。
- **只读保护**：旧主恢复后以从库身份重新加入，`read_only` 保持开启，必要时 `RESET SOURCE` 或重建数据。
- **切换前确认位点**：选择延迟最小、GTID 最全的从库做新主，切换脚本先比对各从库 `gtid_executed` 再决定提升谁。

### 常见高可用方案

- MHA：Manager 负责监控与切换，Node 负责差异日志补齐与从库提升，支持半同步；项目较老，常见于存量系统。
- Orchestrator：通过复制关系自动发现拓扑，支持自动/手动切换、级联拓扑与防脑裂，常配合 VIP 或代理层使用。
- MGR：MySQL 内置组复制，支持单主/多主与自动选主，成员通过 Paxos 认证事务，需要至少三个节点、GTID 与行格式 binlog。
- 云托管：RDS、PolarDB、Aurora 等把主从、备份与切换封装为服务，应用只需处理连接地址变化或依赖代理；云托管不消除复制语义，仍需关注从库延迟与一致性。

## 常见复制问题排查

### 1062 主键冲突

报错 `Duplicate entry '...' for key 'PRIMARY'`，说明从库已有该主键记录，而主库回放了插入。常见成因：从库被误写、主从数据在初始化时未对齐、GTID 未正确设置导致重复回放、双主互写或切换后旧数据残留。

处理：

- 先核对两边数据差异，不要直接 `sql_slave_skip_counter` 跳过——跳过会永久丢失这一行差异，后续事务可能继续报错。
- 若是初始化时的不一致，重新用 `clone` 或备份重建从库最干净。
- 若是业务冲突（例如切换后旧主又写入），需要停业务比对，必要时在有 GTID 的情况下定位冲突事务后手工补偿。

### 1236 位点错误 / binlog 缺失

报错类似 `Got fatal error 1236 from source when reading data from binary log: 'Could not find first log file name in binary log index file'` 或 `Client requested master to start replication from position > file size`。原因通常是：

- 从库配置的传统位点指向主库不存在的 binlog 文件或超出大小（主库做过 `PURGE BINARY LOGS`、主库重建过、从库位点过期）；
- 使用 file+pos 时从库位点与主库不一致；
- 主库 binlog 被清理，从库需要补缺失时间段的数据。

处理：GTID 模式下改为 `SOURCE_AUTO_POSITION = 1`；若主库已无可用的 binlog，只能从最近全量备份重建从库。生产上应设置 `binlog_expire_logs_seconds` 覆盖备份周期与最长从库离线时间。

### 认证插件导致连接失败

MySQL 8.0 默认认证插件为 `caching_sha2_password`，旧从库或未配置 TLS 时可能出现 `Authentication plugin 'caching_sha2_password' reported error`、`don't support authentication protocol` 等错误。解决方式：

- 主从都升级并开启 TLS，使用 `SOURCE_SSL = 1`；
- 主库复制用户使用 `mysql_native_password`（需兼容性权衡，8.4 默认禁用该插件）；
- 连接时指定 `GET_SOURCE_PUBLIC_KEY = 1`（等同客户端 `--get-server-public-key`），允许从库在首次认证时通过未加密连接获取主库 RSA 公钥；
- 检查 `repl` 用户的主机白名单是否包含从库真实 IP，以及防火墙是否放通 3306。

### server-id 冲突

拓扑内任意两个实例 `server-id` 相同，会导致复制事件被识别为自身产生、级联复制中断或位点错乱；同一云实例改 IP 后重复部署也容易撞号。批量部署时用脚本分配唯一 ID（如按机房+IP 尾段或统一配置中心生成），变更后重启实例或在 `CHANGE REPLICATION SOURCE TO` 后检查实际生效值。

### 从库写入与跳过错误

`read_only` / `super_read_only` 应长期开启。运维脚本或备份还原后要检查参数是否被临时改回。

`SET GLOBAL sql_slave_skip_counter = N`（8.0.23+ 语法为 `sql_replica_skip_counter`）会跳过一个或多个主库事件，只在 GTID 关闭时可用，且有明显风险：跳过的是事件而不是完整事务，可能在事务中途跳过导致数据缺少半截；GTID 模式下该参数直接不可用。正确做法是在确认影响可控后定位具体事务，做数据修复，而不是绕过错误让 SQL 线程跑起来。

### 中继日志损坏

从库异常断电、磁盘满或 IO 错误后可能出现 `Relay log read failure`、`unable to open relay log`、中继日志 CRC 校验失败。MySQL 5.6 以后 relay log 有校验与崩溃自愈，但仍可能因磁盘损坏需要：

```sql
STOP REPLICA;
RESET REPLICA ALL;
-- 重新配置复制起点（GTID 模式下丢失中继日志通常可自动重拉）
START REPLICA;
```

如果 `GTID_PURGED` 与已执行集合缺失，需要从备份重新初始化。注意 `relay_log_recovery=ON` 对崩溃后的中继日志自动丢弃并重新拉取，生产建议开启。

### 从库延迟突然增大

排查先定位卡在哪一段：看 `SHOW REPLICA STATUS` 判断是拉取慢（IO/网络）还是回放慢（大事务/锁）；看 `performance_schema.replication_applier_status_by_worker` 找最慢 worker 及其当前事务；查从库是否被大查询、备份或磁盘 IO 打满；查主库是否刚经历大事务、DDL 或批量导入，若是则等回放追平并把在线读流量切走；检查从库是否有多列缺失主键或外键级联的表，这类表回放效率低，应补主键并评估并行复制参数。

长期治理：开启并行复制与 `WRITESET`、从库隔离分析类流量、拆分大事务（分批 update/delete）、用 `pt-online-schema-change`/`gh-ost` 替代直接 DDL、控制 binlog 保留周期。

## 备份与时间点恢复

复制不能替代备份。主库误删数据会被原样复制到所有从库，需要独立的备份体系。

典型流程分四步。周期全量备份用 `mysqldump --single-transaction --master-data=2`（逻辑）或 `xtrabackup --backup`（物理），记录备份时刻的 binlog 位点或 GTID 集合；从库做备份时记录从库自身位点并换算到主库。主库保留 binlog 的周期要覆盖最近一次可用全量备份到当前，并建议开启 `log_replica_updates` 让从库也有完整 binlog。恢复时先把全量备份还原到临时实例，再按 `xtrabackup_binlog_info` 或导出文件注释里的位点用 `mysqlbinlog` 重放到误操作之前：

```bash
mysqlbinlog --start-position=1234 --stop-position=5678 \
  mysql-bin.000010 | mysql -uroot -p

# GTID 排除某个误操作事务
mysqlbinlog --exclude-gtids='uuid:42' mysql-bin.000010 | mysql -uroot -p
```

恢复完成后比对校验和或关键表行数，确认无误再切流量或回灌生产。定期在测试环境演练全量 + binlog 重放，确认备份可读、位点正确、耗时满足 RTO/RPO。
