---
title: 前缀等差数列累加（m 次操作后的序列）
platform: 微众银行
difficulty: 中等
id: webank-prefix-arith-add
url: ""
tags:
  - 差分数组
  - 前缀和
topics: []
patterns: []
date_added: 2026-11-29
date_reviewed: []
---

# 前缀等差数列累加（m 次操作后的序列）

> 微众银行笔试编程题 · ACM（Association for Computing Machinery，美国计算机学会）模式（stdin/stdout）

## 题目描述

有一个长度为 $n$ 的全零序列 $a_1,a_2,\ldots,a_n$。做 $m$ 次操作，每次给定 $p$ 和 $x$，对 $j=1,2,\ldots,p$ 执行

$$a_j \leftarrow a_j + j\cdot x$$

求 $m$ 次操作后的整个序列。

## 输入格式

- 第一行：两个整数 $n$、$m$；
- 接下来 $m$ 行：每行两个整数 $p$、$x$。

## 输出格式

- 一行：$n$ 个整数，表示最终序列，用空格分隔。

## 数据范围

- $1\le n,m\le 2\times10^5$
- $1\le p\le n$
- $1\le x\le 10^9$
- 答案最大约 $4\times10^{19}$，超出 64 位有符号整数的范围。

## 示例

### 示例 1

**输入：**
```
5 3
3 2
1 5
5 1
```

**输出：**
```
8 6 9 4 5
```

**说明：**
逐次看三次操作：$(3,2)$ 把前 3 个数加上 $1\cdot2$、$2\cdot2$、$3\cdot2$，序列变成 `2 4 6 0 0`；$(1,5)$ 只加第一个数，变成 `7 4 6 0 0`；$(5,1)$ 把第 $j$ 个数加 $j$，得到 `8 6 9 4 5`。

### 示例 2

**输入：**
```
1 2
1 3
1 4
```

**输出：**
```
7
```

**说明：**
只有第一个数，两次操作分别加 $1\cdot3$ 与 $1\cdot4$，结果是 7。

### 示例 3

**输入：**
```
4 2
4 1
2 10
```

**输出：**
```
11 22 3 4
```

**说明：**
$(4,1)$ 得到 `1 2 3 4`，$(2,10)$ 再给前两个数加 $10$、$20$，得到 `11 22 3 4`。

---

## 解题思路

### 这题要走哪条路

直接按每次操作改前 $p$ 个数，最坏要做 $nm=4\times10^{10}$ 次加法，超时。把「一次操作对每个位置做了什么」写成式子就会发现：位置 $j$ 上累加的是 $j\cdot x$，其中 $j$ 是公因子，每次操作对位置 $j$ 的贡献只取决于「$j$ 有没有被这次操作覆盖」和这次的 $x$。于是可以把 $j$ 提到求和外面，剩下的就是一个「区间加常数」问题，用差分数组做到每次操作 $O(1)$。

### 第一步：把下标 $j$ 提出来

操作 $(p,x)$ 对位置 $j$ 的贡献是

$$\text{contrib}(j)=\begin{cases} j\cdot x, & j\le p\\ 0, & j>p\end{cases}$$

所有操作叠加起来：

$$a_j=\sum_{\text{ops}:\,p\ge j} j\cdot x \;=\; j\cdot S_j,\qquad S_j=\sum_{\text{ops}:\,p\ge j} x$$

也就是说，每个位置最终的数，等于「它的下标」乘上「覆盖它的所有操作的 $x$ 之和」。原来要按位置逐个累加，现在只需要算出每个位置的 $S_j$。

### 第二步：$S$ 用差分数组求

一次操作 $(p,x)$ 让 $S_1,S_2,\ldots,S_p$ 整体加 $x$，这正是标准的区间加常数：`diff[1] += x`，`diff[p+1] -= x`。$m$ 次操作全部登记完，一遍前缀和就得到所有 $S_j$，再乘下标输出。

