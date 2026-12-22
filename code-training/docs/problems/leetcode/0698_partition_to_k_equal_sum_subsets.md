---
title: 698. 划分为k个相等的子集
platform: LeetCode
difficulty: Medium
id: 698
url: https://leetcode.cn/problems/partition-to-k-equal-sum-subsets/
tags:
  - 数组
  - 动态规划
  - 状态压缩 DP
  - 子集枚举
  - 回溯
  - 位运算
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
  - ../../patterns/backtracking.md
date_added: 2026-12-22
date_reviewed: []
---

# 698. 划分为k个相等的子集

## 题目描述

给定一个整数数组 `nums` 和一个正整数 `k`，判断是否有可能把这个数组分成 `k` 个非空子集，使它们的和都相等。

**提示：**

- `1 <= k <= nums.length <= 16`
- `0 < nums[i] < 10000`

## 示例

### 示例 1

**输入：** nums = [4,3,2,3,5,2,1], k = 4

**输出：** true

**解释：** 可以分成 4 个子集 `(5)`、`(1,4)`、`(2,3)`、`(2,3)`，每个和都是 5。

### 示例 2

**输入：** nums = [1,2,3,4], k = 3

**输出：** false

**解释：** 总和 10 不能被 3 整除，无法分成 3 个和相等的子集。

## 解题思路

### 这题要走哪条路

先做两个必做的检查：总和必须能被 `k` 整除，每个子集的目标和固定为 $target = \frac{\sum nums}{k}$；同时任何单个元素都不能超过 `target`。之后问题变成「把 `n` 个球放进 `k` 个容量都为 `target` 的桶里，能不能全装下」。

`n <= 16` 是关键线索：子集总数只有 $2^n \le 65536$，可以用一个二进制 `mask` 表示「哪些球已经选过」，状态压缩 DP（Dynamic Programming，动态规划）能在 $O(n 2^n)$ 内解决；同一个问题也可以站在桶的视角做回溯，配上排序和对称性剪枝同样能过。两条路分别写清。

### 解法一：状态压缩 DP——`mask` 记录已选的球

把已经放进桶里的球记成一个 `mask`，第 `i` 位为 1 表示 `nums[i]` 已使用。因为每个球只选一次，且每装满一个桶就从 0 开始装下一个，所以 `mask` 对应的已选元素总和除以 `target` 的余数，正好就是**当前正在装的那个桶已经装了多少**。这个余数只由 `mask` 决定，不需要再单独开一维。

定义 `dp[mask]` 表示这个余数；若 `mask` 无法到达，记为 `-1`。初始一个球都没选，当前桶为空：

$$
dp[0] = 0
$$

从 `mask` 转移时枚举一个还没选过的 `nums[i]`。设当前桶已有 `remainder`：

- 如果 `remainder + nums[i] > target`，这个桶装不下，跳过；
- 否则把 `nums[i]` 选进来，新状态 `new_mask = mask | (1 << i)` 的余数是 `(remainder + nums[i]) % target`（刚好装满时余数归零，开始装下一个桶）。

枚举完所有状态后，看全部元素都选完的 `full_mask = (1 << n) - 1` 是否可达；由于总和是 `target` 的整数倍，可达就说明每个桶都恰好装满，余数必为 0。

```python
total = sum(nums)
if total % k != 0:
    return False                        # 总和不能均分
target = total // k
if max(nums) > target:
    return False                        # 单个元素超过目标，装不进任何桶

n = len(nums)
dp = [-1] * (1 << n)                    # -1 表示该子集不可达
dp[0] = 0                               # 还没选元素时当前组进度为 0

for mask in range(1 << n):
    remainder = dp[mask]
    if remainder == -1:
        continue                        # 不可达的子集跳过
    for i in range(n):
        if (mask >> i) & 1:
            continue                    # 第 i 位已置 1，说明已选过
        nxt = remainder + nums[i]
        if nxt > target:
            continue                    # 当前桶装不下
        new_mask = mask | (1 << i)
        if dp[new_mask] == -1:
            # 刚好装满就归零，否则把进度存进新状态
            dp[new_mask] = 0 if nxt == target else nxt

return dp[(1 << n) - 1] == 0
```

### 解法二：回溯——把球依次放进桶里，剪掉重复分支

换一个视角：直接开 `k` 个桶 `buckets` 记录每个桶当前的和，按顺序把 `nums[idx]` 放进某一个桶，放不下就换下一个桶，放完所有元素返回成功。朴素的 $O(k^n)$ 枚举会超时，加三条剪枝：

- 把 `nums` 从大到小排序，先放大数，更容易提前发现某个桶装不下；
- 当前桶放了 `x` 会超过 `target`，直接跳过；
- 对称性剪枝：如果第 `j` 个桶和第 `j-1` 个桶当前和相等，把 `x` 放进这两个桶得到的后续状态完全一样，只试一次；另外，如果 `x` 放进一个空桶后最终失败，就不必再尝试其他空桶，直接跳出循环。

