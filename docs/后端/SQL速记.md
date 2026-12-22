---
title: SQL 速记
description: 从查询流水线、NULL、连接、分组讲到窗口函数的窗口与帧；配一套订单库例题、易错清单和方言差异表。
sidebar_position: 7
---

这篇不是按关键字排列的语法字典，而是一份围绕「这一步对行做了什么」组织的笔记：先建立查询、连接、分组和窗口的心智模型，再给规则、例子和容易踩的坑。每段 SQL 都可以直接运行，结果都能对上后面的附录数据。

正文只用可移植的核心 SQL，也就是 PostgreSQL、MySQL 8 和 SQLite 都支持的共同部分。分页、取年月、字符串拼接、自增主键、存储过程和触发器这些各家写法不同的内容，统一放在文末的方言差异表。

## 一、先建立两个模型

### 1.1 一条查询是一条流水线

写 SQL 前先确定一件事：**结果里的一行代表什么**。是一条订单明细、一个分组，还是「一条明细加上它所在分组的汇总」？这就是行粒度。后面几乎所有错误——重复求和、分组报错、连接后行数膨胀——都能追溯到粒度没想清楚。

还要记住：表里和结果里的行都没有默认顺序，结果也不自动去重。不加 `ORDER BY` 时，数据库可以按任意顺序返回行；连接后出现重复行是正常的。

SQL 的书写顺序和执行顺序不同。把它想成一条流水线，每一步接收上一步的行，产出新的行：

| 逻辑顺序 | 阶段 | 做什么 | 对写 SQL 的影响 |
| --- | --- | --- | --- |
| 1 | `FROM` / `JOIN` | 取出表，按条件配对，生成候选行 | 连接条件写 `ON`；漏写 `ON` 会得到两两组合 |
| 2 | `WHERE` | 过滤单行，只保留条件为真的行 | 不能用聚合函数、窗口函数，也看不到 `SELECT` 别名 |
| 3 | `GROUP BY` | 把相同键的行压成组，每组只留一行 | 之后的行代表一个分组，不再是明细 |
| 4 | `HAVING` | 过滤分组 | 可以用聚合函数；不要依赖 `SELECT` 别名 |
| 5 | `SELECT` | 计算输出列，执行窗口函数 | 别名从这里开始存在；窗口看到的行已经过前面所有步骤 |
| 6 | `DISTINCT` | 对 `SELECT` 的整行结果去重 | 不是只对第一列去重 |
| 7 | `ORDER BY` | 排序 | 可以使用 `SELECT` 别名，也可以写窗口函数 |
| 8 | 行数限制 | 取前 N 条或分页 | 各家语法不同，见文末方言表 |

最常混的三个位置，都可以从这张表推出来：行过滤在 `WHERE`，组过滤在 `HAVING`，输出列别名在 `WHERE` 里还不存在。窗口函数同理：它在 `WHERE`、`GROUP BY`、`HAVING` 之后才算出来，所以不能直接写进 `WHERE`。

看一个具体例子，注释标出每一步之后还剩什么：

```sql
SELECT category,
       COUNT(*) AS product_count,
       ROUND(AVG(price), 2) AS avg_price
FROM products                       -- 7 行商品
WHERE price >= 88                   -- 去掉两个 25 元的文具，剩 5 行
GROUP BY category                   -- 压成 2 组：数码 3 行、食品 2 行
HAVING COUNT(*) >= 2                -- 两组都满足，仍是 2 个分组
ORDER BY avg_price DESC;            -- 数码 609.0，食品 143.5
```

### 1.2 一套贯穿全文的订单库

五张表，关系很简单：

- `customers` 与 `orders` 是一对多：一个客户可以下多张订单，`orders.customer_id` 指向客户。
- `orders` 与 `order_items` 是一对多：一张订单有多条商品明细。`order_items` 的主键是 `(order_id, product_id)`，同一张订单里同一商品只占一行。
- `products` 与 `order_items` 是一对多：一个商品可以出现在多张订单里。
- `employees.manager_id` 指向同一张表的 `employee_id`，用来演示自连接。

两个字段的粒度要特别留意：`order_items.unit_price` 是**下单时的成交价**，不是当前商品价；`orders.shipping_fee` 是**订单级**字段，一张订单只有一个运费，但连接明细后会被复制到每一条明细行上。

| 表 | 一行代表 | 主要列 |
| --- | --- | --- |
| `customers` | 一个客户 | `customer_id`、`customer_name`、`city` |
| `products` | 一个商品 | `product_id`、`product_name`、`category`、`price`、`description` |
| `orders` | 一张订单 | `order_id`、`customer_id`、`order_date`、`shipping_fee` |
| `order_items` | 一张订单里的一种商品 | `order_id`、`product_id`、`quantity`、`unit_price` |
| `employees` | 一名员工 | `employee_id`、`employee_name`、`manager_id` |

完整的建表语句和初始数据放在文末附录。后文的查询结果都来自这套数据。

### 1.3 单表查询：先定列，再过滤和排序

**题目：** 查数码类商品的名称和价格，价格从高到低；价格相同按名称升序。

```sql
SELECT product_name, price
FROM products
WHERE category = '数码'
ORDER BY price DESC, product_name ASC;
```

排序键从左到右生效：前一个键相同才比较后一个键。`ASC` 是默认方向，可以省略；`DESC` 不能省。`ORDER BY` 在 `SELECT` 之后执行，所以可以使用输出列的别名。

**题目：** 计算每条订单明细的金额，按金额从高到低列出订单号、商品号和金额。

```sql
SELECT order_id, product_id, quantity * unit_price AS line_amount
FROM order_items
ORDER BY line_amount DESC;
```

这里用到了计算列和别名。别名只在 `SELECT` 之后可见：放在 `ORDER BY` 里可以，直接搬到 `WHERE line_amount > 100` 会报错；这时要么在 `WHERE` 里重复写表达式，要么把计算放进子查询或 CTE。

**范围、集合和模糊匹配：**

```sql
-- ① 2020 年 1 月的订单：用半开区间，不依赖日期函数
SELECT order_id, order_date
FROM orders
WHERE order_date >= '2020-01-01'
  AND order_date < '2020-02-01'
ORDER BY order_date;

-- ② 价格在 100 到 400 之间：BETWEEN 两端都包含
SELECT product_name, price
FROM products
WHERE price BETWEEN 100 AND 400;

-- ③ 品类属于指定集合
SELECT product_name, category
FROM products
WHERE category IN ('食品', '文具');

-- ④ 商品名以“无”开头
SELECT product_name
FROM products
WHERE product_name LIKE '无%';
```

- **半开区间 `[开始, 结束)`** 是筛日期的通用写法。`>= '2020-01-01' AND < '2020-02-01'` 不用管各家日期函数怎么写，也不会漏掉 1 月 31 日 23:59:59；代价是要自己算出下个月的第一天。
- **`BETWEEN a AND b` 等价于 `>= a AND <= b`**，两端都包含，不要和半开区间混用。
- **`LIKE`** 里 `%` 匹配任意多个字符（包括零个），`_` 匹配正好一个字符。大小写是否敏感取决于数据库排序规则，不要依赖默认行为。
- 字符串一律用单引号 `'林夏'`。标准 SQL 里双引号是标识符引用，MySQL 默认容忍双引号字符串，但不可移植。

## 二、NULL 与三值逻辑

`NULL` 表示「没有值」或「未知」，不是 0，也不是空字符串。SQL 里拿 `NULL` 和任何东西做 `=`、`<>` 比较，结果都不是真或假，而是第三种真值 **UNKNOWN（未知）**：

- `NULL = NULL` 的结果是 UNKNOWN，不是 TRUE；所以 `city = NULL` 一行也筛不出来，必须写 `IS NULL` / `IS NOT NULL`。
- `NOT UNKNOWN` 还是 UNKNOWN；在 `WHERE`、`ON`、`HAVING` 里只有条件为 **TRUE** 的行或分组会被保留，UNKNOWN 和 FALSE 一样被丢掉。这也是 `NOT IN` 含 `NULL` 时一行都不返回的原因。
- `TRUE OR UNKNOWN` 是 TRUE，`FALSE AND UNKNOWN` 是 FALSE，其余与 UNKNOWN 组合大多仍是 UNKNOWN。不需要背完整真值表，只要记住比较结果可能是 UNKNOWN，而 `WHERE` 只保留 TRUE。

