---
title: 本月连续登录至少 3 天的玩家（腾讯面试手撕 SQL）
platform: 腾讯
difficulty: 中等
id: tencent-consecutive-login-3-days
url: ""
tags:
  - 窗口函数
  - ROW_NUMBER
  - LAG
  - 连续登录
topics: []
patterns: []
date_added: 2026-12-19
date_reviewed: []
---

# 本月连续登录至少 3 天的玩家（腾讯面试手撕 SQL）

> 腾讯面试手撕题 · 窗口函数 · 连续登录问题

这是一道腾讯面试手撕 SQL（Structured Query Language，结构化查询语言）题，考察用窗口函数处理「连续登录」类问题。

## 题目描述

有一张玩家登录日志表 `login_log`，记录每个玩家的登录编号 `player_id` 和登录时间 `login_time`。同一个玩家一天可能登录多次。请找出**给定月份内连续登录 3 天及以上**的所有玩家，按 `player_id` 升序输出。

需要同时满足下面几条口径：

- 连续登录按**自然日**计算：一天内登录多次只算一天；11 月 30 日和 12 月 1 日算相邻两天，不看两次登录是否正好相隔 24 小时。
- 连续登录的这些天必须**全部落在给定月份内**。例如 11 月 30 日、12 月 1 日、12 月 2 日，在 12 月内只算连续 2 天，不满足「12 月内连续 3 天」。
- 只要存在一段连续 3 天及以上的记录就输出该玩家；同一个玩家这个月有多段连续记录，也只输出一次。

示例取 **2026 年 12 月**。实际查询时把本月的 1 日和下月 1 日作为参数传入，本文为了能直接运行示例，写成 `'2026-12-01'` 和 `'2027-01-01'`。

**输出：** `player_id`（升序，不重复）

## 表结构

### 表：login_log（玩家登录日志）

```sql
CREATE TABLE login_log (
    player_id  INTEGER NOT NULL,
    login_time TIMESTAMP NOT NULL
);
```

| 字段名 | 类型 | 说明 |
| --- | --- | --- |
| player_id | INTEGER | 玩家编号 |
| login_time | TIMESTAMP | 登录时间，包含日期和时分秒 |

## 示例数据

### login_log

| player_id | login_time |
| --- | --- |
| 1001 | 2026-12-01 08:05:12 |
| 1001 | 2026-12-01 19:30:40 |
| 1001 | 2026-12-02 09:12:03 |
| 1001 | 2026-12-03 10:05:27 |
| 1001 | 2026-12-05 08:00:11 |
| 1001 | 2026-12-06 08:15:42 |
| 1001 | 2026-12-07 09:00:05 |
| 1001 | 2026-12-08 09:20:33 |
| 1002 | 2026-11-30 23:10:00 |
| 1002 | 2026-12-01 00:20:15 |
| 1002 | 2026-12-02 09:00:00 |
| 1003 | 2026-12-10 08:00:00 |
| 1003 | 2026-12-10 21:15:30 |
| 1003 | 2026-12-11 09:00:00 |
| 1003 | 2026-12-13 09:30:00 |
| 1003 | 2026-12-14 09:40:00 |
| 1003 | 2026-12-15 09:50:00 |
| 1004 | 2026-12-01 09:00:00 |
| 1004 | 2026-12-02 09:00:00 |
| 1004 | 2026-12-02 20:00:00 |
| 1004 | 2026-12-03 09:00:00 |
| 1005 | 2026-12-20 08:00:00 |
| 1005 | 2026-12-21 08:00:00 |
| 1005 | 2026-12-23 08:00:00 |
| 1005 | 2026-12-24 08:00:00 |

可复制运行的建表与插入语句：