```python
nums.sort(reverse=True)                 # 大数优先，更早触发溢出剪枝
buckets = [0] * k

def dfs(idx):
    if idx == len(nums):
        return True                     # 所有元素都放完了
    x = nums[idx]
    for j in range(k):
        if j > 0 and buckets[j] == buckets[j - 1]:
            continue                        # 两个桶当前和相同，只试一次
        if buckets[j] + x > target:
            continue                        # 放进去会溢出
        buckets[j] += x                     # 把 x 放进第 j 个桶
        if dfs(idx + 1):
            return True
        buckets[j] -= x                     # 回溯，撤销这次选择
        if buckets[j] == 0:
            break                           # 放进空桶都失败，其他空桶也一样
    return False

return dfs(0)
```

### 推演：示例 1 的有效划分

`nums = [4,3,2,3,5,2,1]`，总和 20，`k = 4`，所以 `target = 5`。按状态压缩 DP 走一条有效路径，`mask` 写成 7 位二进制（第 0 位在最右）：

| 选的元素 | 下标 `i` | `mask` | 当前桶进度 |
| --- | --- | --- | --- |
| 5 | 4 | `0010000` | 0（装满第一桶） |
| 4 | 0 | `0010001` | 4 |
| 1 | 6 | `1010001` | 0（4 + 1 装满） |
| 2 | 2 | `1010101` | 2 |
| 3 | 3 | `1011101` | 0（2 + 3 装满） |
| 2 | 5 | `1111101` | 2 |
| 3 | 1 | `1111111` | 0（2 + 3 装满） |

最后 `mask = 1111111`（即 `(1 << 7) - 1`）可达且余数为 0，返回 `True`。示例 2 总和 10 不能被 3 整除，在入口的 `total % k != 0` 处直接返回 `False`。

## 完整代码实现

### 解法一：状态压缩 DP

```python
from typing import List

class Solution:
    def canPartitionKSubsets(self, nums: List[int], k: int) -> bool:
        """
        698. 划分为k个相等的子集 - 状态压缩 DP

        n <= 16，用 mask 表示已经放进子集的元素。若 mask 可达，它对应的元素和
        对 target 取余就是当前正在拼的那一组已经凑出的和。
        dp[mask] 记录这个余数，-1 表示该 mask 不可达。

        时间复杂度：O(n * 2^n)
        空间复杂度：O(2^n)
        """
        total = sum(nums)
        if total % k != 0:
            # 总和不能均分成 k 份，直接不可能
            return False
        target = total // k
        if max(nums) > target:
            # 单个元素比目标还大，放不进任何一组
            return False

        n = len(nums)
        dp = [-1] * (1 << n)
        dp[0] = 0  # 一个元素都没选时，当前组进度为 0

        for mask in range(1 << n):
            remainder = dp[mask]
            if remainder == -1:
                # 这个子集凑不出来，跳过
                continue
            for i in range(n):
                if (mask >> i) & 1:
                    # 第 i 个数已经选过
                    continue
                nxt = remainder + nums[i]
                if nxt > target:
                    # 当前组放不下，不能选
                    continue
                new_mask = mask | (1 << i)
                if dp[new_mask] != -1:
                    # 同一个 new_mask 的余数只由元素和决定，已标记过就不必再写
                    continue
                # 刚好凑满一组就归零开启下一组，否则保留当前进度
                dp[new_mask] = 0 if nxt == target else nxt

        # 全部元素都选完时，若可达则总和是 target 的整数倍，余数必为 0
        return dp[(1 << n) - 1] == 0
```

### 解法二：回溯 + 剪枝

```python
from typing import List

class Solution:
    def canPartitionKSubsets(self, nums: List[int], k: int) -> bool:
        total = sum(nums)
        if total % k != 0:
            return False
        target = total // k

        # 从大到小放，大数优先暴露溢出，剪枝更早命中
        nums = sorted(nums, reverse=True)
        if nums[0] > target:
            return False

        buckets = [0] * k

        def dfs(idx: int) -> bool:
            if idx == len(nums):
                # 所有元素都已放入桶中，且过程中没有超过 target
                return True
            x = nums[idx]
            for j in range(k):
                if j > 0 and buckets[j] == buckets[j - 1]:
                    # 当前和相同的桶是对称的，跳过重复尝试
                    continue
                if buckets[j] + x > target:
                    # 第 j 个桶放不下 x
                    continue
                buckets[j] += x
                if dfs(idx + 1):
                    return True
                buckets[j] -= x
                if buckets[j] == 0:
                    # x 放进空桶都走不通，再换另一个空桶结果相同
                    break
            return False

        return dfs(0)
```

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| ---- | ---------- | ---------- | ---- |
| 解法一：状态压缩 DP（最优） | O(n × 2ⁿ) | O(2ⁿ) | 每个 `mask` 枚举 n 个元素，最坏约 100 万次转移 |
| 解法二：回溯 + 剪枝 | O(kⁿ)（最坏） | O(n + k) | 剪枝后实际很快，但最坏情况仍是指数级，输入极端时不如 DP 稳 |

## 相关题目

- [473. 火柴拼正方形](https://leetcode.cn/problems/matchsticks-to-square/)
- [416. 分割等和子集](https://leetcode.cn/problems/partition-equal-subset-sum/)
- [2305. 公平分发饼干](https://leetcode.cn/problems/fair-distribution-of-cookies/)
