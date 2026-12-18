---
title: SQL 速记
description: 以一套订单库为主线学习可移植 SQL：先想查询形状，再写单表、连接、CTE 与窗口函数；附综合例题、易错清单和方言差异表。
---
这篇不是按语法点排列的字典，而是一条写查询的练习路线：同一套订单库从单表查起，逐步加到连接、分组、公共表表达式（CTE，`WITH ... AS`）和窗口函数。每道例题按「题目 → 先想 → SQL → 为什么 / 变式」展开，综合例题直接给完整答案。

正文只用可移植的核心 SQL，也就是 PostgreSQL、MySQL 8 和 SQLite 都支持的共同部分。分页、取年月、字符串拼接、自增主键、存储过程和触发器这些各家写法不同的内容，统一放在文末的「方言差异表」，不把某一种数据库的扩展语法当成通用 SQL 背。

## 一、写查询前，只问五个问题

拿到题目先别想关键字，先按顺序回答：

1. **结果的一行代表什么？** 是一条明细、一个分组，还是「明细 + 组内排名」？这决定要不要 `GROUP BY`，以及能不能用窗口函数。
2. **数据在哪几张表？靠什么关联？** 先把 `FROM` 和 `JOIN ... ON` 写出来。
3. **哪些行不要？** 行级过滤写进 `WHERE`。
4. **要按什么汇总吗？** 「每个……分别……」通常就是 `GROUP BY`；汇总后的筛选写进 `HAVING`。
5. **怎么排序，要不要截断？** 排序用 `ORDER BY`；取前 N 条属于分页问题，先看方言表。

### 书写顺序不等于执行顺序

| 逻辑阶段 | 做什么 | 对写 SQL 的影响 |
| --- | --- | --- |
| `FROM` / `JOIN` | 取出表并配对，生成候选行 | 连接条件写 `ON`；漏写 `ON` 会得到大量两两组合 |
| `WHERE` | 过滤候选行 | 不能用聚合函数；看不到 `SELECT` 里的别名 |
| `GROUP BY` | 把行压成组，每组只剩一行 | `SELECT` 里的非聚合列必须出现在 `GROUP BY` 中 |
| `HAVING` | 过滤分组 | 可以使用聚合函数；不要依赖 `SELECT` 别名，重复写聚合更稳 |
| `SELECT` | 计算输出列、执行窗口函数 | 别名从这里开始存在 |
| `DISTINCT` | 对 `SELECT` 的整行结果去重 | 不是只对第一列去重 |
| `ORDER BY` | 排序 | 可以使用 `SELECT` 别名 |
| 行数限制 | 取前 N 条或分页 | 各家语法不同；通用做法是用窗口函数包一层再筛选，见文末方言表 |

一句话记住三个最容易混的位置：**行过滤在 `WHERE`，组过滤在 `HAVING`，输出列别名在 `WHERE` 里还不存在。**

### 中文需求先翻译成写法

| 题目里的信号 | 先想到 | 关键提醒 |
| --- | --- | --- |
| 只要满足……的行 | `WHERE` | 先过滤再分组，通常更省事 |
| 每个……分别有多少、最高、合计 | `GROUP BY` + 聚合函数 | `SELECT` 里的非聚合列要进 `GROUP BY` |
| 合计不少于……的每个…… | `HAVING` | `WHERE` 里不能写 `SUM`、`COUNT` 等聚合 |
| 列出所有……，包括没有……的 | `LEFT JOIN` | 统计右表时用 `COUNT(右表列)`，不是 `COUNT(*)` |
| 有没有 / 从没出现过 | `EXISTS` / `NOT EXISTS` | 比 `JOIN` 再去重更不容易被重复行坑到 |
| 保留每条明细，同时要组内排名或累计 | 窗口函数 `... OVER (...)` | 窗口函数不压行，和 `GROUP BY` 是两条路 |
| 先算每单小计，再按客户汇总 | CTE 或 `FROM` 子查询 | 防止订单级字段被明细连接重复计算 |
| 第 N 页 / 每组前 N 名 | 方言分页，或窗口函数 | 每组前 N 名用窗口函数最通用 |

## 二、一套贯穿全文的订单库

五张表，关系很简单：

