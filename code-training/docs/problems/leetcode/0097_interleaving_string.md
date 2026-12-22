---
title: 97. 交错字符串
platform: LeetCode
difficulty: Medium
id: 97
url: https://leetcode.cn/problems/interleaving-string/
tags:
  - 字符串
  - 动态规划
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
date_added: 2026-12-22
date_reviewed: []
---

# 97. 交错字符串

## 题目描述

给定三个字符串 `s1`、`s2`、`s3`，请你帮忙验证 `s3` 是否是由 `s1` 和 `s2` **交错** 组成的。

两个字符串 `s` 和 `t` 交错的定义与过程如下，其中每个字符串都会被分割成若干非空子字符串：

- `s = s1 + s2 + ... + sn`
- `t = t1 + t2 + ... + tm`
- `|n - m| <= 1`
- 交错是 `s1 + t1 + s2 + t2 + s3 + t3 + ...` 或者 `t1 + s1 + t2 + s2 + t3 + s3 + ...`

其中 `a + b` 意味着字符串 `a` 和 `b` 连接。

**提示：**

- `0 <= s1.length, s2.length <= 100`
- `0 <= s3.length <= 200`
- `s1`、`s2` 和 `s3` 都由小写英文字母组成

**进阶：** 你能仅使用 `O(s2.length)` 的额外内存空间来解决它吗？

## 示例

### 示例 1

**输入：** s1 = "aabcc", s2 = "dbbca", s3 = "aadbbcbcac"

**输出：** true

### 示例 2

**输入：** s1 = "aabcc", s2 = "dbbca", s3 = "aadbbbaccc"

**输出：** false

### 示例 3

**输入：** s1 = "", s2 = "", s3 = ""

**输出：** true

---

## 解题思路

### 这题要走哪条路

`s3` 的每个字符最终都要来自 `s1` 或 `s2`，并且不能打乱 `s1`、`s2` 内部的先后顺序。题目用「交替取非空子串」来描述，但把连续取自同一个串的字符合并成一段后，它和「从左到右看 `s3`，每个字符决定取自 `s1` 的下一个字符还是 `s2` 的下一个字符」完全等价；分段数之差不超过 1 只是交替分段写法的自然结果，并不增加额外限制。先检查长度，`len(s1) + len(s2) != len(s3)` 时直接返回 `false`。接着把问题画成一张 `(n + 1) × (m + 1)` 的格子：从 `(0, 0)` 出发，向下表示从 `s1` 取一个字符，向右表示从 `s2` 取一个字符，走到 `(n, m)` 正好拼出 `s3`。问的是有没有一条走得通的路径，这是二维动态规划（Dynamic Programming，DP），状态数 O(nm) 对应 $n, m \le 100$ 的约束。

### 状态定义与转移

设 `dp[i][j]` 表示 `s1` 的前 `i` 个字符和 `s2` 的前 `j` 个字符，能否交错组成 `s3` 的前 `i + j` 个字符。此时 `s3` 的最后一个已经使用的下标是 `i + j - 1`，这个字符只有两种来源：

- 来自 `s1[i-1]`：要求 `s1[i-1] == s3[i+j-1]`，并且去掉这两个字符后剩下的 `dp[i-1][j]` 为真；
- 来自 `s2[j-1]`：要求 `s2[j-1] == s3[i+j-1]`，并且剩下的 `dp[i][j-1]` 为真。

只要有一条来源可行，`dp[i][j]` 就是真：

$$
dp[i][j] = \bigl(dp[i-1][j] \land s_1[i-1] = s_3[i+j-1]\bigr) \lor \bigl(dp[i][j-1] \land s_2[j-1] = s_3[i+j-1]\bigr)
$$

边界 `dp[0][0] = true` 表示两个空串拼成空串。第一行 `i = 0` 时只能全部取自 `s2`，所以 `dp[0][j]` 只在 `dp[0][j-1]` 为真且 `s2[j-1] == s3[j-1]` 时为真；第一列同理，只能全部取自 `s1`。任何一格一旦某个前缀对不上，它后面的另一维初始化就都保持假。按 `i` 从小到大、`j` 从小到大填表，每一格的上方和左方都已经算好：

