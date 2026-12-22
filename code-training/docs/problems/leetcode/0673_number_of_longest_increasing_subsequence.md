---
title: 673. 最长递增子序列的个数
platform: LeetCode
difficulty: Medium
id: 673
url: https://leetcode.cn/problems/number-of-longest-increasing-subsequence/
tags:
  - 数组
  - 动态规划
  - 最长上升子序列
  - 树状数组
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
date_added: 2026-12-22
date_reviewed: []
---

# 673. 最长递增子序列的个数

## 题目描述

给定一个未排序的整数数组 `nums`，返回最长递增子序列的个数。

注意这个数列必须是严格递增的。

**提示：**

- `1 <= nums.length <= 2000`
- `-10^6 <= nums[i] <= 10^6`

## 示例

### 示例 1

**输入：** nums = [1,3,5,4,7]

**输出：** 2

**解释：** 有两个最长递增子序列，分别是 `[1, 3, 4, 7]` 和 `[1, 3, 5, 7]`。

### 示例 2

**输入：** nums = [2,2,2,2,2]

**输出：** 5

**解释：** 最长递增子序列的长度是 1，每个位置单独构成长度 1 的序列，共 5 个。

## 解题思路

### 这题要走哪条路

先回忆 300 题求最长递增子序列（Longest Increasing Subsequence，LIS）长度的做法：`length[i]` 记录以 `nums[i]` 结尾的最长长度。这题多问了一件事——这样的子序列有多少个——所以给每个结尾再配一个计数 `count[i]`，用序列 DP（Dynamic Programming，动态规划）把长度和个数一起转移。`n <= 2000`，`O(n^2)` 的双重循环足够；后面再给一个用树状数组把查询压到 `O(log n)` 的写法。

### 解法一：序列 DP——长度和个数一起转移

设：

- `length[i]` 为以 `nums[i]` 结尾的最长严格递增子序列的长度；
- `count[i]` 为以 `nums[i]` 结尾、且长度恰好等于 `length[i]` 的递增子序列个数。

每个元素自己就是一条长度为 1 的递增子序列，所以初始 `length[i] = count[i] = 1`。

枚举 `j < i`，只有 `nums[j] < nums[i]` 时，`nums[i]` 才能接在 `nums[j]` 后面：

- 如果 `length[j] + 1 > length[i]`：找到了一条更长的序列。之前所有以 `i` 结尾的序列都变短了，不再计入最长，于是 `length[i]` 更新为 `length[j] + 1`，`count[i]` **重置**为 `count[j]`；
- 如果 `length[j] + 1 == length[i]`：长度一样长，说明 `j` 是另一条合法前缀。每个以 `j` 结尾的最优序列接上 `nums[i]` 都得到一条新序列，`count[i]` **累加** `count[j]`；
- 如果 `length[j] + 1 < length[i]`：接上之后不如当前最优，不贡献方案。

为什么计数可以直接相加？因为不同 `j` 对应的前缀结尾下标不同，接出来的子序列在「倒数第二个位置」上就不同，天然互不重复。

```python
n = len(nums)
# length[i]：以 nums[i] 结尾的最长长度；count[i]：对应的方案数
length = [1] * n
count = [1] * n

for i in range(n):
    for j in range(i):
        if nums[j] < nums[i]:
            candidate = length[j] + 1      # 从 j 接上 nums[i] 后的候选长度
            if candidate > length[i]:
                length[i] = candidate      # 更长的出现了，更新长度
                count[i] = count[j]        # 旧方案全部作废，重置为 j 的方案数
            elif candidate == length[i]:
                count[i] += count[j]       # 同样长，累加不同前缀的方案

max_len = max(length)
return sum(count[i] for i in range(n) if length[i] == max_len)
```

全局最长长度可能出现在多个不同的结尾 `i` 上，它们对应的子序列最后一个元素下标不同，也是互不重复的，所以要按 `length[i] == max_len` 把所有 `count[i]` 加起来。

