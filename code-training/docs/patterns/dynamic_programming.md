---
title: 动态规划
sidebar_position: 11
category: 算法模式
difficulty_range: [中等, 困难]
last_updated: 2026-12-01
---

# 动态规划

## 一句话说清动态规划

动态规划（Dynamic Programming，DP）把一个**大问题**拆成若干个**重叠的子问题**，
把每个子问题的答案记下来，再按依赖顺序拼回原问题。

它省掉的是**重复计算**：同样的子问题只算一次。

以斐波那契为例，朴素递归会把同一个 `fib(k)` 算无数遍：

```
fib(5)
├── fib(4)
│   ├── fib(3)
│   │   ├── fib(2)
│   │   └── fib(1)
│   └── fib(2)      ← 和上面重复
└── fib(3)          ← 和上面重复
    ├── fib(2)      ← 又重复
    └── fib(1)
```

`fib(3)` 被算了 2 次，`fib(2)` 被算了 3 次。`n` 越大，重复越夸张，复杂度是 `O(2^n)`。
把算过的结果存起来，每个 `fib(k)` 只算一次，复杂度立刻降到 `O(n)` —— 这就是 DP 的全部动机。

## 能用 DP 的三个前提

### 1. 重叠子问题

递归展开后，不同分支会反复遇到同一个子问题。没有重叠就没有必要记忆化，
分治（归并排序、快速排序）就不需要 DP。

### 2. 最优子结构

原问题的最优解，可以由子问题的最优解推导出来。

- 成立：最短路径。「A 到 C 的最短路经过 B」意味着「A 到 B」和「B 到 C」也必须是最短路。
- 不成立：最长简单路径。子路径最长，拼起来可能重复经过同一个点，反而不是合法解。

### 3. 无后效性

一旦子问题的状态确定，后面怎么决策都不会改变它。
换句话说，**状态里必须包含「影响未来的全部信息」**，不能依赖「是怎么走到这里的」。

- 成立：打家劫舍只关心「前 i 间房能偷多少」，不关心具体偷了哪几间。
- 不成立：如果题目要求「不能连续偷三家」，那状态就得多记一位「上一家偷没偷」，
  否则信息不够，无法判断下一步。

> 如果状态定义得不对，转移方程怎么推都别扭。先问自己：
> **「两个不同的历史，只要当前状态相同，未来就真的完全一样吗？」**

## 从暴力递归到 DP：固定五步

DP 不是背方程，而是一套固定流程。用爬楼梯（LeetCode 70）走一遍。

题目：每次可以爬 1 级或 2 级，问爬到第 `n` 级有多少种方法。

### 第一步：定义状态

`dp[i]` = 爬到第 `i` 级台阶的方案数。

状态定义必须能用一句自然语言说清，并且**包含所有影响后续决策的信息**。
常见的两种口径要分清：

| 口径 | 含义 | 典型题 |
| --- | --- | --- |
| 以 `i` 结尾 | 必须选 `nums[i]` | 最长递增子序列、最大子数组和 |
| 前 `i` 个 | 只考虑前 `i` 个，不要求选第 `i` 个 | 打家劫舍、背包、编辑距离 |

这两种定义不能混用。比如 LIS（Longest Increasing Subsequence，最长递增子序列）如果定义成「前 i 个里的最长长度」，转移时无法知道
「接在谁后面」，必须定义成「以 i 结尾」。

### 第二步：写转移方程

看**最后一步**：要爬到第 `i` 级，只能从第 `i-1` 级迈 1 步，或从第 `i-2` 级迈 2 步。
所以：

```
dp[i] = dp[i-1] + dp[i-2]
```

「看最后一步」是推转移方程最通用的方法：最后一步有几种来源，方程就有几项。

### 第三步：初始化

`dp[1] = 1`（迈一步），`dp[2] = 2`（1+1 或 2）。
也可以定义 `dp[0] = 1`，表示「站在原地」也是一种方案，这样 `dp[2] = dp[1] + dp[0] = 2` 仍然成立。

初始化不是随手写的，它必须让**转移方程在边界处也成立**。

### 第四步：确定遍历顺序

`dp[i]` 依赖 `dp[i-1]` 和 `dp[i-2]`，所以 `i` 必须从小到大。

如果依赖是二维的，就要保证「计算 `dp[i][j]` 时，它依赖的格子已经算好」。
比如 LCS（Longest Common Subsequence，最长公共子序列）依赖左上、上、左，所以按行从上到下、每行从左到右即可。

以 `text1 = "ace"`、`text2 = "abc"` 为例，四步填完（右下角就是 LCS 长度）：

![二维 DP 的行优先填表：每个格子只依赖上、左、左上](/diagrams/lcs-fill-order.png)

顺序不是背出来的：先看这个格子依赖哪几个方向，再决定遍历方向。压成一维时，
左上角那一格会被当前行覆盖，才需要 `prev` 单独存住。

### 第五步：空间优化（可选）

`dp[i]` 只依赖前两项，所以不需要整个数组：

```python
def climb_stairs(n):
    if n <= 2:  # 边界：1、2 级直接就是答案，不必建表
        return n             # 1 级 1 种，2 级 2 种
    a, b = 1, 2          # dp[1], dp[2]
    for _ in range(3, n + 1):
        a, b = b, a + b      # 右边先算完再赋值，旧的 a、b 都还在
    return b                 # 循环结束时 b 就是 dp[n]
```

### 四种写法对照