**找出没有填写描述的商品：**

```sql
SELECT product_name
FROM products
WHERE description IS NULL;
```

结果是「无线鼠标」。`COALESCE(a, b, ...)` 返回第一个非空值，适合把查询结果里的 `NULL` 变成可展示的默认值，例如 `COALESCE(city, '未知')`。

**`IN` 和 `NOT IN` 的 NULL 陷阱：**

```sql
-- 无线鼠标的描述是 NULL，它不会出现在结果里
SELECT product_name
FROM products
WHERE description NOT IN ('青轴', '细口');
```

`x NOT IN (a, b)` 等价于 `x <> a AND x <> b`。只要子查询或列表里混进一个 `NULL`，`x <> NULL` 就是 UNKNOWN，整个条件对很多行都不成立：

```sql
-- 子查询返回 ('成都', NULL)；这条查询一行也不会返回
SELECT customer_name
FROM customers
WHERE city NOT IN (
    SELECT city
    FROM customers
    WHERE customer_id IN (1, 5)
);
```

需要「不存在这样的记录」时，用 `NOT EXISTS` 更稳。它不拿列表做比较，不会被 NULL 破坏：

```sql
-- 没买过 P01 的客户；从没下过单的顾南也算
SELECT c.customer_id, c.customer_name
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.customer_id = c.customer_id
      AND oi.product_id = 'P01'
)
ORDER BY c.customer_id;
```

**聚合函数也忽略 NULL。** `COUNT(*)` 数的是行数，不管行里有没有空值；`COUNT(列)` 只数该列非空的行；`SUM`、`AVG`、`MIN`、`MAX` 计算时跳过 NULL。客户表一共 6 行，其中 `city` 填了值的有 5 行：

```sql
SELECT COUNT(*) AS all_customers,
       COUNT(city) AS with_city
FROM customers;
```

结果是 `6` 和 `5`。如果一组里某列全是 NULL，`SUM`、`AVG`、`MIN`、`MAX` 返回 NULL，`COUNT(列)` 返回 `0`。

**连接里的 NULL 不相等。** `ON a.customer_id = b.customer_id` 遇到空键不会匹配，外连接则会为没匹配到的行补上 NULL。注意和 `GROUP BY` 的区别：分组时所有 NULL 会被放进同一个组，因为「分组」看的是是否同类，而不是逐个比较相等。

## 三、连接：先判断行数会怎么变

连接前先问两个问题：**关联键在两边是不是唯一的？一条左表行可能匹配几条右表行？** 这决定连接后结果的粒度和行数，也决定后面能不能直接 `SUM`。

### 3.1 连接怎么配对

把连接想成一个配对的循环：对左表的每一行，去右表里找所有满足 `ON` 条件的行，每找到一条就拼成一条结果行。

- `INNER JOIN`（直接写 `JOIN` 也是它）只保留配对成功的行。
- `LEFT JOIN` 保留左表所有行；右表没有匹配时，右表的列全部补 `NULL`。
- 没有 `ON` 的 `JOIN` 会变成两边所有行的两两组合（笛卡尔积），不是「自动按同名列连接」。旧式写法 `FROM a, b WHERE a.id = b.id` 逻辑上也是内连接，但新写法更清楚，漏条件时也更容易发现。

表别名（`o`、`oi`、`p`）既缩短 SQL，也能区分不同表里的同名列；连接后引用列时最好带上别名。

**题目：** 列出每条订单明细对应的商品名称和行金额。

```sql
SELECT o.order_id,
       o.order_date,
       p.product_name,
       oi.quantity,
       oi.unit_price,
       oi.quantity * oi.unit_price AS line_amount
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
ORDER BY o.order_id, p.product_id;
```

这里连接后的每一行代表**一条订单明细**。订单级字段（`order_date`）会在同一订单的多条明细上重复出现，这是连接放大的正常结果，但后面如果要按订单或客户求和就要小心。

### 3.2 基数：连接之后会变成几行

| 关系 | 连接后行数怎么变 | 例子 |
| --- | --- | --- |
| 1:1 | 左表一行最多配右表一行，行数不变 | 订单与它唯一的收货信息 |
| 1:N（左一到多右） | 一条左表行被复制 N 份 | `orders` 连 `order_items`，一张订单有多条明细 |
| N:1（左多到一右） | 每条左表行配一条右表行，行数不变 | `order_items` 连 `products`，每条明细查一个商品名 |
| N:M | 两边都可能放大，行数等于匹配对数 | 多张订单买同一个商品，再按商品汇总时 |

判断方法很直接：看 `ON` 的键在右表是不是主键或唯一键。不是唯一键，就可能一条左表行匹配多条右表行。**一对多连接之后，左表的订单级字段会被复制，不能再直接对它求和。**

### 3.3 左连接：保留没有匹配的行

**题目：** 统计每个客户的订单数，包括一个订单都没有的客户。

```sql
SELECT c.customer_id,
       c.customer_name,
       COUNT(o.order_id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.customer_name
ORDER BY c.customer_id;
```

结果里顾南的订单数为 `0`。这里必须写 `COUNT(o.order_id)`：没匹配到订单的客户，右表所有列都是 `NULL`，`COUNT(o.order_id)` 不统计空值；写成 `COUNT(*)` 会把左表那一行也算进去，于是变成 `1`。

**题目：** 找出没有下过订单的客户。

```sql
SELECT c.customer_id, c.customer_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

这叫反连接：左连接保留所有客户，没匹配的行右表列为空，再用 `IS NULL` 挑出来。也可以写成 `NOT EXISTS`，语义更直接。

**右表的条件放 `ON` 还是 `WHERE`：**

```sql
-- 保留所有客户；只有 3 月的订单能匹配上，其余客户的订单列为 NULL
SELECT c.customer_name, o.order_id
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.customer_id
 AND o.order_date >= '2020-03-01'
 AND o.order_date < '2020-04-01'
ORDER BY c.customer_id, o.order_id;
```

左连接里，右表的过滤条件放在 `ON` 里只影响「能不能匹配上」，左表行仍然保留；如果把 `o.order_date >= ...` 放到 `WHERE` 里，没匹配上的行日期是 `NULL`，条件不成立，整个左连接就退化成内连接了。

### 3.4 连接放大的坑：先聚合，再连接

**题目：** 计算每个有订单的客户消费总额（商品金额加运费）。

先看一个**会算错但能运行**的写法：

```sql
-- 错误示范：不要照抄
SELECT c.customer_id,
       c.customer_name,
       SUM(oi.quantity * oi.unit_price + o.shipping_fee) AS total_spent
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY c.customer_id, c.customer_name;
```

`shipping_fee` 是订单级字段，订单 1001 有两条明细，连接后运费 `10.00` 被复制到两行，各加了一次。林夏的总额会从正确的 931 变成 941，苏青从 315 变成 325。两个订单行本身没有算错，错在把「每单一个」的字段放进了「每条明细一行」的结果里求和。

正确做法是**先按订单聚合出订单金额，再按客户汇总**：

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.shipping_fee
)
SELECT c.customer_id,
       c.customer_name,
       SUM(ot.order_amount) AS total_spent
FROM customers c
JOIN order_totals ot ON ot.customer_id = c.customer_id
GROUP BY c.customer_id, c.customer_name
ORDER BY total_spent DESC, c.customer_id;
```

结果：周远 2097、林夏 931、苏青 315、陈默 209、白露 209。顾南没有订单，没有被内连接选出来；如果想显示 0，需要从 `customers` 出发 `LEFT JOIN`，再用 `COALESCE(SUM(ot.order_amount), 0)` 兜底。

规则：一张订单的运费、优惠、状态这类订单级字段，和明细连接前先想清楚它会被复制几份。修法有两种：先在子查询或 CTE 里按订单聚合，或者用相关子查询、窗口函数直接算订单级指标，不要对连接后的明细行直接求和。

### 3.5 存在性判断：JOIN、IN、EXISTS 怎么选

**题目：** 找出买过 `P01` 的客户。

用 `EXISTS` 写最贴近「存在一条购买记录」：

```sql
SELECT c.customer_id, c.customer_name
FROM customers c
WHERE EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.customer_id = c.customer_id
      AND oi.product_id = 'P01'
)
ORDER BY c.customer_id;
```