```python
diff = [0] * (n + 2)          # p = n 时要写 diff[n + 1]，所以开到 n + 2
for p, x in ops:
    diff[1] += x
    diff[p + 1] -= x

cover = 0
for i in range(1, n + 1):
    cover += diff[i]          # cover 就是 S[i]
    a[i - 1] = i * cover      # 位置 i 的贡献是 i * S[i]
```

`cover` 是「当前有多少 $x$ 覆盖到这个位置」。位置 $i$ 一旦超过某次操作的 $p$，那次操作的 $x$ 就在 `diff[p+1]` 处被减掉，不会再进入 `cover`。

### 第三步：边界与符号

$S_j$ 可以是 0（没有操作覆盖到 $j$），乘出来就是 0，不需要特判。$x$ 取负数时同样的写法也成立，`diff[p+1] -= x` 会把负贡献正确地结束掉。代码只依赖数据范围里的 $p\le n$；如果题面允许 $p>n$，写 `diff[p+1]` 会越过长度为 $n+2$ 的数组，要先取 `p = min(p, n)`。

### 推演：拿示例 1 走一遍

三次操作是 $(3,2)$、$(1,5)$、$(5,1)$，登记差分：

| 操作 | `diff[1]` | 结束位置 |
|---|---|---|
| $(3,2)$ | $+2$ | `diff[4] -= 2` |
| $(1,5)$ | $+5$ | `diff[2] -= 5` |
| $(5,1)$ | $+1$ | `diff[6] -= 1` |

前缀和得到 $S=[8,3,3,1,1]$，再乘下标：

| 位置 $j$ | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| $S_j$ | 8 | 3 | 3 | 1 | 1 |
| $a_j=j\cdot S_j$ | 8 | 6 | 9 | 4 | 5 |

与示例输出一致。

把示例 1 这条链路画成四帧：

![前缀等差数列：三次操作只改 diff 的两格，前缀和得 S 为 8、3、3、1、1，乘下标得 8 6 9 4 5](/diagrams/webank-prefix-arith-add.png)

每次操作只碰 `diff[1]` 与 `diff[p+1]` 两格，所以 $n=m=2\times10^5$ 时的代价从 $4\times10^{10}$ 次加法降到 $4\times10^{5}$ 次。

---

## 完整代码实现

```python
import sys


def apply_ops(n: int, ops) -> list:
    """返回 m 次操作后的序列。"""
    # diff 要开 n + 2：p = n 时写入的下标是 n + 1
    diff = [0] * (n + 2)
    for p, x in ops:
        diff[1] += x          # S[1..p] 整体加 x
        diff[p + 1] -= x      # 到 p + 1 处结束

    a = [0] * n
    cover = 0                 # cover = S[j]，覆盖位置 j 的所有 x 之和
    for i in range(1, n + 1):
        cover += diff[i]
        a[i - 1] = i * cover  # 位置 j = i（1-based），贡献是 j * S[j]
    return a


def solve() -> None:
    data = list(map(int, sys.stdin.read().split()))
    if not data:
        return
    n, m = data[0], data[1]
    ops = [(data[2 + 2 * k], data[3 + 2 * k]) for k in range(m)]
    print(*apply_ops(n, ops))


if __name__ == "__main__":
    solve()
```

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 逐次操作、逐个位置累加 | O(n × m) | O(n) | $n=m=2\times10^5$ 时约 $4\times10^{10}$ 次加法，超时 |
| 提到下标 + 差分数组（最优） | O(n + m) | O(n) | 每次操作只改两个位置，最后一遍前缀和 |

其中 $n$ 为序列长度，$m$ 为操作次数。

---

## 相关题目

- [数组](../../data-structures/array.md) — 前缀和与差分的存储基础
- [1109. 航班预订统计](https://leetcode.cn/problems/corporate-flight-bookings/) — 区间加 + 前缀和还原的模板题
- [1094. 拼车](https://leetcode.cn/problems/car-pooling/) — 差分处理区间增减的另一道应用题
- [六位数全排列的 p 次幂（后六位最大值）](webank_perm_power_last6.md) — 同公司笔试题
- [二的幂加五的幂（区间计数）](webank_pow2_pow5_count.md) — 同公司笔试题