```python
# 1. 暴力递归：会重复计算，O(2^n)
def climb_stairs(n):
    if n <= 2:  # 递归出口：只剩 1、2 级时不再往下拆
        return n  # 1 级 1 种，2 级 2 种
    return climb_stairs(n - 1) + climb_stairs(n - 2)  # 最后一步迈 1 级或 2 级，两条分支之和


# 2. 记忆化搜索：自顶向下，O(n)
from functools import cache

def climb_stairs(n):
    @cache                       # 把参数和结果存起来，同一个 i 只算一次
    def dfs(i):
        if i <= 2:  # 递归出口：0、1、2 级不用再拆
            return i  # 答案就是级数本身
        return dfs(i - 1) + dfs(i - 2)   # 少了缓存这里会指数级重复

    return dfs(n)


# 3. 递推：自底向上，O(n) 时间 + O(n) 空间
def climb_stairs(n):
    if n <= 2:  # 边界：前两级直接返回，第 3 级起才建表
        return n  # 1 级 1 种，2 级 2 种
    dp = [0] * (n + 1)       # 下标就是台阶数，dp[0] 空着不用
    dp[1], dp[2] = 1, 2
    for i in range(3, n + 1):  # 第 3 级到第 n 级逐级向上填表
        dp[i] = dp[i - 1] + dp[i - 2]    # 从小到大，保证依赖的两项已算好
    return dp[n]


# 4. 滚动变量：O(n) 时间 + O(1) 空间
def climb_stairs(n):
    if n <= 2:  # 边界：1、2 级直接返回，用不上滚动变量
        return n  # 1 级 1 种，2 级 2 种
    a, b = 1, 2              # 只保留 dp[i-2]、dp[i-1]
    for _ in range(3, n + 1):
        a, b = b, a + b  # 同步右移：a 接住旧的 dp[i-1]，b 接住新的 dp[i]
    return b  # 循环结束时 b 正是 dp[n]
```

> 实际做题时，**先写记忆化搜索**往往最稳：它直接照搬暴力递归，不用思考遍历顺序。
> 等逻辑验证正确，再改写成递推、再做空间优化。

## 记忆化搜索 vs 递推

| 维度 | 记忆化搜索（自顶向下） | 递推（自底向上） |
| --- | --- | --- |
| 写法 | 递归 + 缓存 | 循环 + 数组 |
| 思考难度 | 低，直接翻译暴力递归 | 中，要想清遍历顺序 |
| 是否算多余状态 | 只算用得到的 | 可能算全部 |
| 栈深度 | 可能爆栈 | 无递归 |
| 空间优化 | 较难 | 容易（滚动数组） |
| 适用 | 状态转移复杂、依赖不规律 | 依赖清晰、需要压空间 |

两者复杂度通常相同。**先写记忆化保证正确，再改递推保证性能**，是最省心的路径。

## 模型一：线性 DP

线性 DP 的状态只有一维（或少量维度），沿数组下标推进。

### 1. 爬楼梯

见上文。核心是「最后一步只有两种来源」。

### 2. 打家劫舍（LeetCode 198）

[198. 打家劫舍](../problems/leetcode/0198_house_robber.md)

相邻房屋不能同时偷。对第 `i` 间房，只有两种决策：

- 不偷：答案是 `dp[i-1]`；
- 偷：答案是 `dp[i-2] + nums[i]`（隔一间）。

```
dp[i] = max(dp[i-1], dp[i-2] + nums[i])
```

```python
def rob(nums):
    prev2 = prev1 = 0        # dp[i-2], dp[i-1]
    for x in nums:
        # 不偷这一间：prev1；偷：prev2 + x。右边两个值都取更新前的
        prev2, prev1 = prev1, max(prev1, prev2 + x)
    return prev1             # 走完所有房子后的最大值
```

注意初始值 `prev2 = prev1 = 0` 对应「没有房子可偷」，转移在 `i = 0` 时也成立。

### 3. 最长递增子序列（LeetCode 300）

[300. 最长递增子序列](../problems/leetcode/0300_longest_increasing_subsequence.md)

**状态必须定义成「以 `nums[i]` 结尾」**，否则无法判断能不能接上。

```python
def length_of_lis(nums):
    if not nums:  # 空数组没有任何元素可以结尾
        return 0  # 最长长度就是 0

    dp = [1] * len(nums)     # 每个数至少可以单独成序列
    for i in range(len(nums)):
        for j in range(i):   # 只枚举 i 之前的数，看谁能接在 nums[i] 前面
            if nums[j] < nums[i]:
                dp[i] = max(dp[i], dp[j] + 1)  # 接在 nums[j] 后面，长度是它的 dp 值加 1

    return max(dp)           # 答案不是 dp[-1]，而是所有结尾里的最大值
```

- 时间 `O(n^2)`，空间 `O(n)`。
- 答案为 `max(dp)` 而不是 `dp[-1]`：最长序列不一定以最后一个元素结尾。

进阶做法是维护 `tails` 数组 + 二分，把时间降到 `O(n log n)`：

```python
import bisect

def length_of_lis(nums):
    tails = []               # tails[k] = 长度 k+1 的递增子序列的最小结尾
    for x in nums:
        i = bisect.bisect_left(tails, x)   # 找第一个 >= x 的位置
        if i == len(tails):
            tails.append(x)  # 比所有结尾都大，序列长度 +1
        else:
            tails[i] = x     # 用更小的结尾替换，给后面留更大空间
    return len(tails)
```

`tails` 本身**不是**一条真实的 LIS，它只用来记录每个长度的最优结尾。
需要输出具体方案时，还得额外记录前驱下标。

### 4. 最大乘积子数组（LeetCode 152）

[152. 乘积最大子数组](../problems/leetcode/0152_maximum_product_subarray.md)

乘法与加法不同：**负数乘负数会变成正数**。只维护最大值，遇到负数就会错过
「之前的最小负数 × 当前负数」这个更大的结果。

所以同时维护以 `i` 结尾的最大值和最小值：

```python
def max_product(nums):
    max_dp = min_dp = ans = nums[0]      # 都以 nums[0] 结尾，ans 记全局最大

    for x in nums[1:]:
        candidates = (x, max_dp * x, min_dp * x)   # 第三项：用最小值乘，负数乘负数会翻成正数
        max_dp = max(candidates)     # 三者取最大
        min_dp = min(candidates)     # 三者取最小
        ans = max(ans, max_dp)

    return ans  # 全局最大乘积不一定在末尾，用 ans 单独记
```

**口诀：出现负数、减法、绝对值时，先问「只存最大值够不够」。**

## 模型二：网格 DP

网格 DP 的状态是 `dp[i][j]`，表示走到 `(i, j)` 的最优值。转移通常来自上、左两个方向。

### 不同路径（LeetCode 62）

[62. 不同路径](../problems/leetcode/0062_unique_paths.md)

从左上角走到右下角，每次只能向右或向下，求路径数。

```
dp[i][j] = dp[i-1][j] + dp[i][j-1]
```