内层查询引用外层的 `c.customer_id`，这种子查询叫**相关子查询**：概念上对每个客户检查一次。`EXISTS` 只关心有没有行，不关心查出几行，也不关心 `SELECT 1` 里的 1；找到第一条就可以停。

用 `IN` 也能写，但要注意子查询里的 `NULL`：

```sql
SELECT customer_id, customer_name
FROM customers
WHERE customer_id IN (
    SELECT o.customer_id
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE oi.product_id = 'P01'
)
ORDER BY customer_id;
```

用 `JOIN` 写时必须处理重复行：一个客户可能有几张包含 `P01` 的订单，直接连接会出现多行，所以要 `DISTINCT`：

```sql
SELECT DISTINCT c.customer_id, c.customer_name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id = o.order_id
WHERE oi.product_id = 'P01'
ORDER BY c.customer_id;
```

怎么选：

- **只需要判断有没有**：优先 `EXISTS` / `NOT EXISTS`。它不会因为多条匹配记录制造重复行。
- **列表里是固定值，且子查询列非空**：可以用 `IN`；可能含 `NULL` 时 `NOT IN` 容易踩坑，见第二章。
- **连接后还要把右表的列显示出来**：才用 `JOIN`，需要去重时再考虑 `DISTINCT`。如果连接会放大行数、后面还要 `SUM`，`DISTINCT` 救不了金额，得先聚合或改用 `EXISTS`。

### 3.6 自连接：把同一张表当成两张表

**题目：** 列出每名员工及其直属上级的姓名，包括没有上级的员工。

```sql
SELECT e.employee_name AS employee,
       m.employee_name AS manager
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id
ORDER BY e.employee_id;
```

自连接的关键是给同一张表起两个不同别名，分别代表两个角色：`e` 是员工，`m` 是上级。这里用 `LEFT JOIN` 才能保留没有上级的安然；写成内连接，安然会消失。

## 四、分组与聚合

### 4.1 GROUP BY 把多行压成一行

`GROUP BY` 按列值把行分成若干组，每个组输出一行。同一组的行被压成一个汇总行，组内的明细不再单独出现。分组键列可以出现在 `SELECT` 里，其他列只能包在聚合函数里——因为一组有多行，未聚合的列取哪一行的值没有定义。标准 SQL 要求这样做，MySQL 在 `ONLY_FULL_GROUP_BY` 模式下也会报错。

**题目：** 统计每个品类的商品数、最低价、最高价和平均价。

```sql
SELECT category,
       COUNT(*) AS product_count,
       MIN(price) AS min_price,
       MAX(price) AS max_price,
       ROUND(AVG(price), 2) AS avg_price
FROM products
GROUP BY category
ORDER BY category;
```

结果里每个品类一行。`GROUP BY` 把 `NULL` 也当成一个分组键值：如果 `city` 有多个 `NULL`，它们会合成一组，而不是各自一组。

### 4.2 聚合函数和 NULL

聚合函数把一组值算成一个值，常见的有 `COUNT`、`SUM`、`AVG`、`MIN`、`MAX`。

- `COUNT(*)`：组内行数，不关心列值。
- `COUNT(列)`：只数该列非空的行。
- `COUNT(DISTINCT 列)`：去重后的非空值个数。
- `SUM`、`AVG`、`MIN`、`MAX`：都跳过 NULL；`AVG` 的分母是非空值的个数，不是总行数。
- 查询里用了聚合函数但没有 `GROUP BY` 时，整张表是一个唯一的组，最多返回一行；空表时 `COUNT(*)` 返回 0，`SUM` 返回 NULL。

### 4.3 WHERE 和 HAVING：一个在分组前，一个在分组后

**题目：** 找出总件数不少于 3 的订单，列出订单号和总件数。

```sql
SELECT order_id, SUM(quantity) AS total_quantity
FROM order_items
GROUP BY order_id
HAVING SUM(quantity) >= 3
ORDER BY order_id;
```

最容易犯的错是把 `HAVING SUM(quantity) >= 3` 写成 `WHERE SUM(quantity) >= 3`。区别直接从流水线来：

- `WHERE` 在分组**之前**过滤单行，所以「只看数量至少为 2 的明细行」写 `WHERE quantity >= 2`；
- `HAVING` 在分组**之后**过滤组，所以「订单总件数至少为 3」写 `HAVING SUM(quantity) >= 3`。

`HAVING` 里不同数据库对 `SELECT` 别名的支持不一致，较稳的写法是重复聚合表达式，而不是写 `HAVING total_quantity >= 3`。

### 4.4 条件聚合与 DISTINCT

`CASE` 按从上到下的顺序判断，命中第一个成立的条件就返回对应结果，都不成立才走 `ELSE`；没有 `ELSE` 时返回 `NULL`。它除了用于展示，还能配合 `SUM` 或 `COUNT` 做条件统计：

```sql
SELECT category,
       COUNT(*) AS product_count,
       SUM(CASE WHEN price >= 300 THEN 1 ELSE 0 END) AS expensive_count
FROM products
GROUP BY category
ORDER BY category;
```

这条查询一次扫描就同时算出每个品类的商品数和高价商品数。因为 `SUM` 跳过 NULL，也可以写成 `COUNT(CASE WHEN price >= 300 THEN 1 END)`。

**题目：** 列出下过订单的客户编号，重复的只保留一次。

```sql
SELECT DISTINCT customer_id
FROM orders
ORDER BY customer_id;
```

`DISTINCT` 作用在整个 `SELECT` 列表上：`SELECT DISTINCT customer_id, order_id` 里每一对都不同，基本等于没去重。它适合「结果投影后去重」，**不是**修复连接放大、重复求和的工具。

## 五、子查询与 CTE

### 5.1 子查询放在不同位置，返回形状不同

**① `SELECT` 里：返回一个标量（一行一列）。**

```sql
SELECT p.product_id,
       p.product_name,
       (SELECT COALESCE(SUM(oi.quantity), 0)
        FROM order_items oi
        WHERE oi.product_id = p.product_id) AS units_sold
FROM products p
ORDER BY p.product_id;
```

标量子查询必须对每行只返回一个值；如果没有行返回，结果是 `NULL`，所以这里用 `COALESCE(..., 0)` 变成 0。如果返回多行，标准 SQL 会报错。

**② `WHERE` 里：返回一列值，供 `IN` / `EXISTS` 比较。**

```sql
SELECT customer_id, customer_name
FROM customers
WHERE customer_id IN (
    SELECT customer_id
    FROM orders
    WHERE order_date >= '2020-01-01'
      AND order_date < '2020-02-01'
)
ORDER BY customer_id;
```

**③ `FROM` 里：返回一张临时表，叫派生表。**

```sql
SELECT c.customer_name, t.order_id, t.order_amount
FROM (
    SELECT o.order_id,
           o.customer_id,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.shipping_fee
) AS t
JOIN customers c ON c.customer_id = t.customer_id
WHERE t.order_amount >= 1000
ORDER BY t.order_amount DESC;
```

`FROM` 里的子查询必须有别名（这里是 `AS t`），之后可以像普通表一样连接和筛选。外层 `WHERE` 才能引用内层算出的别名 `t.order_amount`。

### 5.2 相关子查询是怎么执行的

不引用外层列的子查询只依赖自己的表，可以先独立算一次。像 5.1 第一个例子那样引用外层 `p.product_id` 的子查询叫**相关子查询**：概念上外层每来一行，就把它代入内层查一次。`EXISTS` 版本更明显——它只判断有没有匹配行，找到第一条就可以停止。

相关子查询读起来直观，但不是万能写法：数据量大时逐行相关子查询通常不如先聚合再左连接。学习阶段先写对、写清楚，再看执行计划优化。

### 5.3 CTE：把步骤起个名字

`WITH ... AS (...)` 定义的公共表表达式（CTE，Common Table Expression）和派生表作用类似，但可以按顺序起多个名字，读起来像在写解题步骤：

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.shipping_fee
),
customer_totals AS (
    SELECT customer_id,
           SUM(order_amount) AS total_spent
    FROM order_totals
    GROUP BY customer_id
)
SELECT c.customer_name,
       ot.order_id,
       ot.order_amount,
       ct.total_spent
