---
title: 233. 数字 1 的个数
platform: LeetCode
difficulty: Hard
id: 233
url: https://leetcode.cn/problems/number-of-digit-one/
tags:
  - 数学
  - 动态规划
  - 递归
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
  - ../../patterns/recursion.md
date_added: 2026-12-22
date_reviewed: []
---

# 233. 数字 1 的个数

## 题目描述

给定一个整数 `n`，计算所有小于等于 `n` 的非负整数中数字 `1` 出现的个数。

**提示：**

- `0 <= n <= 10^9`

## 示例

### 示例 1

**输入：** n = 13
**输出：** 6

### 示例 2

**输入：** n = 0
**输出：** 0

---

## 解题思路

### 这题要走哪条路

从 `0` 枚举到 `n` 再逐个数位统计，复杂度是 $O(n\log n)$，而 `n` 最大到 $10^9$，必然超时。需要换一个角度：不按「数」来数，而是按「数位」来数。个位上出现了多少次 `1`、十位上出现了多少次 `1`、百位上出现了多少次 `1`，每个数位独立统计，加在一起就是答案。另一种统一写法是数位动态规划：把「填一个不超过 `n` 的数」看成按位决策，用记忆化递归汇总所有数字里 `1` 的个数。两种方法都按数位拆问题，区别只是前一种直接数循环，后一种把枚举过程交给递归。

### 按位统计：固定一位，数它出现几次

只看一个数位，设它的权值是 `factor`（个位是 $1$，十位是 $10$，百位是 $100$，依此类推）。这个数位上的数字每 `factor * 10` 个数循环一次，每个完整循环里，该位等于 `1` 的次数正好是 `factor` 次。例如个位每 10 个数循环一次，每个循环里 `1` 出现 1 次；十位每 100 个数循环一次，每个循环里十位为 `1` 的数是 10 到 19，共 10 次。

把 `n` 按当前位切成三段：高位 `high = n // (factor * 10)`、当前位 `cur = n // factor % 10`、低位 `low = n % factor`。完整的 `high` 个循环贡献 `high * factor` 次；剩下的不足一个循环的部分，要看 `cur` 处在哪一段：`cur` 为 `0` 时，当前位还没轮到 `1`，贡献 `0`；`cur` 为 `1` 时，当前位是 `1` 的范围覆盖了 `low + 1` 个数（从低位全 `0` 到就是 `low`）；`cur` 大于 `1` 时，当前位为 `1` 的那一整段都已经被 `n` 跨过，贡献 `factor`。把所有数位累加起来即可：

$$
\text{这一位贡献} =
\text{high}\times\text{factor} +
\begin{cases}
0, & \text{cur} = 0 \\
\text{low} + 1, & \text{cur} = 1 \\
\text{factor}, & \text{cur} \ge 2
\end{cases}
$$

代码里用一个从 `1` 开始、每轮乘 `10` 的 `factor` 枚举每一位，循环条件是 `factor <= n`；当 `n = 0` 时循环一次都不进，直接返回 `0`。

```python
ans = 0       # 累计结果
factor = 1    # 当前数位的权值
# 依次统计个位、十位、百位……直到当前位的权值超过 n
while factor <= n:
    # n 拆成高位、当前位、低位三段
    high = n // (factor * 10)   # 当前位左边的高位
    cur = n // factor % 10      # 当前位上的数字
    low = n % factor            # 当前位右边的低位

    # 每个完整循环贡献 factor 次
    ans += high * factor

    # 不足一个循环的剩余部分，由当前位数字决定
    if cur == 1:
        ans += low + 1
    elif cur > 1:  # 当前位大于 1 时整段都算
        ans += factor

    factor *= 10
return ans
```

### 数位动态规划：按位枚举并用记忆化汇总

把 `n` 写成十进制字符串并拆成每一位 `digits`，递归函数 `dfs(i, cnt1, is_limit)` 表示：已经填完前 `i` 位、其中已有 `cnt1` 个 `1`，在后续位继续填数字，最终所有合法数字里 `1` 的个数总和。`is_limit` 表示前 `i` 位是否一直贴着 `n` 的上界：如果贴着上界，这一位最多只能填 `digits[i]`；一旦某一位填得比 `n` 小，后面的位就可以在 `0` 到 `9` 之间任意选，此时上限是 `9`。

枚举这一位填 `d`，把 `d == 1` 计入 `cnt1`，下一位是否仍受上界限制由 `is_limit and d == up` 决定；当 `i` 走到 `len(digits)` 时说明所有位填完，直接返回当前这个数的 `cnt1`。前导零填的是 `0`，不会给 `1` 的个数增加贡献，所以不需要额外处理。状态只有「位置、已出现的 1 的个数、是否贴紧上界」三种维度，用 `lru_cache` 缓存后每个状态只算一次。