- `customers` 与 `orders` 是一对多：一个客户可以下多张订单，`orders.customer_id` 指向客户。
- `orders` 与 `order_items` 是一对多：一张订单有多条商品明细。`order_items` 的主键是 `(order_id, product_id)`，同一张订单里同一商品只占一行。
- `products` 与 `order_items` 是一对多：一个商品可以出现在多张订单里。
- `employees.manager_id` 指向同一张表的 `employee_id`，用来演示自连接。

`order_items.unit_price` 保存的是**下单时的成交价**，不是当前商品价；`orders.shipping_fee` 是**订单级**字段，一张订单只有一个运费。后面会看到一个常见错误：把订单级运费和明细连接后逐行相加，导致多行订单的运费被重复计算。

| 表 | 一行代表 | 主要列 |
| --- | --- | --- |
| `customers` | 一个客户 | `customer_id`、`customer_name`、`city` |
| `products` | 一个商品 | `product_id`、`product_name`、`category`、`price`、`description` |
| `orders` | 一张订单 | `order_id`、`customer_id`、`order_date`、`shipping_fee` |
| `order_items` | 一张订单里的一种商品 | `order_id`、`product_id`、`quantity`、`unit_price` |
| `employees` | 一名员工 | `employee_id`、`employee_name`、`manager_id` |

### 初始数据

`customers`：

| customer_id | customer_name | city |
| --- | --- | --- |
| 1 | 林夏 | 成都 |
| 2 | 周远 | 成都 |
| 3 | 陈默 | 北京 |
| 4 | 苏青 | 上海 |
| 5 | 顾南 | NULL |
| 6 | 白露 | 北京 |

`products`：

| product_id | product_name | category | price | description |
| --- | --- | --- | --- | --- |
| P01 | 机械键盘 | 数码 | 399.00 | 青轴 |
| P02 | 无线鼠标 | 数码 | 129.00 | NULL |
| P03 | 显示器 | 数码 | 1299.00 | 27 英寸 |
| P04 | 咖啡豆 | 食品 | 88.00 | 中深烘 |
| P05 | 手冲壶 | 食品 | 199.00 | 细口 |
| P06 | 笔记本 | 文具 | 25.00 | A5 |
| P07 | 便签 | 文具 | 25.00 | 黄色 |

`orders`：

| order_id | customer_id | order_date | shipping_fee |
| --- | --- | --- | --- |
| 1001 | 1 | 2020-01-05 | 10.00 |
| 1002 | 1 | 2020-01-20 | 0.00 |
| 1003 | 2 | 2020-02-03 | 0.00 |
| 1004 | 3 | 2020-03-15 | 10.00 |
| 1005 | 4 | 2020-03-28 | 10.00 |
| 1006 | 6 | 2020-03-18 | 10.00 |

`order_items`：

| order_id | product_id | quantity | unit_price |
| --- | --- | --- | --- |
| 1001 | P01 | 1 | 399.00 |
| 1001 | P02 | 2 | 129.00 |
| 1002 | P04 | 3 | 88.00 |
| 1003 | P01 | 2 | 399.00 |
| 1003 | P03 | 1 | 1299.00 |
| 1004 | P05 | 1 | 199.00 |
| 1005 | P02 | 1 | 129.00 |
| 1005 | P04 | 2 | 88.00 |
| 1006 | P05 | 1 | 199.00 |

`employees`：

| employee_id | employee_name | manager_id |
| --- | --- | --- |
| 1 | 安然 | NULL |
| 2 | 程远 | 1 |
| 3 | 江河 | 1 |
| 4 | 许知 | 2 |
| 5 | 唐棠 | 3 |

### 建表与写入数据

下面的脚本只使用可移植写法，可以在 SQLite、PostgreSQL 或 MySQL 8 里建出同一套数据。注意这里没有 `AUTO_INCREMENT`、`ENGINE=InnoDB`、字符集等方言配置；它们不是查询逻辑的一部分，需要时查方言表。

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

## 三、单表查询：把中文需求翻译成子句

### 3.1 先确定列，再过滤和排序

**题目：** 查数码类商品的名称和价格，价格从高到低；价格相同按名称升序。

先想三步：结果只要名称和价格，用 `SELECT`；只要数码类，用 `WHERE category = '数码'`；先按价格降序、再按名称升序，用 `ORDER BY`。

```sql
SELECT product_name, price
FROM products
WHERE category = '数码'
ORDER BY price DESC, product_name ASC;
```