FROM order_totals ot
JOIN customers c ON c.customer_id = ot.customer_id
JOIN customer_totals ct ON ct.customer_id = ot.customer_id
WHERE ot.order_amount >= 300
ORDER BY ct.total_spent DESC, ot.order_id;
```

每一层只做一件事：`order_totals` 算每张订单，一行一张订单；`customer_totals` 再把订单汇总到客户，一行一个客户；最后连接展示。CTE 默认只在紧跟的这一条语句里有效，不会创建永久表，也不保证被物化（优化器可能把定义内联展开）；它只是给一段查询起名字、把粒度变化显式写出来。

## 六、窗口函数：保留每一行，按当前行的窗口计算

### 6.1 「窗口」是什么，为什么叫窗口

`GROUP BY` 会把一组行压成一行，明细行就没了。窗口函数解决的是另一类问题：**不减少行数，同时算出每一行所在分组的汇总或排名。**

对结果中的**每一行**，`OVER (...)` 会为它划出一组相关的行——可以想成「站在当前行，透过一扇窗口看到的一组行」。函数在这组行上算出一个值，挂回当前行。这组行叫**窗口**，窗口里精确包含哪些行又叫**帧（frame）**。它不是图形界面里的窗口，而是当前行看到的数据范围。

两种方式的对比：

| | `GROUP BY` + 聚合 | 窗口函数 `... OVER (...)` |
| --- | --- | --- |
| 输出行数 | 每组压成一行 | 原有多少行仍是这么多行 |
| 每行看到什么 | 当前组的所有行 | 当前行自己的窗口 / 帧 |
| 典型用途 | 只要每个分组一个汇总值 | 保留明细，同时加排名、组内总计、累计、上一行 |

**题目：** 列出每个商品，同时显示它所在品类的总价，以及它占品类总价的比例。

```sql
SELECT category,
       product_name,
       price,
       SUM(price) OVER (PARTITION BY category) AS category_total,
       ROUND(price * 1.0 / SUM(price) OVER (PARTITION BY category), 4) AS price_share