```python
class Solution:
    def isInterleave(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # dp[i][j]：s1 前 i 个字符与 s2 前 j 个字符能否拼成 s3 前 i+j 个字符
        dp = [[False] * (m + 1) for _ in range(n + 1)]
        dp[0][0] = True  # 两个空串拼成空串

        # 第一行：只使用 s2 的字符，逐个与 s3 对应位置比较
        for j in range(1, m + 1):
            dp[0][j] = dp[0][j - 1] and s2[j - 1] == s3[j - 1]  # 前一个前缀可行且当前字符相等

        # 逐行填写 i >= 1 的状态
        for i in range(1, n + 1):
            # 第一列：只使用 s1 的字符
            dp[i][0] = dp[i - 1][0] and s1[i - 1] == s3[i - 1]
            # 当前行的每一列，j 从小到大保证上方和左边已算好
            for j in range(1, m + 1):
                # 当前要匹配的 s3 末尾字符下标
                pos = i + j - 1
                # 来源一：最右边字符取自 s1，上方状态必须可行且字符相等
                from_s1 = dp[i - 1][j] and s1[i - 1] == s3[pos]
                # 来源二：最右边字符取自 s2，左边状态必须可行且字符相等
                from_s2 = dp[i][j - 1] and s2[j - 1] == s3[pos]
                # 两条来源任一可行即可
                dp[i][j] = from_s1 or from_s2

        # 终点状态就是答案
        return dp[n][m]
```

### 把二维表压成一行

每一行 `dp[i][*]` 只依赖上一行 `dp[i-1][*]` 和当前行左边一格 `dp[i][j-1]`，因此可以用一个长度 `m + 1` 的一维数组 `f` 滚动保存。第 `i` 轮更新前，`f[j]` 是上一行的 `dp[i-1][j]`；更新后它是当前行的 `dp[i][j]`。内层循环必须让 `j` 从小到大，这样等待读取的 `f[j]` 还是上一行、`f[j-1]` 已经变成当前行左边一格，两个来源同时可用。第 0 列 `f[0]` 先用旧的 `f[0]` 更新为只取 `s1` 的结果。这样额外空间是 $O(m)$，满足题目的进阶要求。

```python
class Solution:
    def isInterleave(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # f[j] 保存当前行的状态；未更新前是上一行 (i-1, j)，更新后是当前行 (i, j)
        f = [False] * (m + 1)
        f[0] = True  # 两个空串拼成空串
        # 初始化第 0 行：只取 s2，逐列比较
        for j in range(1, m + 1):
            # 前一列可行且当前字符相等才为真
            f[j] = f[j - 1] and s2[j - 1] == s3[j - 1]

        # 逐行向上滚动，处理 s1 的前 i 个字符
        for i in range(1, n + 1):
            # 第 0 列只取 s1，只能从上一行的 f[0] 继承
            f[0] = f[0] and s1[i - 1] == s3[i - 1]
            # 从左到右更新当前行，保证 f[j-1] 已是当前行的值
            for j in range(1, m + 1):
                # 先读旧的 f[j]（上一行），再写回新的 f[j]
                from_s1 = f[j] and s1[i - 1] == s3[i + j - 1]
                # f[j-1] 已经更新为当前行左边一格
                from_s2 = f[j - 1] and s2[j - 1] == s3[i + j - 1]
                # 两种来源任一可行即可
                f[j] = from_s1 or from_s2

        # f[m] 保存右下角 dp[n][m]
        return f[m]
```

### 推演：示例 1 的二维表

`s1 = "aabcc"`、`s2 = "dbbca"`、`s3 = "aadbbcbcac"`，两者长度之和为 10，与 `s3` 相同。按前缀长度填表，`T` 表示能拼出，`F` 表示不能：

| `dp[i][j]` | `""` | `d` | `b` | `b` | `c` | `a` |
| --- | --- | --- | --- | --- | --- | --- |
| `""` | T | F | F | F | F | F |
| `a` | T | F | F | F | F | F |
| `aa` | T | T | T | T | T | F |
| `aab` | F | T | T | F | T | F |
| `aabc` | F | F | T | T | T | T |
| `aabcc` | F | F | F | T | F | T |