```sql
INSERT INTO login_log (player_id, login_time) VALUES
(1001, '2026-12-01 08:05:12'),
(1001, '2026-12-01 19:30:40'),
(1001, '2026-12-02 09:12:03'),
(1001, '2026-12-03 10:05:27'),
(1001, '2026-12-05 08:00:11'),
(1001, '2026-12-06 08:15:42'),
(1001, '2026-12-07 09:00:05'),
(1001, '2026-12-08 09:20:33'),
(1002, '2026-11-30 23:10:00'),
(1002, '2026-12-01 00:20:15'),
(1002, '2026-12-02 09:00:00'),
(1003, '2026-12-10 08:00:00'),
(1003, '2026-12-10 21:15:30'),
(1003, '2026-12-11 09:00:00'),
(1003, '2026-12-13 09:30:00'),
(1003, '2026-12-14 09:40:00'),
(1003, '2026-12-15 09:50:00'),
(1004, '2026-12-01 09:00:00'),
(1004, '2026-12-02 09:00:00'),
(1004, '2026-12-02 20:00:00'),
(1004, '2026-12-03 09:00:00'),
(1005, '2026-12-20 08:00:00'),
(1005, '2026-12-21 08:00:00'),
(1005, '2026-12-23 08:00:00'),
(1005, '2026-12-24 08:00:00');
```

## 预期输出

| player_id |
| --- |
| 1001 |
| 1003 |
| 1004 |

逐个看样例：

- **1001**：12 月 1、2、3 日是一段 3 天，12 月 5、6、7、8 日又是一段 4 天；两段都满足，但玩家只输出一次。
- **1002**：11 月 30 日到 12 月 2 日在整条时间线上连续，但在 12 月内只有 1、2 日两天。先截出本月记录后，只剩 2 天，不满足。
- **1003**：12 月 10 日登录两次、11 日一次，但 12 日断了；13、14、15 日才是连续 3 天，满足。
- **1004**：12 月 1、2、3 日连续三天，其中 2 日登录了两次。必须先把同一天合并，才能正确数出 3 天。
- **1005**：只有 12 月 20、21 日和 23、24 日两段各 2 天的记录，中间断档不能拼起来，不满足。

## 解题思路

### 先把三个口径定清楚

这题难的不是写出 `OVER`，而是先把「连续登录」翻译成行与行之间的关系：

1. **一天只能算一行。** 原始表里同一天可能有多次登录，先用 `DISTINCT` 按 `(player_id, 登录日期)` 去重。
2. **本月范围要在判连续之前截好。** 用半开区间 `[本月 1 日, 下月 1 日)` 过滤原始 `login_time`，既能跨库表达，又不会对时间列套 `YEAR()`、`MONTH()` 之类的函数。先截本月，才能保证连续段全部落在本月内。
3. **连续段要有一个「组号」。** 同一个玩家的日期排序后，连续日期之间每天差 1；一旦断了，差就大于 1。只要能把连续日期的行分到同一组，剩下就是普通的 `GROUP BY` + `COUNT(*) >= 3`。

关键的窗口函数是 **`ROW_NUMBER()`**：它对每个玩家按日期从早到晚编号 1、2、3……。连续日期上的「日期」和「编号」同时加 1，所以它们的差保持不变；断档后日期跳得比编号快，差值就会改变。这个差值正好可以当连续段的组号。

### 为什么必须先按天去重

拿 1004 的 12 月 1、2、3 日举例：2 日登录了两次。如果不去重，直接对原始行编号并做「日期减编号」，会得到：

| login_date | 行号 rn | login_date - rn |
| --- | --- | --- |
| 12-01 | 1 | 11-30 |
| 12-02 | 2 | 11-30 |
| 12-02 | 3 | 11-29 |
| 12-03 | 4 | 11-29 |

差值 `11-30` 和 `11-29` 各只有 2 行，于是 1004 会被误判为「没有连续 3 天」。实际上去重后是：

| login_date | rn | login_date - rn |
| --- | --- | --- |
| 12-01 | 1 | 11-30 |
| 12-02 | 2 | 11-30 |
| 12-03 | 3 | 11-30 |