### 解法二：树状数组维护（长度，个数）

`O(n^2)` 在 `n = 2000` 时完全够用。如果把 `n` 提到 `10^5`，就需要像 LIS 的二分那样快速找到「值小于 `nums[i]` 的位置中，最长长度是多少、有多少个」。区别在于：二分的 `tails` 数组只能存长度，丢掉了方案数，所以这里改用树状数组，每个节点存一个二元组 `(长度, 个数)`。

先把 `nums` 排序去重做离散化，把原值映射成 `1..m` 的排名。遍历 `nums` 时对当前值 `x`：

1. 查询排名 `rank[x] - 1` 的前缀，得到所有严格小于 `x` 的数里最长的长度 `best_len` 和对应个数 `best_cnt`；
2. 当前以 `x` 结尾的最长长度是 `best_len + 1`；若 `best_len == 0`（前面没有更小的数），个数为 1，否则个数为 `best_cnt`；
3. 把 `(cur_len, cur_cnt)` 更新到排名 `rank[x]` 的位置。

合并两个二元组时，长度更大的胜出；长度相等时个数相加。查询严格小于 `x` 用 `rank[x] - 1`，正好对应 `nums[j] < nums[i]` 的严格上升条件。

```python
# 离散化：把原值映射到 1..m 的排名，只保留相对大小
vals = sorted(set(nums))
rank = {v: i + 1 for i, v in enumerate(vals)}
m = len(vals)
tree_len = [0] * (m + 1)
tree_cnt = [0] * (m + 1)

def query(r):
    best_len = best_cnt = 0
    while r > 0:
        if tree_len[r] > best_len:
            best_len, best_cnt = tree_len[r], tree_cnt[r]  # 更长则替换
        elif tree_len[r] == best_len:
            best_cnt += tree_cnt[r]                       # 同样长则累加方案数
        r -= r & -r                                       # 跳到前一个树状数组节点
    return best_len, best_cnt

def update(pos, length, cnt):
    while pos <= m:
        if length > tree_len[pos]:
            tree_len[pos], tree_cnt[pos] = length, cnt    # 覆盖为更优解
        elif length == tree_len[pos]:
            tree_cnt[pos] += cnt                          # 同样长则累计方案数
        pos += pos & -pos                                 # 向上走到覆盖它的父节点

for x in nums:
    r = rank[x]
    best_len, best_cnt = query(r - 1)   # 只查严格小于 x 的数
    cur_cnt = best_cnt if best_len > 0 else 1
    update(r, best_len + 1, cur_cnt)    # 把以 x 结尾的最优解写入树状数组

return query(m)[1]
```

### 推演：示例 1 的 `[1,3,5,4,7]`

按解法一逐位计算，表里每一行是处理完 `nums[i]` 后的状态：

| `i` | `nums[i]` | 可接的前驱 `j` | `length[i]` | `count[i]` |
| --- | --- | --- | --- | --- |
| 0 | 1 | 无 | 1 | 1 |
| 1 | 3 | 0（长度 1） | 2 | 1 |
| 2 | 5 | 1（长度 2） | 3 | 1 |
| 3 | 4 | 0（长度 1）、1（长度 2） | 3 | 1 |
| 4 | 7 | 0（1）、1（2）、2（3）、3（3） | 4 | 2 |

处理 `i = 4` 时，`j = 2` 给出长度 4、个数 1；`j = 3` 同样给出长度 4，累加 `count[3] = 1`，所以 `count[4] = 2`。全局最长长度是 4，只有 `i = 4` 达到它，答案是 2，分别来自 `1→3→5→7` 和 `1→3→4→7`。

示例 2 的 `[2,2,2,2,2]` 里没有 `nums[j] < nums[i]` 的前驱，所有 `length[i]` 都停在 1、`count[i]` 都停在 1；全局最长长度 1 在每个位置都出现，加起来是 5。

## 完整代码实现