FROM products
ORDER BY category, price DESC;
```

`SUM(price) OVER (PARTITION BY category)` 没有把数码的三个商品合成一行，而是把数码的总价 1827 显示在每一条数码商品旁边。乘 `1.0` 是为了避免某些数据库里整数相除截断小数。

### 6.2 OVER 里的三层：分区、排序、帧

窗口函数的完整写法：

```sql
函数(...) OVER (
    PARTITION BY 分区列
    ORDER BY 排序键
    ROWS BETWEEN 起始边界 AND 结束边界
)
```

三层各管一件事：

1. **`PARTITION BY`：切分区。** 按列值把结果行切成互不干扰的区块，函数在每个区块内独立计算。不写 `PARTITION BY` 时整个结果是一个分区。和 `GROUP BY` 不同，分区不会把行压掉；`NULL` 分区也归在一起。
2. **`ORDER BY`：在分区内排序。** 排名函数、`LAG` / `LEAD` 和累计计算都依赖这个顺序。排序键不唯一时，同一组键的行先后没有规定，想得到确定结果要加唯一键兜底。
3. **帧（frame）：当前行实际能看到哪些行。** `ROWS` / `RANGE` 加 `BETWEEN 起始边界 AND 结束边界` 指定范围；不写 frame 时数据库使用默认帧，默认帧和 `ORDER BY` 有关，见下一节。

边界的写法：

| 边界 | 意思 |
| --- | --- |
| `UNBOUNDED PRECEDING` | 分区里的第一行 |
| `n PRECEDING` | 当前行往前数 n 行（`ROWS`）或往前 n 个排序键值（`RANGE`） |
| `CURRENT ROW` | 当前行；在 `RANGE` 下还包括所有排序键并列的行 |
| `n FOLLOWING` | 当前行往后数 n 行 |
| `UNBOUNDED FOLLOWING` | 分区里的最后一行 |

看一个逐行累计的例子。数码类商品按价格从低到高是 129、399、1299：

```sql
SELECT category,
       product_name,
       price,
       SUM(price) OVER (
           PARTITION BY category
           ORDER BY price, product_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS running_sum
FROM products
ORDER BY category, price, product_id;
```

`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` 表示「从分区第一行一直加到自己这一行」：

| 当前行（数码） | 价格 | 当前行看到的帧 | `running_sum` |
| --- | --- | --- | --- |
| 无线鼠标 | 129 | 129 | 129 |
| 机械键盘 | 399 | 129、399 | 528 |
| 显示器 | 1299 | 129、399、1299 | 1827 |

如果换成 `ROWS BETWEEN 1 PRECEDING AND CURRENT ROW`，窗口就只有「上一行加当前行」，三行结果是 129、528、1698——当前行往下走，窗口跟着滑动，这就是「滑动窗口」的由来。

### 6.3 ROWS 与 RANGE，以及默认帧的坑

- **`ROWS` 按物理行数数。** `1 PRECEDING` 就是上一行，不管上一行值是多少。
- **`RANGE` 按排序键的值数。** `CURRENT ROW` 会把与当前行排序键相同的所有行（并列值，也叫 peer）都算进来。

默认帧是窗口函数最容易出错的地方：

| `OVER` 里写了什么 | 默认帧 | 实际含义 |
| --- | --- | --- |
| 只有 `PARTITION BY`，没有 `ORDER BY` | 整个分区 | 组内总计，每条明细都看到同一个汇总值 |
| 有 `ORDER BY` | `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | 从分区第一行到当前行，**并且包括所有与当前行排序键相同的行** |

文具类的笔记本和便签都是 25 元，正好能看出差别：

```sql
SELECT product_name,
       price,
       SUM(price) OVER (
           PARTITION BY category
           ORDER BY price
       ) AS default_sum,
       SUM(price) OVER (
           PARTITION BY category
           ORDER BY price, product_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS rows_sum
FROM products
WHERE category = '文具'
ORDER BY product_id;
```

`default_sum` 两行都是 `50`：因为两行价格并列，默认的 `RANGE` 把两个 peer 一起算进了当前行的帧。`rows_sum` 在 `ORDER BY price, product_id` 的确定顺序下逐行累加，笔记本是 `25`，便签是 `50`。

所以写累计或移动平均时：**如果你要的是逐行滚动，显式写 `ROWS BETWEEN ...` 并在 `ORDER BY` 里加唯一键兜底**；如果你需要把同一时间点或同一数值的并列行一起算（比如同一天的多笔订单合计），用 `RANGE` 才是对的，但要明确知道自己在选它。只写 `ORDER BY` 不写 frame，默认就是 `RANGE`。

### 6.4 函数分四类，谁受帧影响

窗口函数不只是聚合。按作用可以分成四类，是否受帧影响各不相同：

| 类别 | 常见函数 | 受 frame 影响吗 | 看什么 |
| --- | --- | --- | --- |
| 排名 | `ROW_NUMBER`、`RANK`、`DENSE_RANK`、`NTILE` | 否 | 分区和 `ORDER BY` |
| 偏移 | `LAG`、`LEAD` | 否 | 分区、`ORDER BY` 和偏移量 |
| 首末值 | `FIRST_VALUE`、`LAST_VALUE`、`NTH_VALUE` | 是 | 分区、`ORDER BY`、帧 |
| 聚合窗口 | `SUM`、`COUNT`、`AVG`、`MIN`、`MAX` | 是 | 分区、`ORDER BY`、帧 |

**排名函数：** 三者只在遇到并列时不同。

- `ROW_NUMBER()`：永远给连续的 1、2、3……，并列时谁在前没有规定；一定要在窗口的 `ORDER BY` 里加唯一键决定顺序。
- `RANK()`：并列同名次，下一个名次跳号，例如 1、1、3。
- `DENSE_RANK()`：并列同名次，下一个名次不跳号，例如 1、1、2。
- `NTILE(n)`：把有序分区尽量平均切成 n 个桶，给每行标上桶号。

```sql
SELECT product_name,
       category,
       price,
       ROW_NUMBER() OVER (
           PARTITION BY category ORDER BY price DESC, product_id
       ) AS row_num,
       RANK() OVER (
           PARTITION BY category ORDER BY price DESC
       ) AS rnk,
       DENSE_RANK() OVER (
           PARTITION BY category ORDER BY price DESC
       ) AS dense_rnk
FROM products
ORDER BY category, price DESC, product_id;
```

文具类的笔记本和便签价格都是 25：`row_num` 因为加了 `product_id` 兜底，分别是 1 和 2；`rnk` 和 `dense_rnk` 都是 1、1。排名函数不需要帧，在 `OVER` 里写 `ROWS` 也不会改变名次。

**偏移函数：** `LAG(表达式, 偏移量, 默认值)` 取同一分区、按 `ORDER BY` 排好后前面第 n 行的值，`LEAD` 取后面第 n 行的值。不写偏移量时默认是 1，第一行的上一行不存在时返回 NULL（可以传第三个参数指定默认值）。它们按行位置取数，不受帧影响。

```sql
SELECT category,
       product_name,
       price,
       LAG(price) OVER (
           PARTITION BY category ORDER BY price, product_id
       ) AS prev_price,
       price - LAG(price) OVER (
           PARTITION BY category ORDER BY price, product_id
       ) AS price_diff
FROM products
ORDER BY category, price, product_id;
```

数码类第一行无线鼠标的 `prev_price` 是 NULL；机械键盘相对上一行差 270，显示器差 900。文具类两行都是 25，第二行的差是 0。

**首末值函数：** `FIRST_VALUE`、`LAST_VALUE`、`NTH_VALUE` 取帧内的第一行、最后一行、第 n 行的值，所以**受帧影响**。`LAST_VALUE` 有个经典坑：默认帧到当前行结束，默认调用时它返回的往往就是当前行，不是整个分区的最后一行。

```sql
SELECT product_name,
       category,
       price,
       FIRST_VALUE(product_name) OVER (
           PARTITION BY category ORDER BY price, product_id
       ) AS cheapest,
       LAST_VALUE(product_name) OVER (
           PARTITION BY category ORDER BY price, product_id
       ) AS with_default_frame,
       LAST_VALUE(product_name) OVER (
           PARTITION BY category ORDER BY price, product_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
       ) AS most_expensive
FROM products
ORDER BY category, price, product_id;
```

对数码类来说，`cheapest` 每行都是无线鼠标；`with_default_frame` 依次是无线鼠标、机械键盘、显示器——它就是当前行；显式把帧写到分区末尾的 `most_expensive` 每行才是显示器。

**聚合函数当窗口函数用：** `SUM`、`COUNT`、`AVG`、`MIN`、`MAX` 加上 `OVER` 后，按窗口计算但保留行数。有没有 `ORDER BY` 决定了是「全分区一个值」还是「累计」。前面已经看过组内总计和逐行累计，再看一个移动平均：

```sql
SELECT category,
       product_name,
       price,
       ROUND(AVG(price) OVER (
           PARTITION BY category
           ORDER BY price, product_id
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ), 2) AS moving_avg
FROM products
ORDER BY category, price, product_id;
```

数码类三行的移动平均分别是 129.0、`(129 + 399) / 2 = 264.0`、`(399 + 1299) / 2 = 849.0`。

### 6.5 窗口在什么时候算，能放在哪

窗口函数在逻辑执行顺序上排在 `WHERE`、`GROUP BY`、`HAVING` 之后，在最终的 `ORDER BY` 和行数限制之前；它出现在 `SELECT` 的输出列里（标准也允许写在 `ORDER BY` 里）。由此得到几个直接结论：

- **不能写进 `WHERE`、`HAVING`、`GROUP BY`。** `WHERE` 执行时窗口还没算出来；要筛选排名或累计结果，必须先把窗口函数放进 CTE 或派生表，再在外层 `WHERE` 里筛别名。
- **`WHERE` 过滤发生在开窗之前。** 被 `WHERE` 筛掉的行不会参与窗口计算。比如先在 `WHERE` 里只留 3 月的订单再按客户累计，累计只算 3 月的订单；如果累计要包含全部历史，只是最后展示 3 月，就要先开窗再在外层筛选。
- **窗口不能嵌套。** `SUM(ROW_NUMBER() OVER (...)) OVER (...)` 不合法；需要先算内层窗口，放进 CTE，再在外层开第二个窗口。
- **如果查询里有 `GROUP BY`，窗口看到的是分组后的行。** 例如 `SELECT category, COUNT(*) AS n, SUM(COUNT(*)) OVER () AS total FROM products GROUP BY category` 里，内层 `COUNT(*)` 先把每个品类压成一个数，窗口再对这些分组行求和；不要把「对明细求和」和「对分组结果求和」混在一起。

### 6.6 常见写法

**① 每组取前 N 名（并列都保留）。**

```sql
WITH ranked AS (
    SELECT p.product_id,
           p.product_name,
           p.category,
           p.price,
           RANK() OVER (
               PARTITION BY p.category
               ORDER BY p.price DESC
           ) AS price_rank
    FROM products p
)
SELECT category, product_name, price
FROM ranked
WHERE price_rank = 1
ORDER BY category, product_name;
```

结果每个品类价格最高的商品：数码是显示器，食品是手冲壶，文具的笔记本和便签都是 25 元并列第一，所以两条都保留。如果每类只要一个，把 `RANK()` 换成 `ROW_NUMBER()` 并在窗口的 `ORDER BY` 里加 `product_id` 兜底。

**② 每个客户最近的一张订单。**

```sql
WITH ranked AS (
    SELECT o.order_id,
           o.customer_id,
           o.order_date,
           ROW_NUMBER() OVER (
               PARTITION BY o.customer_id
               ORDER BY o.order_date DESC, o.order_id DESC
           ) AS rn
    FROM orders o
)
SELECT c.customer_name, r.order_id, r.order_date
FROM ranked r
JOIN customers c ON c.customer_id = r.customer_id
WHERE r.rn = 1
ORDER BY c.customer_id;
```

同一客户同一天可能有多张订单，所以排序里再加 `order_id DESC` 兜底，保证结果确定。这里从 `orders` 出发，没下过单的顾南不会出现；要包含他，需要从 `customers` 左连接排名结果。

**③ 组内累计。** 先把订单汇总成「一行一张订单」，再在订单层开窗：

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           o.order_date,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.order_date, o.shipping_fee
)
SELECT c.customer_name,
       ot.order_id,
       ot.order_date,
       ot.order_amount,
       SUM(ot.order_amount) OVER (
           PARTITION BY ot.customer_id
           ORDER BY ot.order_date, ot.order_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS running_total
FROM order_totals ot
JOIN customers c ON c.customer_id = ot.customer_id
ORDER BY ot.customer_id, ot.order_date, ot.order_id;
```

林夏的两张订单 1001、1002 金额分别是 667、264，累计列先显示 667，再显示 931。这里必须显式写 `ROWS` 并加 `order_id` 作为第二排序键；如果只写 `ORDER BY ot.order_date`，默认的 `RANGE` 会把同一天的所有订单算进同一次累计。

**④ 与上一行的差。** 在上面 `order_totals` 的基础上，用 `LAG` 取同一客户上一笔订单金额：

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           o.order_date,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.order_date, o.shipping_fee
)
SELECT customer_id,
       order_id,
       order_date,
       order_amount,
       LAG(order_amount) OVER (
           PARTITION BY customer_id
           ORDER BY order_date, order_id
       ) AS previous_amount,
       order_amount - LAG(order_amount) OVER (
           PARTITION BY customer_id
           ORDER BY order_date, order_id
       ) AS amount_diff
FROM order_totals
ORDER BY customer_id, order_date, order_id;
```

每位客户的第一笔订单 `previous_amount` 是 NULL；林夏第二笔 264 相对上一笔 667 的差是 `-403`。

**⑤ 窗口一定要在行数正确的层上算。** 如果先连接订单明细再开窗口，订单金额会在多条明细上重复累加，结果会翻倍。正确顺序是：先在订单层算订单金额和客户累计，再回连明细展示，具体见 8.4 的综合题。

## 七、写操作、约束、索引、视图与事务

前面都在读数据；维护数据时同样要先限定范围，再执行修改。

### 7.1 INSERT / UPDATE / DELETE

```sql
-- 插入：明确列出列名，多行一次插入
INSERT INTO customers (customer_id, customer_name, city) VALUES
(7, '沈舟', '杭州');

INSERT INTO products (product_id, product_name, category, price, description) VALUES
('P08', '支架', '数码', 89.00, '铝合金'),
('P09', '封皮', '文具', 15.00, NULL);

-- 更新：带 WHERE，先查后改
UPDATE products
SET price = 99.00
WHERE product_id = 'P08';

-- 删除：带 WHERE
DELETE FROM products
WHERE product_id IN ('P08', 'P09');
```

要点：

- `INSERT` 写明列名，不依赖建表时的列顺序；省略的列会取默认值或 `NULL`（如果允许）。
- `UPDATE`、`DELETE` 没有 `WHERE` 会影响整张表。执行前先用相同条件写一条 `SELECT` 确认影响范围；涉及金额、库存等操作放进事务。
- 要清空整表时，`DELETE FROM 表` 是标准写法；`TRUNCATE` 速度更快，但 SQLite 不支持，事务语义各库也不同，见方言表。

### 7.2 约束：让数据库帮你守住数据

| 约束 | 作用 | 例子 |
| --- | --- | --- |
| `PRIMARY KEY` | 唯一标识一行，不能为空 | `orders.order_id` |
| `NOT NULL` | 该列必须有值 | `quantity INTEGER NOT NULL` |
| `UNIQUE` | 列或列组合不能重复 | `UNIQUE (customer_name)` |
| `DEFAULT` | 不填时使用默认值 | `shipping_fee ... DEFAULT 0` |
| `CHECK` | 写入前检查条件 | `CHECK (quantity > 0)` |
| `FOREIGN KEY` | 值必须存在于被引用的表和列中 | `customer_id REFERENCES customers (customer_id)` |

约束不是额外配置，而是数据模型的一部分。`order_items` 用 `(order_id, product_id)` 做主键，从结构上就防止同一订单同一商品出现两行；`unit_price` 单独保存，则允许商品调价后历史订单仍保留成交价。

### 7.3 视图与索引

```sql
-- 加列 / 删列（基础写法跨库较一致）
ALTER TABLE products ADD COLUMN stock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products DROP COLUMN stock;

-- 创建视图：给常用查询起个名字
CREATE VIEW order_totals_view AS
SELECT o.order_id,
       o.customer_id,
       SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY o.order_id, o.customer_id, o.shipping_fee;

SELECT * FROM order_totals_view WHERE order_amount >= 1000;

DROP VIEW order_totals_view;

-- 创建索引：加速按列查找、连接和排序
CREATE INDEX idx_orders_customer_id ON orders (customer_id);
```

- **视图**是保存下来的查询，本身通常不存数据；每次查视图都会执行定义里的查询。适合固定常用口径，比如统一规定「订单金额 = 明细合计 + 运费」。物化视图会存结果，但不是所有数据库都支持。
- **索引**像书的目录，能加速按索引列的查找、连接和排序，但会占空间并拖慢插入、更新和删除。先写对查询、看执行计划，再决定加什么索引，不要对所有列都建。

给已有表添加外键、唯一约束、修改列类型各家语法差异很大（SQLite 的 `ALTER TABLE` 支持范围尤其有限），建表时尽量把约束写全；后续变更查具体数据库文档。

### 7.4 事务与隔离级别

事务把一组修改绑成一个整体：要么全部提交，要么全部回滚。可移植的基本模板是：

```sql
BEGIN;

-- 一组要么全成功、要么全不做的修改
UPDATE products SET price = price + 10 WHERE category = '文具';

-- 确认无误后保存
COMMIT;

-- 如果中途出错或发现不对，改为执行：
-- ROLLBACK;
```

事务的四个特性通常合称 ACID（Atomicity、Consistency、Isolation、Durability）：

- **原子性（Atomicity）**：事务里的操作要么全做，要么全不做。
- **一致性（Consistency）**：提交前后满足数据库的约束和业务规则。
- **隔离性（Isolation）**：多个事务并发执行时，彼此看到的数据受隔离级别控制。
- **持久性（Durability）**：一旦提交，即使之后断电或崩溃，结果也保留。

并发事务可能出现的三种现象，用两个事务的时间线来看：

| 现象 | 时间线 | 读到的问题 |
| --- | --- | --- |
| 脏读 | T1 把某商品价格改成 99 但未提交；T2 读到 99；T1 回滚 | T2 读到了从未真正生效的值 |
| 不可重复读 | T2 第一次读某行价格是 88；T1 把这行改成 99 并提交；T2 再读同一行是 99 | 同一事务内两次读同一行，结果不同 |
| 幻读 | T2 第一次查文具类有 2 个商品；T1 插入一个文具商品并提交；T2 再查变成 3 个 | 同一事务内两次按同一条件查，行集合变了 |

标准隔离级别从低到高：

| 隔离级别 | 脏读 | 不可重复读 | 幻读 |
| --- | --- | --- | --- |
| `READ UNCOMMITTED` | 可能 | 可能 | 可能 |
| `READ COMMITTED` | 避免 | 可能 | 可能 |
| `REPEATABLE READ` | 避免 | 避免 | 可能（取决于实现） |
| `SERIALIZABLE` | 避免 | 避免 | 避免 |

不同数据库的默认级别和并发实现不同：MySQL InnoDB 默认通常是 `REPEATABLE READ`，PostgreSQL 默认是 `READ COMMITTED`，SQLite 用的是自身的锁与快照机制。设置隔离级别的命令也不统一，所以只记「级别解决什么问题」，具体语法查所用数据库文档；多版本并发控制（MVCC，Multi-Version Concurrency Control）的实现细节见 [PostgreSQL 基础](./PostgreSQL基础.md)。

## 八、综合练习：订单库

下面五题不按章节切碎，直接给完整答案。建议先只看题目，自己写一遍，再对照 SQL 和「用到了什么」。

### 8.1 每个城市消费最高的客户（并列都保留）

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.shipping_fee
),
customer_totals AS (
    SELECT customer_id, SUM(order_amount) AS total_spent
    FROM order_totals
    GROUP BY customer_id
),
ranked AS (
    SELECT c.city,
           c.customer_name,
           ct.total_spent,
           RANK() OVER (
               PARTITION BY c.city
               ORDER BY ct.total_spent DESC
           ) AS city_rank
    FROM customer_totals ct
    JOIN customers c ON c.customer_id = ct.customer_id
    WHERE c.city IS NOT NULL
)
SELECT city, customer_name, total_spent
FROM ranked
WHERE city_rank = 1
ORDER BY city, customer_name;
```

结果：北京是陈默和白露并列（都是 209），成都是周远（2097），上海是苏青（315）。

**用到了：** 先按订单聚合防止运费重复计算，再按客户汇总，然后窗口函数按城市排名，最后在外层筛选窗口结果。`WHERE c.city IS NOT NULL` 是为了不把顾南的空城市当成一个分组；从 `orders` 出发自然排除了没下过单的客户。只想要每个城市一个人时，把 `RANK()` 换成 `ROW_NUMBER()` 并在窗口里加 `customer_id` 兜底。

### 8.2 买过 P01 但没买过 P03 的客户

```sql
SELECT c.customer_id, c.customer_name
FROM customers c
WHERE EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.customer_id = c.customer_id
      AND oi.product_id = 'P01'
)
AND NOT EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.customer_id = c.customer_id
      AND oi.product_id = 'P03'
)
ORDER BY c.customer_id;
```

结果是林夏（周远买过 P01，但也买过 P03，被第二个条件排除）。

**用到了：** 两个相关子查询分别判断「存在」和「不存在」。也可以用一个连接加条件聚合：

```sql
SELECT c.customer_id, c.customer_name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY c.customer_id, c.customer_name
HAVING SUM(CASE WHEN oi.product_id = 'P01' THEN 1 ELSE 0 END) > 0
   AND SUM(CASE WHEN oi.product_id = 'P03' THEN 1 ELSE 0 END) = 0
