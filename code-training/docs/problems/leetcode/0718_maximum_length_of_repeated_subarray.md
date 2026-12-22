---
title: 718. 最长重复子数组
platform: LeetCode
difficulty: Medium
id: 718
url: https://leetcode.cn/problems/maximum-length-of-repeated-subarray/
tags:
  - 数组
  - 动态规划
  - 最长公共子串
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
date_added: 2026-12-22
date_reviewed: []
---

# 718. 最长重复子数组

## 题目描述

给两个整数数组 `nums1` 和 `nums2`，返回两个数组中公共的、长度最长的子数组的长度。子数组要求元素连续。

**提示：**

- `1 <= nums1.length, nums2.length <= 1000`
- `0 <= nums1[i], nums2[i] <= 100`

## 示例

### 示例 1

**输入：** nums1 = [1,2,3,2,1], nums2 = [3,2,1,4,7]

**输出：** 3

**解释：** 长度最长的公共子数组是 `[3,2,1]`。

### 示例 2

**输入：** nums1 = [0,0,0,0,0], nums2 = [0,0,0,0,0]

**输出：** 5

## 解题思路

### 这题要走哪条路

这题和 1143「最长公共子序列」只差一个词：这里要的是**连续**子数组。连续性决定了两件事：末尾元素相同时，可以接上前面已经匹配的那一段；末尾元素不同时，这一段立刻断掉，长度归零，不能像子序列那样跳到别的位置。于是状态定义成「以两个当前位置结尾的公共子数组长度」，按二维 DP（Dynamic Programming，动态规划）的表格递推，答案是全表最大值。

### 二维 DP：末尾相等就接左上角

设 `dp[i][j]` 表示以 `nums1[i-1]` 和 `nums2[j-1]` 结尾的最长公共子数组长度。表格多开一行一列，让 `dp[0][*]` 和 `dp[*][0]` 默认为 0，表示空数组没有公共部分，这样下标从 1 开始就不用单独处理边界。

比较 `nums1[i-1]` 和 `nums2[j-1]`：

- 相等：这两个元素可以作为同一段公共子数组的末尾，前面还可以接上以 `nums1[i-2]` 和 `nums2[j-2]` 结尾的那一段，即左上角：

$$
dp[i][j] = dp[i-1][j-1] + 1
$$

- 不相等：任何以这两个位置结尾的公共子数组都要求末尾元素相同，所以长度只能是 0。

最终答案是所有 `dp[i][j]` 的最大值，而不一定是右下角，因为最长的那一段可能在任意位置结束。

```python
n, m = len(nums1), len(nums2)
# 多开一行一列 0 边界，dp[i+1][j+1] 对应 nums1[i] 与 nums2[j]
dp = [[0] * (m + 1) for _ in range(n + 1)]
ans = 0

for i in range(n):
    for j in range(m):
        if nums1[i] == nums2[j]:
            dp[i + 1][j + 1] = dp[i][j] + 1   # 接上左上角的公共段
            ans = max(ans, dp[i + 1][j + 1])  # 更新全局最大长度

return ans
```

### 滚动数组：把二维压成一行

计算 `dp[i+1][j+1]` 只用到上一行同列的 `dp[i][j]`（也就是左上角），所以二维表可以压成一行 `dp[j]`。更新 `dp[j]` 时，它覆盖前存的是上一行的值；为了不提前覆盖后面还要用的左上角，内层 `j` 必须**从右往左**枚举：

- `dp[j]` 在更新 `dp[j+1]` 之前还是上一行的状态，正好当作左上角；
- 如果从左往右更新，`dp[j]` 已经被当前行改写，再拿它去加 1 就会把当前行的重复段错误地接长。

```python
m = len(nums2)
dp = [0] * (m + 1)          # dp[j] 对应二维表的 dp[i][j]
ans = 0

for x in nums1:
    # 从右往左，保证 dp[j] 还是上一行的值（左上角）
    for j in range(m - 1, -1, -1):
        if x == nums2[j]:
            dp[j + 1] = dp[j] + 1
            ans = max(ans, dp[j + 1])
        else:
            dp[j + 1] = 0   # 当前元素不同，连续段断开

return ans
```

### 推演：示例 1 的二维表

`nums1 = [1,2,3,2,1]`，`nums2 = [3,2,1,4,7]`。行对应 `nums1` 的元素，列对应 `nums2` 的元素，表里填 `dp[i][j]`（已带一行一列 0 边界后的有效部分）：

| `nums1` \ `nums2` | 3 | 2 | 1 | 4 | 7 |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 0 | 0 |
| 2 | 0 | 1 | 0 | 0 | 0 |
| 3 | 1 | 0 | 0 | 0 | 0 |
| 2 | 0 | 2 | 0 | 0 | 0 |
| 1 | 0 | 0 | 3 | 0 | 0 |

看最下面一行 `nums1` 的 `1` 与 `nums2` 的 `1`（第 3 列）：它们相等，左上角是上一行第 2 列的 2，所以这里填 `2 + 1 = 3`。其余相等位置同理，最长长度是 3，对应公共子数组 `[3,2,1]`。

示例 2 两个数组全是 0，对角线一路累加，最长长度达到 5。

## 完整代码实现

```python
from typing import List

class Solution:
    def findLength(self, nums1: List[int], nums2: List[int]) -> int:
        """
        718. 最长重复子数组 - 二维动态规划

        dp[i][j] 表示以 nums1[i - 1] 和 nums2[j - 1] 结尾的最长公共子数组长度。
        两个末尾元素相等时接在左上角后面，dp[i][j] = dp[i - 1][j - 1] + 1；
        不相等时长度为 0（子数组必须连续，不能跳过当前元素）。

        时间复杂度：O(n * m)
        空间复杂度：O(n * m)
        """
        n, m = len(nums1), len(nums2)
        # 多开一行一列作为哨兵，dp[0][*] 和 dp[*][0] 默认为 0
        dp = [[0] * (m + 1) for _ in range(n + 1)]
        ans = 0

        for i in range(n):
            for j in range(m):
                if nums1[i] == nums2[j]:
                    # 当前元素相同，接在各自前一位的公共子数组后面
                    dp[i + 1][j + 1] = dp[i][j] + 1
                    ans = max(ans, dp[i + 1][j + 1])
                # 不相同则保持 0，表示以这两个位置结尾没有公共子数组

        return ans
```

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| ---- | ---------- | ---------- | ---- |
| 二维 DP | O(n × m) | O(n × m) | 转移最直观，答案取全表最大值 |
| 滚动数组（最优） | O(n × m) | O(m) | 内层从右往左枚举，只保留一行 |

> 若把较短的数组作为 `nums2`，滚动数组的空间可以进一步写成 $O(\min(n, m))$。

## 扩展思考

- 把「不相等」时的 `dp[i][j]` 从 0 换成 `max(dp[i-1][j], dp[i][j-1])`，就变成 1143 的最长公共**子序列**：子序列允许跳过元素，所以不匹配时可以把上边或左边的答案继承下来；子数组不允许跳过，只能归零。
- 还可以用「固定一个数组，枚举对齐偏移量比较连续相等段」做到 $O((n+m)\min(n,m))$ 时间、$O(1)$ 额外空间，或者用滚动哈希加二分做到 $O((n+m)\log\min(n,m))$，但本题 $n, m \le 1000$，二维 DP 已经足够。

## 相关题目

- [1143. 最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence/)
- [718. 最长重复子数组](https://leetcode.cn/problems/maximum-length-of-repeated-subarray/)
- [300. 最长递增子序列](https://leetcode.cn/problems/longest-increasing-subsequence/)