第一行和第一列只有一条路，全部初始化为 1。

```python
def unique_paths(m, n):
    # 必须逐行生成。写成 [[1] * n] * m 只是 m 个指向同一行的引用，改一格全变
    dp = [[1] * n for _ in range(m)]

    # 第 0 行、第 0 列都只有一条路，已经初始化为 1，从 (1, 1) 开始
    for i in range(1, m):
        for j in range(1, n):  # 第 0 列同样只有一条路，从第 1 列开始填
            dp[i][j] = dp[i - 1][j] + dp[i][j - 1]   # 从上边来 + 从左边来

    return dp[m - 1][n - 1]
```

**压成一维：**

```python
def unique_paths(m, n):
    dp = [1] * n                 # 第 0 行全为 1

    for _ in range(1, m):
        for j in range(1, n):    # 第 0 列永远只有一条路，跳过
            # 更新前 dp[j] 是「上一行」的值，dp[j-1] 已经是「本行」的值
            dp[j] += dp[j - 1]

    return dp[-1]                # 最后一行走到最右列
```

为什么可以压？`dp[i][j]` 只依赖 `dp[i-1][j]`（上一行同列）和 `dp[i][j-1]`（本行左一格）。
一维数组在更新 `dp[j]` 之前保存的正好是上一行的值，更新之后又变成当前行的值 —— 一物两用。

### 最小路径和（LeetCode 64）

[64. 最小路径和](../problems/leetcode/0064_minimum_path_sum.md)

把「求和」换成「取最小」：

```python
def min_path_sum(grid):
    m, n = len(grid), len(grid[0])  # 行数、列数，边界行与边界列要分开处理
    dp = grid[0][:]              # 第一行只能从左边来；切片是拷贝，不改原 grid

    for j in range(1, n):
        dp[j] += dp[j - 1]       # 第一行累加成前缀和

    for i in range(1, m):
        dp[0] += grid[i][0]      # 第一列只能从上边来
        for j in range(1, n):
            # dp[j] 还是上一行的值（上），dp[j-1] 已是本行（左）
            dp[j] = min(dp[j], dp[j - 1]) + grid[i][j]

    return dp[-1]  # 一维数组的最后一格就是右下角
```

> 网格 DP 的边界处理是重点：第一行只能从左边来，第一列只能从上边来，
> 不能直接套用 `min(上, 左)`，否则会读到不存在的格子。

## 模型三：背包 DP

背包是 DP 里最成体系的一类。先分清两个变量：

- **物品**：每个物品有重量 `w`、价值 `v`；
- **容量**：背包最多能装 `cap`。

### 0-1 背包：每个物品最多选一次

`dp[i][c]` = 只考虑前 `i` 件物品、容量为 `c` 时的最大价值。

对第 `i` 件物品：

- 不选：`dp[i-1][c]`；
- 选：`dp[i-1][c-w] + v`（容量够才行）。

```python
def knapsack(weights, values, cap):
    n = len(weights)  # 物品件数；dp 的行要比它多一行，第 0 行空着
    dp = [[0] * (cap + 1) for _ in range(n + 1)]   # 第 0 行 = 一件都不考虑

    for i in range(1, n + 1):
        w, v = weights[i - 1], values[i - 1]   # i 是物品序号，下标要减 1
        for c in range(cap + 1):
            dp[i][c] = dp[i - 1][c]            # 不选：直接继承上一行
            if c >= w:                          # 容量够才谈得上选
                dp[i][c] = max(dp[i][c], dp[i - 1][c - w] + v)

    return dp[n][cap]  # 考虑完全部物品、容量用满时的最大价值
```

**压成一维，容量必须倒序：**

```python
def knapsack(weights, values, cap):
    dp = [0] * (cap + 1)                     # dp[c] = 容量 c 时的最大价值

    for w, v in zip(weights, values):        # zip 按物品把重量和价值配对
        # 倒序：dp[c-w] 还是「这件物品之前」的旧值，所以每件最多用一次
        for c in range(cap, w - 1, -1):     # 倒序！
            dp[c] = max(dp[c], dp[c - w] + v)

    return dp[cap]  # 容量 cap 下的最优值
```

**为什么倒序？** 假设物品重量为 2，容量从 0 到 4 正序遍历：

| 容量 | 正序时发生的事 |
| --- | --- |
| 2 | `dp[2] = max(0, dp[0] + v)`，物品被放入 |
| 4 | `dp[4] = max(0, dp[2] + v)`，而 `dp[2]` 已经包含当前物品 → **同一件物品被放了两次** |

倒序时，计算 `dp[4]` 用到的 `dp[2]` 还是「上一件物品」的旧值，所以每件物品最多用一次。

> **0-1 背包倒序，完全背包正序。** 这一条几乎能解决所有背包变形。

### 0-1 背包的应用：分割等和子集（LeetCode 416）

[416. 分割等和子集](../problems/leetcode/0416_partition_equal_subset_sum.md)

把数组分成两个和相等的子集，等价于：**能否选出一些数，使它们的和恰好为 `total / 2`**。
每个数只能选一次，正是 0-1 背包。

```python
def can_partition(nums):
    total = sum(nums)  # 目标是总和的一半，所以要先把总和算出来
    if total % 2:  # 先确认总和能整除 2，奇数的两半不可能相等
        return False                 # 奇数总和不可能平分

    target = total // 2              # 只需凑出总和的一半
    dp = [False] * (target + 1)      # dp[c]：能否用这些数凑出和 c
    dp[0] = True                 # 和为 0 总可以做到（一个都不选）

    for x in nums:
        for c in range(target, x - 1, -1):   # 倒序，保证每个数只用一次
            dp[c] = dp[c] or dp[c - x]

    return dp[target]  # 能否恰好凑出总和的一半
```

这里的 `dp[c]` 是布尔值：**能否凑出和 `c`**。
`dp[0] = True` 是「一个都不选」这个合法方案，不能省。

### 0-1 背包计数：目标和（LeetCode 494）

[494. 目标和](../problems/leetcode/0494_target_sum.md)

给每个数加 `+` 或 `-`，使结果为 `target`。设正数部分和为 `P`，负数部分绝对值为 `N`：

```
P + N = total
P - N = target
=> P = (total + target) / 2
```