### 解法一：序列 DP

```python
from typing import List

class Solution:
    def findNumberOfLIS(self, nums: List[int]) -> int:
        """
        673. 最长递增子序列的个数 - 序列 DP

        length[i]：以 nums[i] 结尾的最长严格递增子序列的长度。
        count[i]：以 nums[i] 结尾的最长严格递增子序列的个数。

        对每个 j < i 且 nums[j] < nums[i]：
        - length[j] + 1 > length[i]：找到更长的序列，长度更新，个数重置为 count[j]。
        - length[j] + 1 == length[i]：同样长，把 count[j] 累加进来。

        时间复杂度：O(n^2)
        空间复杂度：O(n)
        """
        n = len(nums)
        # 每个元素单独构成长度 1 的子序列，初始个数为 1
        length = [1] * n
        count = [1] * n

        for i in range(n):
            for j in range(i):
                if nums[j] < nums[i]:
                    candidate = length[j] + 1
                    if candidate > length[i]:
                        # 更长的序列出现了，之前的方案都不再是最长，个数直接重置
                        length[i] = candidate
                        count[i] = count[j]
                    elif candidate == length[i]:
                        # 长度相同的前驱，各自贡献 count[j] 条不同下标的子序列
                        count[i] += count[j]

        max_len = max(length)
        # 全局最长长度可能在多个结尾出现，把这些结尾的方案数相加
        return sum(count[i] for i in range(n) if length[i] == max_len)
```

### 解法二：树状数组维护（长度，个数）

```python
from typing import List

class Solution:
    def findNumberOfLIS(self, nums: List[int]) -> int:
        # 离散化：只关心大小关系，把原值映射到 1..m 的排名
        vals = sorted(set(nums))
        rank = {v: i + 1 for i, v in enumerate(vals)}
        m = len(vals)
        tree_len = [0] * (m + 1)
        tree_cnt = [0] * (m + 1)

        def query(r):
            best_len = 0
            best_cnt = 0
            while r > 0:
                if tree_len[r] > best_len:
                    # 当前节点覆盖的区间里找到了更长解，直接替换
                    best_len = tree_len[r]
                    best_cnt = tree_cnt[r]
                elif tree_len[r] == best_len:
                    # 长度相同，方案数相加
                    best_cnt += tree_cnt[r]
                # 跳到前缀树状数组的前一个节点
                r -= r & -r
            return best_len, best_cnt

        def update(pos, length, cnt):
            while pos <= m:
                if length > tree_len[pos]:
                    # 新长度更长，覆盖节点记录
                    tree_len[pos] = length
                    tree_cnt[pos] = cnt
                elif length == tree_len[pos]:
                    # 同样长，累计方案数
                    tree_cnt[pos] += cnt
                pos += pos & -pos

        for x in nums:
            r = rank[x]
            # 严格小于 x，只能查排名 r - 1 的前缀
            best_len, best_cnt = query(r - 1)
            cur_len = best_len + 1
            cur_cnt = best_cnt if best_len > 0 else 1
            update(r, cur_len, cur_cnt)

        # 查询全体排名，得到全局最长长度及总个数
        return query(m)[1]
```

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| ---- | ---------- | ---------- | ---- |
| 解法一：序列 DP | O(n²) | O(n) | 每个 `i` 回看全部前缀，n = 2000 时约 200 万次 |
| 解法二：树状数组（最优） | O(n log n) | O(n) | 每个元素一次查询加一次更新，另有离散化排序 |

## 相关题目

- [300. 最长递增子序列](https://leetcode.cn/problems/longest-increasing-subsequence/)
- [354. 俄罗斯套娃信封问题](https://leetcode.cn/problems/russian-doll-envelopes/)
- [646. 最长数对链](https://leetcode.cn/problems/maximum-length-of-pair-chain/)
- [674. 最长连续递增序列](https://leetcode.cn/problems/longest-continuous-increasing-subsequence/)