排序键从左到右生效：前一个键相同，才会比较后一个键。`ASC` 是默认方向，可省略；`DESC` 不能省。`ORDER BY` 在 `SELECT` 之后执行，所以可以用输出列的别名。

**题目：** 计算每条订单明细的金额，按金额从高到低列出订单号、商品号和金额。

```sql
SELECT order_id, product_id, quantity * unit_price AS line_amount
FROM order_items
ORDER BY line_amount DESC;
```

这里用到了计算列和别名。别名只在 `SELECT` 之后可见：放在 `ORDER BY` 里可以，直接搬到 `WHERE line_amount > 100` 会报错；这时要么重复写表达式，要么把查询包一层子查询。

### 3.2 区间、集合、模糊匹配与空值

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

-- ④ 商品名以“无”开头；描述没有填写
SELECT product_name
FROM products
WHERE product_name LIKE '无%';

SELECT product_name
FROM products
WHERE description IS NULL;
```

要点：

- **半开区间 `[开始, 结束)`** 是筛日期的通用办法。`>= '2020-01-01' AND < '2020-02-01'` 不用管不同数据库的年月函数怎么写，也不会漏掉 1 月 31 日 23:59:59；代价只是要自己算出下一个月的第一天。
- **`BETWEEN a AND b` 等价于 `>= a AND <= b`**，两端都包含；不要把它和半开区间混用。
- **`LIKE`**：`%` 匹配任意多个字符（包括零个），`_` 匹配正好一个字符。大小写是否敏感取决于数据库排序规则，不要依赖默认行为。
- **`NULL` 表示未知**：`description = NULL` 不会匹配任何行，只能用 `IS NULL` / `IS NOT NULL`。`COUNT(description)` 也不会统计空值，后面聚合时还会遇到它。

### 3.3 聚合：出现「每个……分别」就分组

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

`GROUP BY category` 把相同品类压成一行；`SELECT` 里的 `category` 是分组键，其余列都必须包在聚合函数里。`COUNT(*)` 统计组内行数，`COUNT(列)` 只统计该列非空的行，`COUNT(DISTINCT 列)` 统计去重后的非空值。

**题目：** 找出总件数不少于 3 的订单，列出订单号和总件数。

```sql
SELECT order_id, SUM(quantity) AS total_quantity
FROM order_items
GROUP BY order_id
HAVING SUM(quantity) >= 3
ORDER BY order_id;
```

这里最容易犯的错是把 `HAVING SUM(quantity) >= 3` 写成 `WHERE SUM(quantity) >= 3`。记住：

- `WHERE` 在分组**之前**过滤单行，所以「只看数量至少为 2 的明细行」写 `WHERE quantity >= 2`；
- `HAVING` 在分组**之后**过滤组，所以「订单总件数至少为 3」写 `HAVING SUM(quantity) >= 3`。

`HAVING` 里不同数据库对 `SELECT` 别名的支持不一致，较稳的写法是重复聚合表达式，而不是写 `HAVING total_quantity >= 3`。

**题目：** 客户表一共几行？其中填了城市的有几行？

```sql
SELECT COUNT(*) AS all_customers,
       COUNT(city) AS with_city
FROM customers;
```

结果是 `6` 和 `5`：顾南的 `city` 是 `NULL`，不会被 `COUNT(city)` 计入。

### 3.4 计算列、CASE 与 DISTINCT

**题目：** 按价格给商品分档：1000 及以上为「高」，100 及以上为「中」，其余为「低」。

```sql
SELECT product_name, price,
       CASE
           WHEN price >= 1000 THEN '高'
           WHEN price >= 100 THEN '中'
           ELSE '低'
       END AS price_band