于是问题变成：**选出一些数，使和恰好为 `P`，有多少种选法**。

```python
def find_target_sum_ways(nums, target):
    total = sum(nums)  # 先算总和，用它反推正号部分的和
    # 目标的绝对值超过总和，或算出的 P 不是整数，都无解
    if abs(target) > total or (total + target) % 2:
        return 0  # 超出总和或除不尽，方案数为 0

    p = (total + target) // 2    # 选出来当正号的那部分和
    dp = [0] * (p + 1)           # dp[c]：凑出 c 有多少种选法
    dp[0] = 1                    # 凑出 0 有 1 种方案：什么都不选

    for x in nums:
        for c in range(p, x - 1, -1):   # 倒序 = 0-1 背包计数
            dp[c] += dp[c - x]

    return dp[p]  # 选出正号部分、和为 p 的方案数
```

计数型背包与最值型背包的唯一区别是：`max` 换成 `+`，初始值从 `0` 换成「空方案的 1 种」。

### 完全背包：每个物品可以选无限次

把容量改成**正序**，`dp[c - w]` 就可能是「已经选过当前物品」的状态，
于是同一件物品可以被重复选。

**零钱兑换（LeetCode 322）**：用最少的硬币凑出 `amount`。

```python
def coin_change(coins, amount):
    INF = amount + 1             # 比任何合法答案都大，又不会溢出
    dp = [0] + [INF] * amount    # dp[c]：凑出 c 的最少硬币数；dp[0]=0

    for coin in coins:
        # 正序：dp[c-coin] 可能已经用过当前硬币，所以可以无限次选
        for c in range(coin, amount + 1):   # 正序 = 完全背包
            dp[c] = min(dp[c], dp[c - coin] + 1)

    # 仍是 INF（= amount+1）说明凑不出这个金额
    return dp[amount] if dp[amount] <= amount else -1
```

`dp[c]` 表示「凑出金额 `c` 的最少硬币数」，`INF` 表示凑不出。
用 `amount + 1` 而不是 `float('inf')`，是为了让 `dp[c - coin] + 1` 仍然是整数，
避免浮点比较带来的意外。

**完全平方数（LeetCode 279）** 是同一模型：物品是 `1, 4, 9, 16, ...`，每个可以用无限次。

[279. 完全平方数](../problems/leetcode/0279_perfect_squares.md)

```python
def num_squares(n):
    dp = [0] + [float('inf')] * n     # dp[c]：凑出 c 最少用几个平方数

    # 物品是 1, 4, 9, ...，平方数不会超过 n，枚举到 sqrt(n) 即可
    for i in range(1, int(n ** 0.5) + 1):
        sq = i * i  # 当前这个完全平方数就是一件物品
        for c in range(sq, n + 1):    # 正序 = 完全背包，同一个平方数可重复用
            dp[c] = min(dp[c], dp[c - sq] + 1)

    return dp[n]  # 凑出 n 最少要几个平方数
```

### 组合数 vs 排列数：循环顺序决定答案

这是完全背包里最容易错的地方。看两个问题：

- **组合**：`{1, 2}` 和 `{2, 1}` 算同一种；
- **排列**：`{1, 2}` 和 `{2, 1}` 算两种。

**为什么循环顺序会决定答案？** 物品在外层时，硬币按固定顺序被考虑，`1` 用完才轮到 `2`，所以不会出现「先 2 后 1」；容量在外层时，每一步都可以重新从所有物品里选，顺序不同就算不同方案。

```python
# 组合数：物品在外层
def change(amount, coins):
    dp = [0] * (amount + 1)      # dp[c]：凑出 c 的组合数
    dp[0] = 1                    # 什么都不选算一种方案
    for coin in coins:
        for c in range(coin, amount + 1):  # 正序：同一枚硬币可以反复使用
            dp[c] += dp[c - coin]     # 硬币按固定顺序进来，1 用完才轮到 2
    return dp[amount]


# 排列数：容量在外层
def combination_sum4(nums, target):
    dp = [0] * (target + 1)  # dp[c]：凑出 c 的排列数
    dp[0] = 1  # 空排列算一种，作为累加的起点
    for c in range(1, target + 1):   # 每个金额都重新从所有数里挑
        for x in nums:
            if c >= x:  # 这个数放得下才转移
                dp[c] += dp[c - x]   # 先 2 后 1 与先 1 后 2 各算一次
    return dp[target]
```

## 模型四：序列与字符串 DP

### 最长公共子序列（LeetCode 1143）

[1143. 最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence/)

`dp[i][j]` = `text1` 的前 `i` 个字符与 `text2` 的前 `j` 个字符的 LCS 长度。

- 末尾字符相同：`dp[i][j] = dp[i-1][j-1] + 1`；
- 末尾字符不同：至少舍弃一个末尾，`dp[i][j] = max(dp[i-1][j], dp[i][j-1])`。

```python
def longest_common_subsequence(text1, text2):
    m, n = len(text1), len(text2)  # 两个串的长度，dp 各多留一行一列
    # 多出第 0 行、第 0 列表示空串，值全 0，边界就不用单独判
    dp = [[0] * (n + 1) for _ in range(m + 1)]

    for i in range(1, m + 1):  # 行 = text1 的前 i 个字符
        for j in range(1, n + 1):  # 列 = text2 的前 j 个字符
            if text1[i - 1] == text2[j - 1]:     # dp 下标比字符串大 1
                dp[i][j] = dp[i - 1][j - 1] + 1  # 这个字符可以接上
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])   # 舍弃一方末尾

    return dp[m][n]
```

空间可以压到一维，但需要额外保存左上角的值：

```python
def longest_common_subsequence(a, b):
    n = len(b)  # 列数取 b 的长度，dp 多留第 0 列
    dp = [0] * (n + 1)                 # 一维复用：更新前是上一行，更新后是本行

    for x in a:
        prev = 0                       # 相当于 dp[i-1][j-1]；每行重置为 0 = 第 0 列
        for j in range(1, n + 1):
            tmp = dp[j]                # 保存更新前的 dp[j]，下一列要用
            if x == b[j - 1]:
                dp[j] = prev + 1       # 左上角的值只存在于 prev 里
            else:
                dp[j] = max(dp[j], dp[j - 1])  # 不同：舍掉 a 的末尾或 b 的末尾
            prev = tmp  # 本格的旧值留到下一列当左上角

    return dp[n]  # 走完 a 的全部字符后的答案
```