三行同属一组，`COUNT(*) = 3`，才能正确选出 1004。所以「按天合并」不是可选的优化，而是正确性的前提。

### 解法一：`ROW_NUMBER()` 编号，差值相同的是一段

先把每个玩家去重后的日期编号；对 1001 的 7 个日期，编号与差值如下：

| login_date | rn | grp = login_date - rn |
| --- | --- | --- |
| 12-01 | 1 | 11-30 |
| 12-02 | 2 | 11-30 |
| 12-03 | 3 | 11-30 |
| 12-05 | 4 | 12-01 |
| 12-06 | 5 | 12-01 |
| 12-07 | 6 | 12-01 |
| 12-08 | 7 | 12-01 |

12 月 1 到 3 日共用 `grp = 11-30`（3 行）；12 月 5 到 8 日共用 `grp = 12-01`（4 行）。两组的行数都不少于 3，所以 1001 满足条件。

完整写法用公共表表达式（CTE）分三步，下面的日期减法是 PostgreSQL 写法：

```sql
WITH daily AS (
    -- 1. 这个月内，每个玩家每天只保留一行
    SELECT DISTINCT
           player_id,
           CAST(login_time AS DATE) AS login_date
    FROM login_log
    WHERE login_time >= '2026-12-01'   -- 实际可换成 :month_start
      AND login_time <  '2027-01-01'   -- 实际可换成 :next_month_start
),
numbered AS (
    -- 2. 每个玩家按登录日期从早到晚编号
    SELECT player_id,
           login_date,
           ROW_NUMBER() OVER (
               PARTITION BY player_id
               ORDER BY login_date
           ) AS rn
    FROM daily
),
islands AS (
    -- 3. 连续日期会得到相同的 grp；断档后 grp 变化
    SELECT player_id,
           login_date,
           rn,
           login_date - rn::int AS grp
    FROM numbered
)
-- 4. 每段连续记录有几天；至少 3 天的玩家入选
SELECT DISTINCT player_id
FROM islands
GROUP BY player_id, grp
HAVING COUNT(*) >= 3
ORDER BY player_id;
```

几个细节：

- `rn::int` 是把编号转成整数。PostgreSQL 里 `ROW_NUMBER()` 返回 `bigint`，而 `date - bigint` 没有直接对应的运算符，所以日期减整数时先转成 `int`（本题月份内最多几十行，不会溢出）。
- 最后一定要有 `DISTINCT`：一个玩家可能有多段连续 3 天（例如 1001），按 `(player_id, grp)` 分组会输出多行，题目只要每个玩家出现一次。
- 这里用 `HAVING COUNT(*) >= 3`，不是 `= 3`：连续 4 天、5 天也必须入选。
- 示例把月份写成字面量；实际查询把 `'2026-12-01'` 和 `'2027-01-01'` 换成两个绑定参数即可，不要按当前时间在 SQL 里拼字符串。

### MySQL 8 写法：只换日期函数

思路完全一样，只是 MySQL 8 中「截成日期」和「日期减天数」的函数写法不同：

```sql
WITH daily AS (
    SELECT DISTINCT
           player_id,
           DATE(login_time) AS login_date
    FROM login_log
    WHERE login_time >= '2026-12-01'
      AND login_time <  '2027-01-01'
),
numbered AS (
    SELECT player_id,
           login_date,
           ROW_NUMBER() OVER (
               PARTITION BY player_id
               ORDER BY login_date
           ) AS rn
    FROM daily
),
islands AS (
    SELECT player_id,
           login_date,
           rn,
           DATE_SUB(login_date, INTERVAL rn DAY) AS grp
    FROM numbered
)
SELECT DISTINCT player_id
FROM islands
GROUP BY player_id, grp
HAVING COUNT(*) >= 3
ORDER BY player_id;
```