FROM products
ORDER BY price DESC;
```

`CASE` 按从上到下的顺序判断，命中第一个成立的条件就返回对应结果；都不成立才走 `ELSE`，没有 `ELSE` 时返回 `NULL`。它不仅能用于展示，也能配合 `SUM` 做条件统计，例如 `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`。

**题目：** 列出下过订单的客户编号，重复的只保留一次。

```sql
SELECT DISTINCT customer_id
FROM orders
ORDER BY customer_id;
```

`DISTINCT` 作用在整个 `SELECT` 列表上：`SELECT DISTINCT customer_id, order_id` 里每一对都不同，基本等于没去重。它适合「结果投影后去重」，**不是**修复连接放大、重复求和的工具。

## 四、多表查询：先判断会变成几行，再拼表

连接前先问两个问题：**关联键在两边是不是唯一的？一条左表行可能匹配几条右表行？** 这决定连接后行数会不会膨胀，也决定能不能直接 `SUM`。

### 4.1 内连接：只保留两边都匹配的行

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

`JOIN` 默认就是 `INNER JOIN`：只保留连接条件成立的行。表别名（`o`、`oi`、`p`）既缩短 SQL，也能区分不同表里的同名列；连接后引用列时最好带上别名。

没有 `ON` 的 `JOIN` 会变成两边所有行的两两组合（笛卡尔积），不是「自动关联」。有些题目用 `FROM a, b WHERE a.id = b.id` 这种旧式写法，逻辑上也是内连接；新写的 SQL 用 `JOIN ... ON` 更清楚，也能避免漏写条件时悄悄生成大量行。

### 4.2 左连接：保留左表的全部行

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

结果是顾南也在列表里，订单数为 `0`。这里必须写 `COUNT(o.order_id)`：没匹配到订单的客户，右表所有列都是 `NULL`，`COUNT(o.order_id)` 不统计空值，所以是 0；写成 `COUNT(*)` 会把左表那一行也数进去，变成 1。

**题目：** 找出没有下过订单的客户。

```sql
SELECT c.customer_id, c.customer_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

`LEFT JOIN` 保留左表所有行，右表没有匹配时用 `NULL` 填满；因此「右表关联键为空」就是「没有匹配」。

**`ON` 和 `WHERE` 放条件的区别：**

```sql
-- 保留所有客户；只有 3 月的订单能匹配上，其余订单列为 NULL
SELECT c.customer_name, o.order_id
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.customer_id
 AND o.order_date >= '2020-03-01'
 AND o.order_date < '2020-04-01'
ORDER BY c.customer_id, o.order_id;
```

左连接里，右表的过滤条件放在 `ON` 里只影响「能不能匹配上」，左表行仍然保留；如果把 `o.order_date >= ...` 放到 `WHERE` 里，没匹配上的行其日期是 `NULL`，条件不成立，整个左连接就退化成内连接了。

### 4.3 存在性判断：JOIN、IN、EXISTS 怎么选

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

内层查询引用外层的 `c.customer_id`，这种子查询叫**相关子查询**：对每个客户检查一次。`EXISTS` 只关心有没有行，不关心查出几行，也不关心 `SELECT 1` 里的 1；找到第一条就可以停。

用 `IN` 也能写，但要小心子查询里的 `NULL`：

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
- **列表里是固定值，且子查询列非空**：可以用 `IN`；如果子查询结果可能含 `NULL`，`NOT IN` 容易踩坑，见 5.3。
- **连接后还要把右表的列显示出来**：才用 `JOIN`，需要去重时再考虑 `DISTINCT`。如果连接会放大行数、后面还要 `SUM`，`DISTINCT` 救不了金额，得先聚合或改用 `EXISTS`。

### 4.4 连接放大的坑：先聚合，再连接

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

规则：**一张订单的运费、优惠、状态这类「订单级」字段，和明细连接前先想清楚它会被复制几份。** 两种修法：先在子查询/CTE 中按订单聚合，或者用相关子查询/窗口函数直接算订单级指标，不要对连接后的行直接求和。

### 4.5 自连接：把同一张表当成两张表

**题目：** 列出每名员工及其直属上级的姓名，包括没有上级的员工。

```sql
SELECT e.employee_name AS employee,
       m.employee_name AS manager
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id
ORDER BY e.employee_id;
```

自连接的关键是给同一张表起两个不同别名，分别代表两个角色：`e` 是员工，`m` 是上级。这里用 `LEFT JOIN` 才能保留没有上级的安然；写成内连接，安然会消失。

## 五、子查询与 CTE：把长问题拆成步骤

### 5.1 子查询放在三个位置

**① `SELECT` 里：每行算一个标量。**

```sql
SELECT p.product_id,
       p.product_name,
       (SELECT COALESCE(SUM(oi.quantity), 0)
        FROM order_items oi
        WHERE oi.product_id = p.product_id) AS units_sold
FROM products p
ORDER BY p.product_id;
```