### 编辑距离（LeetCode 72）

[72. 编辑距离](../problems/leetcode/0072_edit_distance.md)

`dp[i][j]` = 把 `word1` 的前 `i` 个字符变成 `word2` 的前 `j` 个字符的最少操作数。

- 末尾相同：不用操作，`dp[i-1][j-1]`；
- 不同：三种操作取最小再加 1：
  - 删除：`dp[i-1][j]`；
  - 插入：`dp[i][j-1]`；
  - 替换：`dp[i-1][j-1]`。

```python
def min_distance(word1, word2):
    m, n = len(word1), len(word2)  # 源串、目标串的长度
    # dp[i][j]：word1 前 i 个字符变成 word2 前 j 个字符的最少操作数
    dp = [[0] * (n + 1) for _ in range(m + 1)]

    for i in range(m + 1):  # 第 0 列：把前 i 个字符全删掉
        dp[i][0] = i              # 删掉 i 个字符
    for j in range(n + 1):
        dp[0][j] = j              # 插入 j 个字符

    for i in range(1, m + 1):
        for j in range(1, n + 1):  # 第 0 行已初始化好，从第 1 列开始
            if word1[i - 1] == word2[j - 1]:  # 末尾字符相同，这一步不需要操作
                dp[i][j] = dp[i - 1][j - 1]     # 末尾相同，这一步不用操作
            else:
                dp[i][j] = 1 + min(  # 三种操作各试一次，代价加 1
                    dp[i - 1][j],      # 删除
                    dp[i][j - 1],      # 插入
                    dp[i - 1][j - 1],  # 替换
                )

    return dp[m][n]  # 整个 word1 变成整个 word2 的代价
```

### 回文子串（LeetCode 647）

[647. 回文子串](../problems/leetcode/0647_palindromic_substrings.md)

`dp[i][j]` = `s[i..j]` 是否为回文串。

- `s[i] == s[j]` 且内部 `s[i+1..j-1]` 也是回文 → 是回文；
- 长度 ≤ 2 时，只要两端相等就是回文。

**遍历顺序由依赖关系决定。** `dp[i][j]` 依赖左下角的 `dp[i+1][j-1]`，所以 `i` 要从下往上、`j` 从左往右。

```python
def count_substrings(s):
    n = len(s)  # 串长，dp 是 n×n 的区间表
    dp = [[False] * n for _ in range(n)]   # dp[i][j]：s[i..j] 是否回文
    ans = 0

    # i 必须从大到小：dp[i][j] 依赖 dp[i+1][j-1]
    for i in range(n - 1, -1, -1):
        for j in range(i, n):              # j 从 i 起，保证 i <= j
            # j-i<2 时长度是 1 或 2，只要两端相等就是回文
            if s[i] == s[j] and (j - i < 2 or dp[i + 1][j - 1]):
                dp[i][j] = True  # 这一格确认是回文
                ans += 1

    return ans  # 统计到的回文子串总数
```

## 模型五：区间 DP

区间 DP 的状态是 `dp[i][j]`，表示区间 `[i, j]` 上的答案，转移通常是「枚举分割点」。
它的遍历顺序不是按行，而是**按区间长度从小到大**。

### 戳气球（LeetCode 312）

[312. 戳气球](../problems/leetcode/0312_burst_balloons.md)

`nums[i]` 被戳破时，得分是 `左邻居 × nums[i] × 右邻居`。直接按「先戳谁」枚举，
左右邻居会不断变化，状态根本定不下来。

**逆向思考：枚举区间 `(i, j)` 中「最后一个被戳破」的气球 `k`。**
当 `k` 最后被戳破时，它左右两边已经全部清空，邻居恰好是边界 `i` 和 `j`。
于是（下面用带哨兵的 `vals` 表示，`vals[0] = vals[n-1] = 1`）：

```
dp[i][j] = max(dp[i][k] + vals[i] * vals[k] * vals[j] + dp[k][j])
```

给数组首尾各加一个值为 1 的哨兵，边界就统一了。

```python
def max_coins(nums):
    vals = [1] + nums + [1]         # 首尾补 1 当哨兵，边界气球的邻居就有着落
    n = len(vals)
    dp = [[0] * n for _ in range(n)]  # dp[i][j]：开区间 (i, j) 内全部戳完的最大得分

    # length 是开区间 (i, j) 的长度，至少包含一个气球
    for length in range(2, n):      # 从最短的区间开始，保证子区间先算好
        for i in range(n - length):
            j = i + length  # 右端点由左端点和区间长度定出
            for k in range(i + 1, j):   # 枚举最后一个被戳破的 k
                dp[i][j] = max(
                    dp[i][j],
                    # k 最后戳，左右已清空，邻居是边界 i 和 j
                    dp[i][k] + vals[i] * vals[k] * vals[j] + dp[k][j],
                )

    return dp[0][n - 1]             # 两个哨兵之间整段戳完
```

- 时间 `O(n^3)`，空间 `O(n^2)`。
- 关键在于「最后一步」的选取：正向枚举第一个戳谁，子问题不独立；逆向枚举最后一个，
  左右两边互不影响。

## 模型六：树形 DP

树形 DP 的状态挂在节点上，通常用后序遍历自底向上汇总。

### 打家劫舍 III（LeetCode 337）

[337. 打家劫舍 III](../problems/leetcode/0337_house_robber_iii.md)

对每个节点，返回两个值：

- `rob`：偷当前节点时，子树能带来的最大收益；
- `skip`：不偷当前节点时的最大收益。

**为什么返回两个值？** 父节点是否偷，取决于子节点「偷没偷」，所以子节点必须把两种状态都交上来。如果只返回一个最大值，父节点就无法判断这个最大值是不是「偷了子节点」得到的。