需要 MySQL **8.0 及以上**；5.7 既没有窗口函数也没有 `WITH`，不能直接运行这套写法。

### 解法二：`LAG()` 找断档，`SUM() OVER()` 给每段编号

解法一是「先假定连续，用差值识别断点」；反过来也可以直接**标记每一段从哪里开始**：

- 用 `LAG(login_date) OVER (PARTITION BY player_id ORDER BY login_date)` 取同一玩家上一天的登录日期。
- 当前日期与上一天登录日期相差大于 1 天（或这是第一行、没有上一天）时，说明新的一段开始，标记为 1；否则标记为 0。
- 对标记做按日期顺序的累计 `SUM(...) OVER (...)`：每遇到一个新段标记就加 1，累计值就是段号。之后仍然是按 `(player_id, 段号)` 分组数天数。

```sql
WITH daily AS (
    SELECT DISTINCT
           player_id,
           CAST(login_time AS DATE) AS login_date
    FROM login_log
    WHERE login_time >= '2026-12-01'
      AND login_time <  '2027-01-01'
),
gaps AS (
    -- 和上一天的间隔：第一行是 NULL，相邻两天是 1，断档后大于 1
    SELECT player_id,
           login_date,
           login_date - LAG(login_date) OVER (
               PARTITION BY player_id
               ORDER BY login_date
           ) AS gap_days
    FROM daily
),
streaks AS (
    -- 每遇到一个新段（首行或断档）就加 1，得到段号 grp
    SELECT player_id,
           login_date,
           SUM(CASE WHEN gap_days IS NULL OR gap_days > 1 THEN 1 ELSE 0 END) OVER (
               PARTITION BY player_id
               ORDER BY login_date
               ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
           ) AS grp
    FROM gaps
)
SELECT DISTINCT player_id
FROM streaks
GROUP BY player_id, grp
HAVING COUNT(*) >= 3
ORDER BY player_id;
```

这里用到了两个窗口函数：`LAG()` 负责「看上一行」，`SUM() OVER()` 负责「从第一行累计到当前行」。`CASE` 里的 `gap_days IS NULL` 用来处理每个玩家的第一行——没有上一天，自然是一段新开始。

两种解法都把结果归到「连续段」再计数，时间复杂度同阶，面试时答出任意一种都可以；解法一短一些，解法二更容易继续扩展成「每段起止日期」「每段天数」之类的问题。

## 窗口函数小结

| 窗口函数 | 在本题里的作用 | 备注 |
| --- | --- | --- |
| `ROW_NUMBER()` | 按玩家分组、按日期排序编号 | 解法一核心；去重后日期唯一，编号才和「第几天」对应 |
| `DENSE_RANK()` | 也可用来做「日期 − 名次」的差值 | 去重后效果与 `ROW_NUMBER()` 等价；它并不负责按天去重 |
| `LAG()` | 取同一玩家上一天的日期，判断是否断档 | 解法二核心；第一行返回 `NULL` |
| `SUM() OVER()` | 把「新段标记」累计成段号 | 解法二核心，也可以算累计消费、累计登录天数等 |
| `COUNT(*) OVER()` | 不压行，直接算出 `(player_id, grp)` 组内的天数 | 可以代替解法一外层的 `GROUP BY + HAVING`，再在外面筛 `>= 3` |
| `RANK()` | **不适合**直接拿来数连续登录天数 | 它是按日期并列排名；不能替代「按天去重」这一步 |

## 易错点总结

### 1. 不按天去重，反而会漏掉 1004

这是这题最隐蔽的错。如果直接对原始登录行做 `ROW_NUMBER()` 再算日期差，1004 在 12 月 2 日有两行，编号在中间多占一个，连续三天的差值被拆成两组各 2 行，最终漏掉 1004。上面的推演表已经走了一遍：原始行必须先在 `daily` 里 `SELECT DISTINCT player_id, 登录日期`。