这个子查询必须对每个商品只返回一个值；没有任何销量的商品，`SUM` 返回 `NULL`，用 `COALESCE(..., 0)` 变成 0。它读起来直观，但数据量大时逐行相关子查询通常不如先聚合再左连接，学习阶段先求写对。

**② `WHERE` 里：给出一列候选值。**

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

**③ `FROM` 里：当成一张临时表（派生表）。**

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

### 5.2 CTE：把步骤起个名字

`WITH ... AS (...)` 定义的公共表表达式（CTE）和派生表作用类似，但可以按顺序起多个名字，读起来像在写解题步骤：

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

每一层只做一件事：`order_totals` 算每张订单；`customer_totals` 再把订单汇总到客户；最后连接展示。CTE 默认只在紧跟的这一条语句里有效，不会创建永久表。

### 5.3 `NOT IN` 的 NULL 陷阱

先看一个结果会少行的例子：

```sql
-- 无线鼠标的描述是 NULL，它不会出现在结果里
SELECT product_name
FROM products
WHERE description NOT IN ('青轴', '细口');
```

`NULL` 和任何值做 `=`、`<>` 比较，结果都是「未知」而不是「真」。`NOT IN` 只要子查询结果里混进一个 `NULL`，就可能让整个条件对很多行都不成立：

```sql
-- 子查询是 ('成都', NULL)；这条查询一行也不会返回
SELECT customer_name
FROM customers
WHERE city NOT IN (
    SELECT city
    FROM customers
    WHERE customer_id IN (1, 5)
);
```

需要「不存在这样的记录」时，用 `NOT EXISTS` 更稳，它不依赖列表比较，也不会被 `NULL` 破坏：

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

如果坚持用 `NOT IN`，要确保子查询列声明为 `NOT NULL`，或者在子查询里加 `WHERE 列 IS NOT NULL`；但 `NOT EXISTS` 通常更不容易写错。

## 六、窗口函数：保留明细的同时做组内计算

### 6.1 为什么需要窗口函数

`GROUP BY` 会把一组行压成一行，所以算完订单总额后，明细行就没有了。窗口函数在**不减少行数**的前提下，按 `PARTITION BY` 分组、按 `ORDER BY` 排序，把组内的计算结果填回每一行。

**题目：** 列出每条订单明细，同时显示该订单的总额（商品金额 + 运费）。

```sql
SELECT oi.order_id,
       oi.product_id,
       oi.quantity * oi.unit_price AS line_amount,
       SUM(oi.quantity * oi.unit_price) OVER (PARTITION BY oi.order_id)
           + o.shipping_fee AS order_amount
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
ORDER BY oi.order_id, oi.product_id;
```

`SUM(...) OVER (PARTITION BY oi.order_id)` 不会把两条明细合并成一条，而是把同一个窗口（同一订单）的总和显示在每条明细旁边；所以接下来可以直接加订单级运费。窗口函数在逻辑执行顺序上排在 `WHERE`、`GROUP BY`、`HAVING` 之后，`ORDER BY` 之前。

### 6.2 排名函数：ROW_NUMBER、RANK、DENSE_RANK

```sql
SELECT product_name,
       category,
       price,
       ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) AS row_num,
       RANK()       OVER (PARTITION BY category ORDER BY price DESC) AS rnk,
       DENSE_RANK() OVER (PARTITION BY category ORDER BY price DESC) AS dense_rnk
FROM products
ORDER BY category, price DESC, product_id;
```

三者的区别只在遇到并列时：

- `ROW_NUMBER()`：永远给出连续且不重复的 1、2、3……；并列时谁排前没有规定，最好在窗口的 `ORDER BY` 里再加一个唯一键决定顺序。
- `RANK()`：并列时名次相同，下一个名次跳号，结果可能像 1、1、3。
- `DENSE_RANK()`：并列时名次相同，下一个名次不跳号，结果可能像 1、1、2。

这套数据里文具类的便签和笔记本都是 25 元，正好能看到 `RANK` 给两个 1、`ROW_NUMBER` 给 1 和 2 的差别。

### 6.3 每组取前 N 名：窗口函数包一层

窗口函数不能直接写在 `WHERE` 里（`WHERE` 执行时它还没算），所以要先把排名算出来，放在 CTE 或派生表里，再在外面筛名次。

**题目：** 每个品类价格最高的商品，并列的全部列出。