```python
def rob(root):
    def dfs(node):
        if not node:  # 空节点是递归出口
            return 0, 0                  # 空节点：偷或不偷都是 0

        rob_l, skip_l = dfs(node.left)   # 后序：先拿左右子树的两个状态
        rob_r, skip_r = dfs(node.right)

        rob_cur = node.val + skip_l + skip_r          # 偷当前，子节点只能不偷
        skip_cur = max(rob_l, skip_l) + max(rob_r, skip_r)   # 不偷，子节点各挑大的
        return rob_cur, skip_cur

    return max(dfs(root))                # 根节点偷与不偷取较大
```

## 模型七：状态压缩 DP

当状态是一个**集合**时，可以用二进制整数 `mask` 表示：第 `i` 位为 1 表示「元素 `i` 在集合里」。
一组「选没选」的布尔值于是变成一个整数，能直接当下标，也能直接用位运算改动。

这一节一直要用到三个动作：

- 看第 `i` 个元素在不在集合里：`mask >> i & 1`
- 把第 `i` 个元素加进去：`mask | (1 << i)`
- 把第 `i` 个元素拿出去：`mask ^ (1 << i)`（这一位本来就是 1 时）

### 旅行商问题（Traveling Salesman Problem，TSP）

$n$ 个城市，`dist[i][j]` 是城市 `i` 到城市 `j` 的路程，允许不对称（有向路网）。
从某个城市出发（代码里固定从城市 0 出发），**每个城市恰好去一次**，最后回到出发的城市，
求总路程最短的那条回路。

它和「最短路」是两类问题：最短路只问从 A 到 B 怎么走最近，中间可以绕路、可以不去某些城市；
TSP 要一条**穿过所有城市**的回路，一个都不能漏，也不能重复。

先看为什么不能枚举路线。$n$ 个城市的访问顺序有 $n!$ 种，12 个城市就是 4.79 亿条，
每条还要再累加一遍路程。而换一种记账方式，状态只有 $2^n \cdot n$ 个。

已经走了四个城市、准备去第五个时，**下一步能去哪、要走多远，只取决于两件事**：
哪些城市还没去过（决定还有谁可选），现在停在哪个城市（决定从哪儿量距离）。
历史里剩下的信息 —— 先去 A 还是先去 B —— 对后面没有任何影响。这正是前面说的无后效性：
影响未来的信息被压成了「集合 + 当前站」。

于是状态是

`dp[mask][i]` = 从城市 0 出发、访问过的城市集合恰为 `mask`、最后停在城市 `i` 时的最小总路程。

要到这个状态，上一个城市只能是 `mask` 里除 `i` 以外的某个 `j`：

$$
dp[mask][i] = \min_{j \in mask,\ j \ne i}\left(dp[mask \setminus \{i\}][j] + dist[j][i]\right)
$$

`mask` 去掉 `i` 这一位，代码里写作 `mask ^ (1 << i)`。

初始化只有一格：`dp[1][0] = 0`，只去过城市 0、正站在 0，路程为 0，其余全是无穷大。
所有城市都访问完之后还要回到起点，所以答案是

$$
\min_{i \ne 0}\left(dp[2^n - 1][i] + dist[i][0]\right)
$$

代码里 $2^n - 1$ 写成 `(1 << n) - 1`，就是 $n$ 位全 1。
`mask` 从小到大枚举就够：清掉一位之后一定更小，那个状态已经算过了。

```python
def tsp(dist):
    n = len(dist)  # 城市数，状态里每一位代表一座城市
    if n == 1:                         # 只有一座城市，不用出发
        return 0
    INF = float('inf')  # 不可达的状态先用无穷大占位
    dp = [[INF] * n for _ in range(1 << n)]   # 2^n 个集合 × n 个终点，先都记不可达
    dp[1][0] = 0                       # 去过 0，停在 0

    for mask in range(1, 1 << n):       # 去掉一位只会更小，所以这个顺序够用
        for i in range(n):
            # mask >> i & 1 取出第 i 位：0 表示 i 不在集合里
            if not mask >> i & 1 or dp[mask][i] == INF:
                continue               # i 不在集合里，或这个状态到不了
            for j in range(n):
                if mask >> j & 1:  # 取出 j 那一位，判断是否已经访问过
                    continue           # j 已经去过
                nxt = mask | (1 << j)  # 把 j 这一位置 1，加入集合
                dp[nxt][j] = min(dp[nxt][j], dp[mask][i] + dist[i][j])

    full = (1 << n) - 1                 # n 位全 1，所有城市都去过
    # 每个终点都加上回 0 的那段路，取最小的
    return min(dp[full][i] + dist[i][0] for i in range(1, n))
```

拿四个城市走一遍，路程矩阵（行是出发城市，列是到达城市）：

| 城市 | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| 0 | 0 | 10 | 6 | 5 |
| 1 | 10 | 0 | 10 | 10 |
| 2 | 6 | 10 | 0 | 9 |
| 3 | 5 | 10 | 9 | 0 |

按集合大小一层层填，同一个集合下每个可能的「最后一站」各占一格：

| 状态 | 含义 | 值 |
| --- | --- | --- |
| `dp[0b0001][0]` | 只去过 0 | 0 |
| `dp[0b0011][1]` | 去过 0、1，停在 1 | 10 |
| `dp[0b0101][2]` | 去过 0、2，停在 2 | 6 |
| `dp[0b1001][3]` | 去过 0、3，停在 3 | 5 |
| `dp[0b0111][1]` | 去过 0、1、2，停在 1 | 16 |
| `dp[0b0111][2]` | 同上，停在 2 | 20 |
| `dp[0b1011][1]` | 去过 0、1、3，停在 1 | 15 |
| `dp[0b1011][3]` | 同上，停在 3 | 20 |
| `dp[0b1101][2]` | 去过 0、2、3，停在 2 | 14 |
| `dp[0b1101][3]` | 同上，停在 3 | 15 |
| `dp[0b1111][1]` | 全去过，停在 1 | 24 |
| `dp[0b1111][2]` | 全去过，停在 2 | 25 |
| `dp[0b1111][3]` | 全去过，停在 3 | 26 |

最后加上回程：停在 1 是 24 + 10 = 34，停在 2 是 25 + 6 = 31，停在 3 是 26 + 5 = 31，答案是 31。

两条回路都是 31：`0 → 3 → 1 → 2 → 0`（5 + 10 + 10 + 6）和它的倒序 `0 → 2 → 1 → 3 → 0`。
无向路网上一条回路正着走和倒着走路程相同，所以两个终点各记了一条，取哪个都对。