看两个格子怎么来。`dp[3][2]` 对应 `s1[:3] = "aab"`、`s2[:2] = "db"`、`s3[:5] = "aadbb"`：最后一个 `'b'` 可以取自 `s1[2]`，此时要 `dp[2][2] = T`；也可以取自 `s2[1]`，此时要 `dp[3][1] = T`，两条来源都成立，所以 `dp[3][2] = T`。终点 `dp[5][5]` 的最后一个 `'c'` 取自 `s1[4]`，而 `dp[4][5] = T`，所以结果是 `true`。一条可行的分配是 `s1` 出 `a, a, b, c, c`，`s2` 出 `d, b, b, c, a`，按顺序交替拼成 `aadbbcbcac`。

---

## 完整代码实现

### 解法一：二维 DP

```python
class Solution:
    def isInterleave(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # dp[i][j]：s1 前 i 个字符与 s2 前 j 个字符能否拼成 s3 前 i+j 个字符
        dp = [[False] * (m + 1) for _ in range(n + 1)]
        dp[0][0] = True  # 两个空串拼成空串

        # 第一行：只使用 s2 的字符，逐个与 s3 对应位置比较
        for j in range(1, m + 1):
            dp[0][j] = dp[0][j - 1] and s2[j - 1] == s3[j - 1]  # 前一个前缀可行且当前字符相等

        # 逐行填写 i >= 1 的状态
        for i in range(1, n + 1):
            # 第一列：只使用 s1 的字符
            dp[i][0] = dp[i - 1][0] and s1[i - 1] == s3[i - 1]
            # 当前行的每一列，j 从小到大保证上方和左边已算好
            for j in range(1, m + 1):
                # 当前要匹配的 s3 末尾字符下标
                pos = i + j - 1
                # 来源一：最右边字符取自 s1，上方状态必须可行且字符相等
                from_s1 = dp[i - 1][j] and s1[i - 1] == s3[pos]
                # 来源二：最右边字符取自 s2，左边状态必须可行且字符相等
                from_s2 = dp[i][j - 1] and s2[j - 1] == s3[pos]
                # 两条来源任一可行即可
                dp[i][j] = from_s1 or from_s2

        # 终点状态就是答案
        return dp[n][m]
```

### 解法二：滚动数组

```python
class Solution:
    def isInterleave(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # f[j] 保存当前行的状态；未更新前是上一行 (i-1, j)，更新后是当前行 (i, j)
        f = [False] * (m + 1)
        f[0] = True  # 两个空串拼成空串
        # 初始化第 0 行：只取 s2，逐列比较
        for j in range(1, m + 1):
            # 前一列可行且当前字符相等才为真
            f[j] = f[j - 1] and s2[j - 1] == s3[j - 1]

        # 逐行向上滚动，处理 s1 的前 i 个字符
        for i in range(1, n + 1):
            # 第 0 列只取 s1，只能从上一行的 f[0] 继承
            f[0] = f[0] and s1[i - 1] == s3[i - 1]
            # 从左到右更新当前行，保证 f[j-1] 已是当前行的值
            for j in range(1, m + 1):
                # 先读旧的 f[j]（上一行），再写回新的 f[j]
                from_s1 = f[j] and s1[i - 1] == s3[i + j - 1]
                # f[j-1] 已经更新为当前行左边一格
                from_s2 = f[j - 1] and s2[j - 1] == s3[i + j - 1]
                # 两种来源任一可行即可
                f[j] = from_s1 or from_s2

        # f[m] 保存右下角 dp[n][m]
        return f[m]
```

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 二维 DP | O(n×m) | O(n×m) | 每个 `(i, j)` 状态算一次，转移常数时间 |
| 滚动数组（最优） | O(n×m) | O(m) | 只保留上一行；若先交换两个串可做到 O(min(n, m)) |

> `n = len(s1)`，`m = len(s2)`。判断长度不等时可以提前返回，不计入主循环。

---

## 扩展思考

- 需要额外内存不超过较短字符串长度时，在开头判断 `len(s1) < len(s2)` 就交换 `s1` 和 `s2`，再把一维数组的长度定为 `len(s2) + 1`，空间变成 $O(\min(n, m))$。
- 如果 `s3` 的字符还要区分来自哪个串的重复字符、或者要求输出一种具体分配方案，可以在填表时记录每一格是从上方还是左方转移来的，再从 `(n, m)` 倒着走回去；只问「能不能」时不需要保存来源。

---

## 相关题目

- [1143. 最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence/)
- [115. 不同的子序列](https://leetcode.cn/problems/distinct-subsequences/)