```sql
WITH ranked AS (
    SELECT p.product_id,
           p.product_name,
           p.category,
           p.price,
           RANK() OVER (PARTITION BY p.category ORDER BY p.price DESC) AS price_rank
    FROM products p
)
SELECT category, product_name, price
FROM ranked
WHERE price_rank = 1
ORDER BY category, product_name;
```

想要并列都保留就用 `RANK()`；如果想强行每类只留一个、并列时用商品编号小的那个，就在窗口里加 `product_id` 作为第二排序键，再用 `ROW_NUMBER()` 取 `= 1`。

**题目：** 每个客户最近的一张订单。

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

同一客户同一天可能有多张订单，所以排序里再加 `order_id DESC` 兜底，保证结果确定。这里从 `orders` 出发，所以没下过单的顾南不会出现；要包含他，需要从 `customers` 左连接排名结果。

### 6.4 组内累计与上一行

**题目：** 按订单日期列出每笔订单金额，并显示该客户截至这笔订单的累计消费。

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

`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` 明确表示「从分组第一行累加到当前行」，逐行滚动，不受并列日期影响；排序键里加上 `order_id` 后，同一客户同一天的多笔订单也有确定的先后。

`LAG` / `LEAD` 用来取窗口内的上一行 / 下一行，例如把上面 `SELECT` 里再加一列：

```sql
LAG(ot.order_amount) OVER (
    PARTITION BY ot.customer_id
    ORDER BY ot.order_date, ot.order_id
) AS previous_order_amount
```

就能看到同一客户上一笔订单的金额；第一笔订单的上一行不存在，结果是 `NULL`。

## 七、综合例题：一题串起多个知识点

下面五题不按章节切碎，直接给完整答案。建议先只看题目，自己写一遍，再对照 SQL 和「用到了什么」。

### 7.1 每个城市消费最高的客户（并列都保留）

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

**用到了：** 先按订单聚合防止运费重复计算 → 再按客户汇总 → 窗口函数按城市排名 → 过滤窗口结果。`WHERE c.city IS NOT NULL` 是为了不把顾南的空城市当成一个分组；从 `orders` 出发则自然排除了没下过单的客户。只想要每个城市一个人时，把 `RANK()` 换成 `ROW_NUMBER()` 并在窗口里加 `customer_id` 兜底。

### 7.2 买过 P01 但没买过 P03 的客户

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

### 7.3 从来没有被买过的商品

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

### 7.4 保留每条明细，同时给出订单金额和客户累计消费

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

### 7.5 订单数不少于 2、累计消费不少于 900 的客户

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

**用到了：** CTE 保证每个订单只出现一次，`JOIN` 后直接按客户 `GROUP BY`，行条件不需要再写 `WHERE`，两个汇总条件都放在 `HAVING`；不要把 `HAVING` 写成别名引用，重复聚合表达式更通用。

## 八、写数据、改结构与事务

前面都在读数据；维护数据时同样要先限定范围，再执行修改。