ORDER BY c.customer_id;
```

两种写法都正确。`EXISTS` 更直接地表达「有没有」，也不必担心连接后的重复行；条件聚合一次扫描就能同时算多个商品，但要先理解 `HAVING` 和 `CASE`。

### 8.3 从来没有被买过的商品

```sql
SELECT p.product_id, p.product_name
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
WHERE oi.product_id IS NULL
ORDER BY p.product_id;
```

结果是笔记本（P06）和便签（P07）。

**用到了：** 左连接保留所有商品，没有匹配的明细行时右表列为空，再用 `WHERE ... IS NULL` 挑出来。更直接的写法是：

```sql
SELECT p.product_id, p.product_name
FROM products p
WHERE NOT EXISTS (
    SELECT 1
    FROM order_items oi
    WHERE oi.product_id = p.product_id
)
ORDER BY p.product_id;
```

### 8.4 保留每条明细，同时给出订单金额和客户累计消费

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           o.order_date,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.order_date, o.shipping_fee
),
enriched AS (
    SELECT ot.order_id,
           ot.customer_id,
           ot.order_date,
           ot.order_amount,
           SUM(ot.order_amount) OVER (
               PARTITION BY ot.customer_id
               ORDER BY ot.order_date, ot.order_id
               ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
           ) AS customer_running_total
    FROM order_totals ot
)
SELECT e.order_id,
       c.customer_name,
       oi.product_id,
       oi.quantity * oi.unit_price AS line_amount,
       e.order_amount,
       e.customer_running_total
FROM enriched e
JOIN customers c ON c.customer_id = e.customer_id
JOIN order_items oi ON oi.order_id = e.order_id
ORDER BY e.customer_id, e.order_date, e.order_id, oi.product_id;
```