**要输出具体路线，就多存一个 `parent[mask][i]`**，记下这一格是从哪个 `j` 转移来的，
再从最优终点往回剥 `mask` 里的位：

```python
order = []  # 倒着收集路线上的城市
mask, i = full, end                 # end 是最优终点
while i != -1:
    order.append(i)  # 记下当前停靠的城市
    # 右边先用旧 i 剥掉这一位，再同时赋值给 i 和 mask
    i, mask = parent[mask][i], mask ^ (1 << i)
order.reverse()                     # 上面是从终点倒着记，反转才是从 0 出发的顺序
```

`parent[1][0]` 初始化成 `-1`，走到它循环就停了。

**为什么不能「每一步都去最近的未访问城市」**：还在这张矩阵上，从 0 出发最近的是 3（5）；
到了 3，未访问的只剩 1（10）和 2（9），于是去 2；剩下 1，再接 10 和 10，
总共 5 + 9 + 10 + 10 = 34。更短的走法是把那条 5 留到最后：0 → 2（6）→ 1（10）→ 3（10）→ 0（5），31。
贪心在 3 这里选了 2（9，比 1 的 10 便宜 1），代价是 0 只能和 1 配（10），
而最优解让 0 和 2 配只要 6 —— 省下的 1 换来了多花的 4。

两个边界：

- `n == 1` 时答案是 0（不用出发）。少了这一行，`min(... for i in range(1, 1))` 对空序列取值会直接抛异常。
- `n` 不能大。状态数是 $2^n \cdot n$：20 个城市约 2100 万格、近一亿次转移，
  Python 要按分钟算，`dp` 表本身也要上百 MB。TSP 是 NP-hard（Nondeterministic Polynomial，非确定性多项式），没有多项式的精确算法，
  规模再往上只能退到近似解（最近邻、2-opt 这类启发式）。