```python
from functools import lru_cache

# 拆出 n 的每一位
digits = list(map(int, str(n)))
m = len(digits)  # 数位长度

@lru_cache(maxsize=None)
def dfs(i, cnt1, is_limit):
    # 所有位填完，返回这个数字中 1 的个数
    if i == m:
        return cnt1  # 这个完整数字贡献 cnt1 个 1

    # 贴着上界时最多填 digits[i]，否则最多填 9
    up = digits[i] if is_limit else 9
    total = 0  # 汇总这一位所有填法的结果
    # 枚举这一位能填的数字 d
    for d in range(up + 1):
        # 这一位是否仍贴着 n 的上界
        next_limit = is_limit and d == up
        total += dfs(i + 1, cnt1 + (1 if d == 1 else 0), next_limit)
    return total  # 汇总这一位所有填法的结果

return dfs(0, 0, True)  # 从第 0 位、0 个 1、贴着上界开始
```

### 推演：n = 13 按位统计

`n = 13` 只有个位和十位，两位分别计算再相加：

| 数位 | `factor` | `high` | `cur` | `low` | 贡献 |
| --- | --- | --- | --- | --- | --- |
| 个位 | 1 | 1 | 3 | 0 | `1 * 1 + 1 = 2` |
| 十位 | 10 | 0 | 1 | 3 | `0 + (3 + 1) = 4` |

个位的 `2` 来自 `1` 和 `11`；十位的 `4` 来自 `10`、`11`、`12`、`13`。合起来是 `2 + 4 = 6`，与示例 1 一致。当 `n = 0` 时 `factor = 1` 已经大于 `n`，循环不执行，答案是 `0`。

---

## 完整代码实现

### 解法一：按位统计

```python
class Solution:
    """
    233. 数字 1 的个数 - 按位统计

    核心思路：
    0 到 n 中，每个十进制位上的数字都在循环出现 1。
    固定一个数位（个位、十位、百位……），设它的权值是 factor（1、10、100……），
    把 n 拆成三段：
        high = n // (factor * 10)   当前位左边的高位
        cur  = n // factor % 10     当前位上的数字
        low  = n % factor           当前位右边的低位

    每个长度为 factor * 10 的完整循环里，当前位为 1 的次数是 factor，
    所以答案分为：
      - 完整循环贡献 high * factor
      - 余下部分由 cur 决定：
          cur == 0 -> 0
          cur == 1 -> low + 1
          cur >= 2 -> factor

    时间复杂度：O(log n)（枚举 n 的每一位）
    空间复杂度：O(1)
    """

    def countDigitOne(self, n: int) -> int:
        ans = 0        # 累计所有数位上 1 的总个数
        factor = 1     # 当前数位的权值：1、10、100……

        # 依次统计个位、十位、百位……直到超过 n
        while factor <= n:
            # 把 n 拆成高位、当前位、低位三段
            high = n // (factor * 10)   # 当前位左边的高位
            cur = n // factor % 10      # 当前位上的数字
            low = n % factor            # 当前位右边的低位

            # 完整循环中，这一位为 1 的次数
            ans += high * factor

            # 余下不足一个循环的部分，看当前位数字决定补多少
            if cur == 1:
                ans += low + 1
            elif cur > 1:  # 当前位大于 1，整段 factor 个都算
                ans += factor

            factor *= 10

        return ans
```

### 解法二：数位动态规划

```python
from functools import lru_cache


class Solution:
    def countDigitOne(self, n: int) -> int:
        # 拆出 n 的每一位
        digits = list(map(int, str(n)))
        m = len(digits)  # 数位长度

        @lru_cache(maxsize=None)
        def dfs(i: int, cnt1: int, is_limit: bool) -> int:
            # 所有位都填完，当前数字贡献 cnt1 个 1
            if i == m:
                return cnt1  # 返回这个完整数字里 1 的个数

            # 贴着上界时最多填 digits[i]，否则最多填 9
            up = digits[i] if is_limit else 9
            total = 0  # 汇总这一位所有填法的结果
            # 枚举这一位能填的数字 d
            for d in range(up + 1):
                # 只有贴着上界且这一位取到上限，下一位才仍受限
                next_limit = is_limit and d == up
                total += dfs(i + 1, cnt1 + (1 if d == 1 else 0), next_limit)
            return total  # 汇总这一位所有填法的结果

        return dfs(0, 0, True)  # 从第 0 位、0 个 1、贴着上界开始
```

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 按位统计（最优） | $O(\log n)$ | $O(1)$ | 枚举 `n` 的每个十进制位，每轮常数计算 |
| 数位动态规划 | $O(10(\log n)^2)$ | $O((\log n)^2)$ | 状态由位置、已出现 1 的个数、上界标记组成 |

> 数位动态规划中每一位最多尝试 10 个数字；`n <= 10^9` 时数位长度最多 10 位，两类方法的耗时都没有压力。

---

## 相关题目

- [357. 统计各位数字都不同的数字个数](https://leetcode.cn/problems/count-numbers-with-unique-digits/)
- [902. 最大为 N 的数字组合](https://leetcode.cn/problems/numbers-at-most-n-given-digit-set/)
- [1012. 至少有 1 位重复的数字](https://leetcode.cn/problems/numbers-with-repeated-digits/)