林夏的两张订单 1001、1002 分别显示订单金额 667、264，客户累计消费 667、931；同一订单的每条明细展示相同的订单金额和累计值。

**用到了：** CTE 先算订单级金额，再在「一张订单一行」的结果上算累计，最后才回连明细。顺序反过来——先连明细再开窗口——每笔订单会被多条明细重复累加，这是窗口函数最常见的坑。窗口必须在行数已经正确的层面上算。

### 8.5 订单数不少于 2、累计消费不少于 900 的客户

```sql
WITH order_totals AS (
    SELECT o.order_id,
           o.customer_id,
           SUM(oi.quantity * oi.unit_price) + o.shipping_fee AS order_amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    GROUP BY o.order_id, o.customer_id, o.shipping_fee
)
SELECT c.customer_id,
       c.customer_name,
       COUNT(ot.order_id) AS order_count,
       SUM(ot.order_amount) AS total_spent
FROM customers c
JOIN order_totals ot ON ot.customer_id = c.customer_id
GROUP BY c.customer_id, c.customer_name
HAVING COUNT(ot.order_id) >= 2
   AND SUM(ot.order_amount) >= 900
ORDER BY total_spent DESC;
```

结果是林夏：2 张订单，累计 931。周远虽然消费 2097，但只有 1 张订单，被 `HAVING` 的第一条挡掉。

**用到了：** CTE 保证每个订单只出现一次，`JOIN` 后直接按客户 `GROUP BY`，两个汇总条件都放在 `HAVING`；不要把 `HAVING` 写成别名引用，重复聚合表达式更通用。

## 九、易错写法门诊

下面这些写法有的会直接报错，有的能运行但结果悄悄错了。后者更危险。

| 写法 | 为什么错 | 改法 |
| --- | --- | --- |
| `SELECT order_id, SUM(quantity) FROM order_items;` | 有聚合又有非聚合列，却没写 `GROUP BY` | 加上 `GROUP BY order_id`，或去掉聚合 |
| `WHERE SUM(quantity) >= 3` | `WHERE` 在分组前执行，不能使用聚合函数 | 移到 `GROUP BY` 后的 `HAVING` |
| `WHERE line_amount > 100`（`line_amount` 是 `SELECT` 别名） | `WHERE` 执行时别名还不存在 | 重复写表达式，或把计算放进子查询/CTE |
| `LEFT JOIN orders ... WHERE o.order_date >= '2020-03-01'` | 右表没匹配时日期为 `NULL`，被 `WHERE` 过滤掉，左连接退化成内连接 | 想保留左表全部行，把右表条件放进 `ON` |
| 左连接后用 `COUNT(*)` 统计右表订单数 | 没匹配的客户也有一行，`COUNT(*)` 会把这一行算成 1 | 用 `COUNT(o.order_id)` 等右表非空列 |
| `WHERE city = NULL` | `NULL` 不能用等号比较，结果是 UNKNOWN | 用 `IS NULL` / `IS NOT NULL` |
| `WHERE city NOT IN (子查询可能返回 NULL)` | 子查询里的 `NULL` 会让比较变成 UNKNOWN，结果可能一行都没有 | 改用 `NOT EXISTS`，或确保子查询列非空 |
| 多对一、一对多连接后直接 `SUM(订单级字段)` | 一对多连接把订单级值复制多份，求和被放大 | 先在子查询/CTE 中按订单聚合，再连接汇总 |
| 用 `DISTINCT` 掩盖连接后的重复行 | 重复只是被藏起来，后面的 `SUM`、`COUNT` 仍然按放大后的行算 | 先判断行粒度；必要时用 `EXISTS` 或先聚合 |
| `JOIN b` 不写 `ON`，想「自动按同名列连接」 | 结果是笛卡尔积，行数爆炸；有同名键也未必该这样连 | 明确写 `ON a.id = b.a_id`，同名列且语义确实相同才用 `USING (id)` |
| `WHERE RANK() OVER (...) = 1` | 窗口函数在 `WHERE` 之后才计算，不能写在 `WHERE` 里 | 用 CTE 或派生表包一层，再在外层筛选排名 |
| `SUM(x) OVER (ORDER BY date)` 以为在逐行累加 | 不写 frame 时默认是 `RANGE UNBOUNDED PRECEDING AND CURRENT ROW`，同一天或并列值的行会一起算进累计 | 要逐行滚动就写 `ROWS BETWEEN ...`，并加唯一键兜底 |
| `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY 非唯一列)` | 并列行的先后顺序不确定，结果可能每次不同 | 在 `ORDER BY` 里加主键或唯一键兜底 |
| `LAST_VALUE(x) OVER (PARTITION BY ... ORDER BY ...)` 想取分区最后一个值 | 默认帧到当前行结束，返回的是当前行附近的值 | 显式写 `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` |
| 先连接明细再开窗口算订单金额的累计 | 每条订单被多条明细行重复计算，金额翻倍 | 先在订单粒度算金额，再开窗，最后回连明细 |
| 以为 `GROUP BY` 后的窗口直接看明细行 | 窗口在分组之后执行，看到的是分组后的行 | 明确窗口作用在哪一层；需要明细层就用 CTE 先算聚合再连接 |
| 用双引号写字符串：`WHERE name = "林夏"` | 标准 SQL 中双引号是标识符，单引号才是字符串（MySQL 默认容忍双引号字符串，不可移植） | 字符串一律用单引号 `'林夏'`；需要引用标识符时优先避免，或用双引号 |
| `SELECT *` 参与多表连接 | 同名 `order_id`、`customer_id` 都出现，结果难读且表结构变化会破坏调用方 | 明确列出需要的列并加表别名 |
| 把 `ORDER BY` 写在 `WHERE` 前面，或没排序就假设结果顺序 | 子句顺序是固定的；不加 `ORDER BY` 时返回顺序没有保证 | `WHERE` 之前不写 `ORDER BY`；需要顺序就明确排序并加唯一兜底键 |

## 十、方言差异与可移植函数

正文的写法以可移植核心为准。窗口函数的核心语法（`PARTITION BY`、`ORDER BY`、`ROWS` / `RANGE` 帧）在 PostgreSQL、MySQL 8 和 SQLite 3.25 以上都支持；更老的 MySQL 5.7 和旧 SQLite 没有窗口函数。下面这些能力各家语法不统一，**不要默认 MySQL 写法在所有库里成立**；遇到时查这张表。