LeetCode 上没有 TSP 原题，最接近的两道是
[943. 最短超级串](https://leetcode.cn/problems/find-the-shortest-superstring/)（把字符串当城市、重叠长度当边权）
和 [847. 访问所有节点的最短路径](https://leetcode.cn/problems/shortest-path-visiting-all-nodes/)（允许重复访问、不用回起点）；
仓库里 [华为机试 P5456](../problems/codefun2000/huawei-non-ai/P5456.md) 是它的换皮题。

### 二进制计数的递推（LeetCode 338）

[338. 比特位计数](../problems/leetcode/0338_counting_bits.md)

这是理解「位运算状态」的轻量入口：`i` 的二进制 1 的个数 = `i // 2` 的个数 + 最低位是否为 1，状态转移只用到一个更小的数。

```python
def count_bits(n):
    dp = [0] * (n + 1)               # dp[i]：i 的二进制里 1 的个数
    for i in range(1, n + 1):
        # i>>1 是去掉最低位，i&1 是最低位是否为 1
        dp[i] = dp[i >> 1] + (i & 1)
    return dp                        # 题目要整张表 0..n
```

### 同一模型的另一种长相：`dp[mask]` 加子集枚举

TSP 的 `mask` 旁边必须挂一个「最后停在哪」，因为每一步的代价取决于上一站。
也有题目只问「这个集合能办成多少事」，状态就是一个 `dp[mask]`；
如果转移是「把集合拆成两半」，还要枚举 `mask` 的子集：

```python
sub = mask                          # 从 mask 本身开始，枚举它的非空子集
while sub:
    # 用 sub 这一组，剩下的交给 dp[mask ^ sub]
    # sub-1 再与 mask 相与，就跳到下一个子集；sub 减到 0 时结束
    sub = (sub - 1) & mask
```

每个 `mask` 要过一遍它的全部子集，总次数是 $3^n$，不是 TSP 那种 $2^n \cdot n$。

[饼干分配（一个孩子可拿多块）](../problems/misc/cg_cookie_allocation.md) 就是这一种：
`f[mask]` 表示用 `mask` 里的饼干最多能满足几个孩子，
转移时枚举 `mask` 的非空子集，当作下一个孩子的口粮。

## 空间优化：什么时候能压，怎么压

| 原状态 | 依赖 | 优化方式 |
| --- | --- | --- |
| `dp[i]` | `dp[i-1]`, `dp[i-2]` | 两个滚动变量 |
| `dp[i][j]` | 上一行 + 本行左边 | 一维数组，正序 |
| `dp[i][j]` | 上一行同列 + 本行左边 + 左上角 | 一维数组 + `prev` 临时变量，正序 |
| 0-1 背包 `dp[i][c]` | 上一行 `dp[i-1][c]`、`dp[i-1][c-w]` | 一维数组，**容量倒序** |
| 完全背包 `dp[i][c]` | 本行 `dp[i][c-w]` | 一维数组，**容量正序** |
| 区间 DP `dp[i][j]` | 若干更短区间 | 一般不能压成一维 |

**判断方法：** 画出二维表格，看计算当前格子需要哪些格子。

- 只需要「上一行」→ 可以只留一行；
- 需要「上一行 + 本行左边」→ 一行 + 正序；
- 需要「上一行 + 左上角」→ 一行 + 一个临时变量；
- 需要「多行之前」→ 不能压缩。

## 初始化的几种口径

| 问题类型 | 初始值 | 例子 |
| --- | --- | --- |
| 求最大值 | 负无穷或 0（取决于是否允许空方案） | 打家劫舍 `dp[0]=0` |
| 求最小值 | 正无穷 | 零钱兑换 `INF = amount+1` |
| 求方案数 | `dp[0] = 1`，其余 0 | 目标和、零钱兑换 II |
| 求可行性 | `dp[0] = True`，其余 False | 分割等和子集 |

「恰好」与「至多」也会影响初始化：

- **恰好**凑出 `c`：只有 `dp[0]` 合法，其余为无穷/0；
- **至多**使用 `c`：所有 `dp[c]` 都合法，初始化为 0。

## 复杂度分析

| 模型 | 时间复杂度 | 空间复杂度 | 典型题 |
| --- | --- | --- | --- |
| 一维线性 DP | O(n) | O(1) ~ O(n) | 爬楼梯、打家劫舍 |
| 二维线性 DP | O(n²) | O(n) ~ O(n²) | LIS（O(n²) 做法）、编辑距离 |
| 网格 DP | O(m × n) | O(n) ~ O(m × n) | 不同路径、最小路径和 |
| 0-1 背包 | O(n × cap) | O(cap) | 分割等和子集、目标和 |
| 完全背包 | O(n × cap) | O(cap) | 零钱兑换、完全平方数 |
| 序列 DP（LCS） | O(m × n) | O(n) ~ O(m × n) | 最长公共子序列、编辑距离 |
| 区间 DP | O(n³) | O(n²) | 戳气球、石子合并 |
| 树形 DP | O(n) | O(h) | 打家劫舍 III |
| 状态压缩 DP（TSP 型） | O(2^n × n²) | O(2^n × n) | 旅行商、最短超级串 |
| 状态压缩 DP（子集枚举型） | O(3^n) | O(2^n) | [饼干分配](../problems/misc/cg_cookie_allocation.md)、集合覆盖 |

## 易错点

- ❌ **状态定义含糊**：「前 i 个」和「以 i 结尾」混用，转移必然写错。写代码前先用一句话写清 `dp[i]` 的含义。
- ❌ **初始化不满足转移方程**：`dp[0]` 随手写 0，导致计数题全部少算。计数题通常 `dp[0] = 1`。
- ❌ **遍历顺序错**：二维 DP 要保证依赖的格子先算。回文子串的 `i` 必须倒序，区间 DP 必须按长度。
- ❌ **0-1 背包容量正序**：同一件物品被重复使用，答案偏大却不一定报错。
- ❌ **只维护最大值**：遇到负数乘法（152）或减法时，最小值的状态同样重要。
- ❌ **答案取错位置**：LIS 取 `max(dp)`，不是 `dp[-1]`；有些题答案是 `dp[0][n-1]`，不是 `dp[n-1][n-1]`。
- ❌ **下标偏移**：字符串 DP 里 `dp[i][j]` 对应 `s[i-1]`、`t[j-1]`，写反会越界。
- ❌ **`float('inf')` 参与加法**：`inf + 1` 仍是 `inf`，判断「不可达」时要小心；用 `amount + 1` 这类有限哨兵更稳。
- ❌ **记忆化参数不可哈希**：`list` 不能当 `@cache` 的参数，先转成 `tuple`。
- ❌ **递归太深**：记忆化搜索的递归深度等于状态链长度，超过 1000 会栈溢出，改写成递推。

## 相关题目

**入门：**

- [70. 爬楼梯](../problems/leetcode/0070_climbing_stairs.md)
- [198. 打家劫舍](../problems/leetcode/0198_house_robber.md)
- [62. 不同路径](../problems/leetcode/0062_unique_paths.md)
- [64. 最小路径和](../problems/leetcode/0064_minimum_path_sum.md)
- [118. 杨辉三角](../problems/leetcode/0118_pascals_triangle.md)

**线性与序列：**

- [300. 最长递增子序列](../problems/leetcode/0300_longest_increasing_subsequence.md)
- [152. 乘积最大子数组](../problems/leetcode/0152_maximum_product_subarray.md)
- [72. 编辑距离](../problems/leetcode/0072_edit_distance.md)
- [5. 最长回文子串](../problems/leetcode/0005_longest_palindromic_substring.md)
- [647. 回文子串](../problems/leetcode/0647_palindromic_substrings.md)
- [139. 单词拆分](../problems/leetcode/0139_word_break.md)
- [1143. 最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence/)

**背包：**

- [416. 分割等和子集](../problems/leetcode/0416_partition_equal_subset_sum.md)
- [494. 目标和](../problems/leetcode/0494_target_sum.md)
- [322. 零钱兑换](../problems/leetcode/0322_coin_change.md)
- [279. 完全平方数](../problems/leetcode/0279_perfect_squares.md)
- [518. 零钱兑换 II](https://leetcode.cn/problems/coin-change-ii/)
- [377. 组合总和 Ⅳ](https://leetcode.cn/problems/combination-sum-iv/)

**进阶：**

- [312. 戳气球](../problems/leetcode/0312_burst_balloons.md)
- [337. 打家劫舍 III](../problems/leetcode/0337_house_robber_iii.md)
- [309. 买卖股票的最佳时机含冷冻期](../problems/leetcode/0309_best_time_to_buy_and_sell_stock_with_cooldown.md)
- [121. 买卖股票的最佳时机](../problems/leetcode/0121_best_time_to_buy_and_sell_stock.md)
- [338. 比特位计数](../problems/leetcode/0338_counting_bits.md)
- [96. 不同的二叉搜索树](../problems/leetcode/0096_unique_binary_search_trees.md)

## 相关模式

- [递归](recursion.md)：记忆化搜索是递归 + 缓存。
- [DFS（Depth-First Search，深度优先搜索）模式](dfs.md)：树形 DP 的后序汇总。
- [贪心](greedy.md)：与 DP 的分界、为什么有些题不能贪心。
- [回溯](backtracking.md)：枚举所有方案，与「只求最优值」的 DP 相对。
- [字符串](../data-structures/string.md)、[数组](../data-structures/array.md)。

## 算法可视化

下面有三个播放器，分别对应一维 DP、一维背包和二维 DP。

**爬楼梯**：输入是一个整数（例如 `8`）。`dp[i]` 一行排开，每一格只从左边两格取值。把台阶数调大，能看到表格从头到尾被填满；
再对照文档里的「滚动变量」写法，思考为什么只留两个数也能得到同一个答案。

**0-1 背包**：输入格式是 `n;cap`（例如 `4;5`），物品是 `1..n`（重量 = 价值）。注意容量是从大到小枚举的：
计算 `dp[c]` 时，`dp[c-w]` 还没有被当前物品更新过，所以每件物品最多用一次。
如果把枚举方向改成从小到大，同一个物品会被重复放入 —— 这就是完全背包。

**LCS 表**：输入格式是 `a;b`（例如 `abcde;ace`）。行是 `a` 的前缀，列是 `b` 的前缀。字符相同时取左上角 + 1，不同时取上方和左方的较大值。
沿着表格的「来源方向」往回走，就能还原出一条具体的公共子序列。
