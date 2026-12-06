---
title: 153. 寻找旋转排序数组中的最小值
platform: LeetCode
difficulty: Medium
id: 153
url: https://leetcode.cn/problems/find-minimum-in-rotated-sorted-array/
tags:
  - 数组
  - 二分查找
topics: []
patterns:
  - ../../patterns/search.md
date_added: 2026-04-03
date_reviewed: []
---

# 0153. 寻找旋转排序数组中的最小值

## 题目描述

已知一个长度为 `n` 的数组，预先按照升序排列，经由 `1` 到 `n` 次 **旋转** 后，得到输入数组。例如，原数组 `nums = [0,1,2,4,5,6,7]` 在变化后可能得到：
- 若旋转 `4` 次，则可以得到 `[4,5,6,7,0,1,2]`
- 若旋转 `7` 次，则可以得到 `[0,1,2,4,5,6,7]`

**注意**，数组 `[a[0], a[1], a[2], ..., a[n-1]]` **旋转一次** 的结果为数组 `[a[n-1], a[0], a[1], a[2], ..., a[n-2]]` 。

给你一个元素值 **互不相同** 的数组 `nums` ，它原来是一个升序排列的数组，并按上述情形进行了多次旋转。请你找出并返回数组中的 **最小元素** 。

你必须设计一个时间复杂度为 `O(log n)` 的算法解决此问题。

## 示例

**示例 1：**
```
输入：nums = [3,4,5,1,2]
输出：1
解释：原数组为 [1,2,3,4,5] ，旋转 3 次得到输入数组。
```

**示例 2：**
```
输入：nums = [4,5,6,7,0,1,2]
输出：0
解释：原数组为 [0,1,2,4,5,6,7] ，旋转 4 次得到输入数组。
```

**示例 3：**
```
输入：nums = [11,13,15,17]
输出：11
解释：原数组为 [11,13,15,17] ，没有旋转。
```

---

## 解题思路

### 第一步：旋转数组的特性

旋转后的数组由两段升序子数组组成：
- 左半段：都大于等于 `nums[0]`（或首元素）
- 右半段：都小于等于 `nums[-1]`（或尾元素）

最小值就是右半段的第一个元素，也就是两段的分界点。

### 方法一：线性扫描（对比）

直接扫一遍取最小值。结果是对的，但题目要求 `O(log n)`，这个方法只能用来对照：

```python
def findMin(nums):
    return min(nums)
```

- 时间复杂度：`O(n)`
- 空间复杂度：`O(1)`

### 方法二：二分查找

因为数组部分有序，可以用二分查找定位最小值。

关键判断：比较 `nums[mid]` 和 `nums[right]`
- 如果 `nums[mid] > nums[right]`：最小值一定在 `mid` 右侧，`left = mid + 1`
- 如果 `nums[mid] < nums[right]`：最小值在 `mid` 左侧（包括 `mid`），`right = mid`

为什么和 `right` 比较？
- `nums[right]` 是当前区间的右端点。`nums[mid] > nums[right]` 说明 `mid` 还站在左段（值整体更大），分界点只能在 `mid` 右边；否则 `mid` 落在右段，最小值不会在 `mid` 右边。
- 和 `left` 比时，基准 `left` 自己也在移动，未旋转数组上根本没有分界点可找；`[1,2,3,4,5]` 会返回 `4` 而不是 `1`（易错点 3）。

循环条件用 `left < right`，最终 `left == right` 时就是答案。

完整实现见「完整代码实现」：`right = mid` 把 `mid` 留在区间里（它自己可能就是最小值），`left = mid + 1` 则把 `mid` 排除掉（它已经比右端大，不可能是最小值）。

---

## 完整代码实现

```python
from typing import List

class Solution:
    """
    153. 寻找旋转排序数组中的最小值 - 二分查找

    核心思想：
    旋转数组由两段升序子数组组成，最小值就是分界点。
    通过比较 mid 和 right 的元素，可以判断最小值在哪一半。

    时间复杂度：O(log n)
    空间复杂度：O(1)
    """

    def findMin(self, nums: List[int]) -> int:
        left, right = 0, len(nums) - 1

        while left < right:
            mid = (left + right) // 2
            if nums[mid] > nums[right]:
                # 最小值在 mid 右侧
                left = mid + 1
            else:
                # nums[mid] < nums[right]，最小值在 mid 左侧（含 mid）
                # 本题元素互不相同，不可能相等
                right = mid

        return nums[left]
```

---

## 示例推演

以 `nums = [4, 5, 6, 7, 0, 1, 2]` 为例：

**初始**：left = 0, right = 6

**第1轮**：mid = 3, `nums[3] = 7`
- `7 > nums[6] = 2`，最小值在右侧
- left = 4

**第2轮**：mid = 5, `nums[5] = 1`
- `1 < nums[6] = 2`，最小值在左侧（含 mid）
- right = 5

**第3轮**：left = 4, right = 5, mid = 4, `nums[4] = 0`
- `0 < nums[5] = 1`
- right = 4

循环结束，left = right = 4，答案 `nums[4] = 0`。

三轮回合画成图 —— 橙色是本轮的 `mid`，蓝色横线是当前区间，灰色是已经被排除的一半：

![寻找旋转排序数组中的最小值：与右端比较，三轮把区间从下标 0–6 收到下标 4](/diagrams/153-rotated-min.png)

每轮丢掉的半边都不含最小值：`nums[mid] > nums[right]` 说明 `mid` 还站在左段上，左段的值整体比右段大，分界点只能在右边。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 线性查找 | O(n) | O(1) | 扫描一遍取最小值 |
| 二分（最优） | O(log n) | O(1) | 与右端点比较决定收哪侧 |

---

## 易错点总结

1. **`right = mid` 必须配 `while left < right`**：写成 `left <= right` 且 `right = mid`，`left == right` 时会原地死循环。
2. **`left = mid + 1` 不能写成 `left = mid`**：`nums[mid] > nums[right]` 已排除 mid 是答案，少加 1 同样会死循环。
3. **比较对象要统一成 `nums[right]`**：把判断写成 `nums[mid] > nums[left]` 再 `left = mid + 1`，未旋转的 `[1,2,3,4,5]` 会收在错误的位置，返回 `4` 而不是最小值 `1`。`nums[left]` 会随着 `left` 一起移动，不能当作「最小值在哪边」的基准。

## 扩展思考

### 本题和 33 题的关系

[33. 搜索旋转排序数组](https://leetcode.cn/problems/search-in-rotated-sorted-array/) 是在旋转数组中查找特定元素，核心思路也是二分，但需要同时判断目标值在哪一半。

## 相关题目

- [33. 搜索旋转排序数组](https://leetcode.cn/problems/search-in-rotated-sorted-array/)
- [154. 寻找旋转排序数组中的最小值 II](https://leetcode.cn/problems/find-minimum-in-rotated-sorted-array-ii/)
- [81. 搜索旋转排序数组 II](https://leetcode.cn/problems/search-in-rotated-sorted-array-ii/)