| 需求 | 可移植思路 | 常见方言差异 |
| --- | --- | --- |
| 取前 N 条 / 分页 | 全局取前 N 可用 `ROW_NUMBER()` 包一层再筛；每组前 N 见第 6.6 节 | PostgreSQL / SQLite：`LIMIT n OFFSET m`；MySQL：`LIMIT m, n` 或 `LIMIT n OFFSET m`；SQL Server / Oracle：`OFFSET … FETCH NEXT … ROWS ONLY`，SQL Server 还有 `TOP` |
| 直接筛选窗口函数结果 | 用 CTE 或子查询包一层再 `WHERE` | BigQuery、Snowflake、DuckDB 等有 `QUALIFY`；PostgreSQL、MySQL、SQLite 没有，不能依赖 |
| 按年月筛选或分组 | 筛选优先写范围：`order_date >= '2020-01-01' AND order_date < '2020-02-01'` | PostgreSQL / MySQL 8：`EXTRACT(YEAR FROM order_date)`；SQLite：`strftime('%Y', order_date)`；按月截断函数更是各不相同 |
| 拼接字符串 | 尽量在应用层拼接，或接受方言写法 | PostgreSQL / SQLite 用双竖线运算符拼接；MySQL 默认把双竖线当逻辑或，应使用 `CONCAT('a', 'b')` |
| 标识符引用（列名/表名） | 用普通小写字母加下划线命名，不用引号 | 标准用双引号 `"order"`；MySQL 默认用反引号 `` `order` ``，除非开启 `ANSI_QUOTES` |
| 自增主键 | 用显式传入的编号或应用生成；或在各库中选对应写法 | 标准：`GENERATED BY DEFAULT AS IDENTITY`；PostgreSQL 另有 `SERIAL`；MySQL：`AUTO_INCREMENT`；SQLite：`INTEGER PRIMARY KEY AUTOINCREMENT` |
| UPSERT（不存在就插入，存在就更新） | 先查后写并放入事务，或使用方言语法 | PostgreSQL / SQLite：`INSERT ... ON CONFLICT (...) DO UPDATE ...`；MySQL：`INSERT ... ON DUPLICATE KEY UPDATE ...` |
| `RIGHT JOIN` / `FULL OUTER JOIN` | 正文只用 `INNER JOIN` 和 `LEFT JOIN`，右连接可交换两表改写成左连接 | MySQL 不支持 `FULL OUTER JOIN`；SQLite 旧版本也不支持右连接和全连接；需要全连接时用左右连接加 `UNION` 模拟 |
| `NULL` 排在前面还是后面 | 用 `CASE WHEN col IS NULL THEN 1 ELSE 0 END` 作为排序键控制 | PostgreSQL 升序默认 `NULLS LAST`，MySQL / SQLite 默认 `NULLS FIRST`；`NULLS FIRST/LAST` 写法 MySQL 不支持 |
| 清空整表 | `DELETE FROM 表` 最通用 | PostgreSQL / MySQL 有 `TRUNCATE TABLE 表`；SQLite 没有 `TRUNCATE`；`TRUNCATE` 是否可回滚、是否重置自增各库不同 |
| 修改已有表的约束或列类型 | 建表时写全约束；改表按目标数据库文档来 | 标准有 `ALTER TABLE ... ADD CONSTRAINT`、`ALTER COLUMN`；MySQL 常用 `MODIFY COLUMN` 改类型；SQLite 的 `ALTER TABLE` 只支持有限操作，改约束通常要重建表 |
| 删索引 / 替换视图 | 记得视图定义本身可删重建 | PostgreSQL / SQLite：`DROP INDEX 索引名`；MySQL：`DROP INDEX 索引名 ON 表名`；`CREATE OR REPLACE VIEW` 并非所有库都支持，SQLite 需要先 `DROP VIEW` 再创建 |
| 存储过程、触发器、事件 | 不属通用查询核心，按目标数据库单独学习 | MySQL 用 `DELIMITER` 定义过程；PostgreSQL 用 `LANGUAGE plpgsql` 等；SQLite 不支持存储过程，触发器的语法和可用功能也较少 |
| 查看当前数据库、表、执行计划 | 这些是工具/运维命令，不是 SQL 查询核心 | MySQL：`SHOW TABLES`、`DESCRIBE 表`、`EXPLAIN`；PostgreSQL：`\dt`、`\d 表`、`EXPLAIN ANALYZE`；SQLite：`.tables`、`.schema`、`EXPLAIN QUERY PLAN` |

### 常用可移植函数速记

| 类别 | 可用写法 | 说明 |
| --- | --- | --- |
| 聚合 | `COUNT`、`SUM`、`AVG`、`MIN`、`MAX` | 配合 `GROUP BY` 或 `OVER`；都忽略 NULL（`COUNT(*)` 除外） |
| 窗口 | `ROW_NUMBER`、`RANK`、`DENSE_RANK`、`LAG`、`LEAD`、`FIRST_VALUE`、`LAST_VALUE` | 必须带 `OVER (...)`；排名和偏移不看帧，首末值和聚合看帧 |
| 条件 | `CASE WHEN ... THEN ... ELSE ... END`、`COALESCE(a, b)` | `COALESCE` 返回第一个非空值；`NULLIF(a, b)` 相等时返回 `NULL` |
| 字符串 | `UPPER`、`LOWER`、`TRIM`、`SUBSTR(s, 起始位置, 长度)` | 位置通常从 1 开始；拼接、按字符计长度有方言差异 |
| 数值 | `ROUND`、`ABS` | `ROUND` 遇到正好一半时各库规则可能不同，金额计算尽量用定点 `NUMERIC` / `DECIMAL` |
| 日期筛选 | 用 `>=`、`<` 比较日期范围 | 取年月、加减日期、格式化日期都不是跨库一致的，先查上表 |

## 附录：订单库建表与初始数据

下面的脚本只使用可移植写法，可以在 SQLite、PostgreSQL 或 MySQL 8 里建出同一套数据。这里没有 `AUTO_INCREMENT`、`ENGINE=InnoDB`、字符集等方言配置；它们不是查询逻辑的一部分，需要时查方言表。

```sql
CREATE TABLE customers (
    customer_id   INTEGER PRIMARY KEY,
    customer_name VARCHAR(50) NOT NULL,
    city          VARCHAR(50)
);

CREATE TABLE products (
    product_id   VARCHAR(10) PRIMARY KEY,
    product_name VARCHAR(80) NOT NULL,
    category     VARCHAR(30) NOT NULL,
    price        NUMERIC(10, 2) NOT NULL,
    description  VARCHAR(200)
);

CREATE TABLE orders (
    order_id     INTEGER PRIMARY KEY,
    customer_id  INTEGER NOT NULL,
    order_date   DATE NOT NULL,
    shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
    FOREIGN KEY (customer_id) REFERENCES customers (customer_id)
);

CREATE TABLE order_items (
    order_id   INTEGER NOT NULL,
    product_id VARCHAR(10) NOT NULL,
    quantity   INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL,
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (order_id) REFERENCES orders (order_id),
    FOREIGN KEY (product_id) REFERENCES products (product_id)
);

CREATE TABLE employees (
    employee_id   INTEGER PRIMARY KEY,
    employee_name VARCHAR(50) NOT NULL,
    manager_id    INTEGER,
    FOREIGN KEY (manager_id) REFERENCES employees (employee_id)
);
```

```sql
INSERT INTO customers (customer_id, customer_name, city) VALUES
(1, '林夏', '成都'),
(2, '周远', '成都'),
(3, '陈默', '北京'),
(4, '苏青', '上海'),
(5, '顾南', NULL),
(6, '白露', '北京');

INSERT INTO products (product_id, product_name, category, price, description) VALUES
('P01', '机械键盘', '数码', 399.00, '青轴'),
('P02', '无线鼠标', '数码', 129.00, NULL),
('P03', '显示器', '数码', 1299.00, '27 英寸'),
('P04', '咖啡豆', '食品', 88.00, '中深烘'),
('P05', '手冲壶', '食品', 199.00, '细口'),
('P06', '笔记本', '文具', 25.00, 'A5'),
('P07', '便签', '文具', 25.00, '黄色');

INSERT INTO orders (order_id, customer_id, order_date, shipping_fee) VALUES
(1001, 1, '2020-01-05', 10.00),
(1002, 1, '2020-01-20', 0.00),
(1003, 2, '2020-02-03', 0.00),
(1004, 3, '2020-03-15', 10.00),
(1005, 4, '2020-03-28', 10.00),
(1006, 6, '2020-03-18', 10.00);

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
(1001, 'P01', 1, 399.00),
(1001, 'P02', 2, 129.00),
(1002, 'P04', 3, 88.00),
(1003, 'P01', 2, 399.00),
(1003, 'P03', 1, 1299.00),
(1004, 'P05', 1, 199.00),
(1005, 'P02', 1, 129.00),
(1005, 'P04', 2, 88.00),
(1006, 'P05', 1, 199.00);

INSERT INTO employees (employee_id, employee_name, manager_id) VALUES
(1, '安然', NULL),
(2, '程远', 1),
(3, '江河', 1),
(4, '许知', 2),
(5, '唐棠', 3);
```