### 2. 先算连续再截本月，把 1002 错算成跨月连续

11 月 30 日、12 月 1 日、12 月 2 日整条时间线有 3 天，但 12 月内只有 2 天。本文口径要求连续段全部在本月内，所以要先在 `WHERE` 里截出本月，再按天去重和编号。如果题目改口说「跨月相连也算」，就要把上月末最多两天一起纳入计算；这是题意变化，不是同一条 SQL 的写法问题。

### 3. 月份筛选写成 `YEAR(login_time) = 2026 AND MONTH(login_time) = 12`

这样既依赖数据库方言（SQLite 没有 `YEAR()` / `MONTH()`），又让函数包住了列，可能使 `login_time` 上的索引无法用于范围过滤。用半开区间 `login_time >= '2026-12-01' AND login_time < '2027-01-01'` 更通用，也更容易走索引。

### 4. 外层忘记 `DISTINCT` 导致同一个玩家重复出现

1001 在本月有两段 3 天以上的连续登录，`GROUP BY player_id, grp HAVING COUNT(*) >= 3` 会返回两行 1001。题目要求列出玩家编号，外层要 `SELECT DISTINCT player_id`。

### 5. 用 `= 3` 而不是 `>= 3`

1001 的第二段连续登录有 4 天，第一段有 3 天。如果面试时把条件写成 `HAVING COUNT(*) = 3`，虽然 1001 会因第一段入选，但像「只有一段连续 4 天」的玩家就会被漏掉。

## 面试追问

### 每位玩家本月最长连续登录天数是多少？

在解法一的 `islands` 之后，先数出每段天数，再按玩家取最大值：

```sql
-- 接在解法一的 islands CTE 之后
SELECT player_id,
       MAX(streak_days) AS max_consecutive_days
FROM (
    SELECT player_id,
           grp,
           COUNT(*) AS streak_days
    FROM islands
    GROUP BY player_id, grp
) AS t
GROUP BY player_id
ORDER BY player_id;
```

### 列出本月每段连续登录的起止日期

同样按 `(player_id, grp)` 分组，用 `MIN(login_date)` 和 `MAX(login_date)` 就能得到每段的开始、结束日期：

```sql
-- 接在解法一的 islands CTE 之后
SELECT player_id,
       MIN(login_date) AS start_date,
       MAX(login_date) AS end_date,
       COUNT(*) AS days
FROM islands
GROUP BY player_id, grp
HAVING COUNT(*) >= 3
ORDER BY player_id, start_date;
```

### 允许跨月连续时怎么改？

把 `WHERE` 里的下界改成比本月 1 日再早两天（例如 12 月要带上 11 月 29、30 日），算完连续段后再筛选「段内有本月日期且段长不少于 3」。如果题目只要求「任意月份找连续 3 天」，直接去掉月份过滤条件即可。

## 复杂度分析

设本月去重后的 `(player_id, login_date)` 行数为 $m$，不同玩家数为 $p$。

| 步骤 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 本月筛选 + 按天去重 | $O(m \log m)$ 或 $O(m)$ | $O(m)$ | 取决于数据库用排序还是哈希完成 `DISTINCT` |
| 窗口编号 / 断档标记 | $O(m \log m)$ | $O(m)$ | 按 `player_id` 分区、按日期排序；索引可减轻排序开销 |
| 分组计数 | $O(m)$ | $O(p \cdot g)$ | $g$ 为每个玩家的连续段数，通常远小于 $m$ |

整体时间 $O(m \log m)$，两种窗口解法的量级相同。真正影响性能的第一因素是月份过滤能否命中 `login_time` 上的索引；`SELECT DISTINCT player_id` 只是很小的结果集去重。

## 延伸阅读

- [SQL 速记](/docs/后端/SQL速记.html)：窗口函数、CTE、`GROUP BY / HAVING`、半开区间筛日期和方言差异的完整整理。