### 8.1 INSERT / UPDATE / DELETE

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
WHERE product_id = 'P09';
```

要点：

- `INSERT` 写明列名，不依赖建表时的列顺序；省略的列会取默认值或 `NULL`（如果允许）。
- `UPDATE`、`DELETE` 没有 `WHERE` 会影响整张表。执行前先用相同条件写一条 `SELECT` 确认影响范围；涉及金额、库存等操作放进事务。
- 要清空整表时，`DELETE FROM 表` 是标准写法；`TRUNCATE` 速度更快，但 SQLite 不支持，事务语义各库也不同，见方言表。

### 8.2 约束：让数据库帮你守住数据

| 约束 | 作用 | 例子 |
| --- | --- | --- |
| `PRIMARY KEY` | 唯一标识一行，不能为空 | `orders.order_id` |
| `NOT NULL` | 该列必须有值 | `quantity INTEGER NOT NULL` |
| `UNIQUE` | 列或列组合不能重复 | `UNIQUE (customer_name)` |
| `DEFAULT` | 不填时使用默认值 | `shipping_fee ... DEFAULT 0` |
| `CHECK` | 写入前检查条件 | `CHECK (quantity > 0)` |
| `FOREIGN KEY` | 值必须存在于被引用的表和列中 | `customer_id REFERENCES customers (customer_id)` |

约束不是「额外配置」，而是数据正确性的第一道防线：`order_items` 用 `(order_id, product_id)` 做主键，就从结构上防止同一订单同一商品出现两行；`unit_price` 单独保存，则允许商品调价后历史订单仍保留成交价。

### 8.3 改表结构、视图与索引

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

- **视图**是保存下来的查询，本身通常不存数据；每次查视图都会执行定义里的查询。适合固定常用口径，比如统一规定「订单金额 = 明细合计 + 运费」。
- **索引**像书的目录，能加速按索引列的查找、连接和排序，但会占空间并拖慢插入、更新和删除。先写对查询、看执行计划，再决定加什么索引，不要对所有列都建。
- **给已有表添加外键、唯一约束、修改列类型**各家语法差异很大（SQLite 的 `ALTER TABLE` 支持范围尤其有限），建表时尽量把约束写全；后续变更查具体数据库文档。删索引、创建或替换视图的差异见文末方言表。

### 8.4 事务与隔离级别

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

并发事务可能出现的三种现象：

| 现象 | 意思 |
| --- | --- |
| 脏读 | 读到了另一个事务尚未提交、之后可能回滚的数据 |
| 不可重复读 | 同一事务内两次读同一行，结果不同（期间别的事务改了这行并提交） |
| 幻读 | 同一事务内两次按同一条件查询，第二次多出或少了一些行（期间别的事务插入或删除了符合条件的行） |

标准隔离级别从低到高：

| 隔离级别 | 脏读 | 不可重复读 | 幻读 |
| --- | --- | --- | --- |
| `READ UNCOMMITTED` | 可能 | 可能 | 可能 |
| `READ COMMITTED` | 避免 | 可能 | 可能 |
| `REPEATABLE READ` | 避免 | 避免 | 可能（取决于实现） |
| `SERIALIZABLE` | 避免 | 避免 | 避免 |

不同数据库的默认级别和并发实现不同：MySQL InnoDB 默认通常是 `REPEATABLE READ`，PostgreSQL 默认是 `READ COMMITTED`，SQLite 用的是自身的锁与快照机制。设置隔离级别的命令也不统一，所以只记「级别解决什么问题」，具体语法查所用数据库文档。

## 九、易错写法门诊

下面这些写法有的会直接报错，有的能运行但结果悄悄错了。后者更危险。

| 写法 | 为什么错 | 改法 |
| --- | --- | --- |
| `SELECT order_id, SUM(quantity) FROM order_items;` | 有聚合又有非聚合列，却没写 `GROUP BY` | 加上 `GROUP BY order_id`，或去掉聚合 |
| `WHERE SUM(quantity) >= 3` | `WHERE` 在分组前执行，不能使用聚合函数 | 移到 `GROUP BY` 后的 `HAVING` |
| `WHERE line_amount > 100`（`line_amount` 是 `SELECT` 别名） | `WHERE` 执行时别名还不存在 | 重复写表达式，或把计算放进子查询/CTE |
| `LEFT JOIN orders ... WHERE o.order_date >= '2020-03-01'` | 右表没匹配时日期为 `NULL`，被 `WHERE` 过滤掉，左连接退化成内连接 | 想保留左表全部行，把右表条件放进 `ON` |
| 左连接后用 `COUNT(*)` 统计右表订单数 | 没匹配的客户也有一行，`COUNT(*)` 会把这一行算成 1 | 用 `COUNT(o.order_id)` 等右表非空列 |
| `WHERE city = NULL` | `NULL` 不能用等号比较，结果是未知 | 用 `IS NULL` / `IS NOT NULL` |
| `WHERE city NOT IN (子查询可能返回 NULL)` | 子查询里的 `NULL` 会让比较变成未知，结果可能一行都没有 | 改用 `NOT EXISTS`，或确保子查询列非空 |
| 多对一、一对多连接后直接 `SUM(订单级字段)` | 一对多连接把订单级值复制多份，求和被放大 | 先在子查询/CTE 中按订单聚合，再连接汇总 |
| 用 `DISTINCT` 掩盖连接后的重复行 | 重复只是被藏起来，后面的 `SUM`、`COUNT` 仍然按放大后的行算 | 先判断行粒度；必要时用 `EXISTS` 或先聚合 |
| `JOIN b` 不写 `ON`，想「自动按同名列连接」 | 结果是笛卡尔积，行数爆炸；有同名键也未必该这样连 | 明确写 `ON a.id = b.a_id`，同名列且语义确实相同才用 `USING (id)` |
| 用双引号写字符串：`WHERE name = "林夏"` | 标准 SQL 中双引号是标识符，单引号才是字符串（MySQL 默认容忍双引号字符串，不可移植） | 字符串一律用单引号 `'林夏'`；需要引用标识符时优先避免，或用双引号 |
| `SELECT *` 参与多表连接 | 同名 `order_id`、`customer_id` 都出现，结果难读且表结构变化会破坏调用方 | 明确列出需要的列并加表别名 |
| 把 `ORDER BY` 写在 `WHERE` 前面，或没排序就假设结果顺序 | 子句顺序是固定的；不加 `ORDER BY` 时返回顺序没有保证 | `WHERE` 之前不写 `ORDER BY`；需要顺序就明确排序并加唯一兜底键 |

## 十、方言差异表

正文的写法以可移植核心为准。下面这些能力各家语法不统一，**不要默认 MySQL 写法在所有库里成立**；遇到时查这张表。

| 需求 | 可移植思路 | 常见方言差异 |
| --- | --- | --- |
| 取前 N 条 / 分页 | 全局取前 N 可用 `ROW_NUMBER()` 包一层再筛；分组前 N 见第 6 节 | PostgreSQL / SQLite：`LIMIT n OFFSET m`；MySQL：`LIMIT m, n` 或 `LIMIT n OFFSET m`；SQL Server / Oracle：`OFFSET … FETCH NEXT … ROWS ONLY`，SQL Server 还有 `TOP`；标准 SQL 也不保证各库都实现同一种分页 |
| 按年月筛选或分组 | 筛选优先写范围：`order_date >= '2020-01-01' AND order_date < '2020-02-01'` | PostgreSQL / MySQL 8：`EXTRACT(YEAR FROM order_date)`；SQLite：`strftime('%Y', order_date)`；按月截断函数更是各不相同 |
| 拼接字符串 | 尽量在应用层拼接，或接受方言写法 | PostgreSQL / SQLite 标准：`'a' || 'b'`；MySQL 默认 `||` 是逻辑或，应使用 `CONCAT('a', 'b')` |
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
| 聚合 | `COUNT`、`SUM`、`AVG`、`MIN`、`MAX` | 配合 `GROUP BY`；`COUNT(列)` 忽略空值 |
| 条件 | `CASE WHEN ... THEN ... ELSE ... END`、`COALESCE(a, b)` | `COALESCE` 返回第一个非空值；`NULLIF(a, b)` 相等时返回 `NULL` |
| 字符串 | `UPPER`、`LOWER`、`TRIM`、`SUBSTR(s, 起始位置, 长度)` | 位置通常从 1 开始；拼接、按字符计长度的写法有方言差异，查上表 |
| 数值 | `ROUND`、`ABS` | `ROUND` 遇到正好一半时各库规则可能不同，金额计算尽量用定点 `NUMERIC/DECIMAL` |
| 日期筛选 | 用 `>=`、`<` 比较日期范围 | 取年月、加减日期、格式化日期都不是跨库一致的，先查上表 |

## 十一、最后：一页纸骨架

```sql
-- 先写 FROM / JOIN，再写 WHERE，然后分组、组过滤、最后排序
SELECT
    c.customer_name,
    COUNT(o.order_id) AS order_count
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.customer_id
WHERE c.city IS NOT NULL
GROUP BY c.customer_id, c.customer_name
HAVING COUNT(o.order_id) >= 1
ORDER BY order_count DESC, c.customer_id;
```

交卷前逐条检查：

1. 结果的一行代表什么？每个非聚合列都进 `GROUP BY` 了吗？
2. 过滤条件放对位置了吗：行过滤在 `WHERE`，组过滤在 `HAVING`？
3. 连接键在两边唯一吗？一对多连接之后再对订单级字段求和了吗？
4. 右表可能没有匹配吗：该用 `LEFT JOIN` 和 `COUNT(右表列)` 的地方用了吗？
5. 有没有 `= NULL`、可能含空的 `NOT IN`、依赖默认排序顺序的地方？
6. 写的函数在这个数据库里一定有吗？拿不准就回到方言差异表。
