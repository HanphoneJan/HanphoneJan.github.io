---
title: 169. 多数元素
platform: LeetCode
difficulty: Easy
id: 169
url: https://leetcode.cn/problems/majority-element/
tags:
  - 数组
  - 哈希表
  - 分治
  - 计数
  - 排序
  - Boyer-Moore 投票算法
topics: []
patterns:
  - ../../patterns/greedy.md
  - ../../patterns/hash_map.md
  - ../../patterns/recursion.md
  - ../../patterns/sorting.md
date_added: 2026-04-03
date_reviewed: []
---

# 0169. 多数元素

## 题目描述

给定一个大小为 `n` 的数组 `nums`，返回其中的多数元素。多数元素是指在数组中出现次数 **大于** `⌊ n/2 ⌋` 的元素。

你可以假设数组是非空的，并且给定的数组总是存在多数元素。

## 示例

**示例 1：**
```
输入：nums = [3,2,3]
输出：3
```

**示例 2：**
```
输入：nums = [2,2,1,1,1,2,2]
输出：2
```

---

## 解题思路

### 问题分析

要找出出现次数超过一半的元素。这意味着：如果把这个元素的所有出现和其他元素两两配对抵消，它最后一定会剩下。

### 解法一：哈希表计数

用哈希表统计每个数字出现次数：

```python
from collections import Counter

# 一次遍历把「元素 -> 出现次数」记进哈希表，再挑出次数超过一半的那个
def majorityElement(nums):
    cnt = Counter(nums)
    # Counter 已经帮我们合并了相同元素，这里只需逐个检查不同的值
    for k, v in cnt.items():
        # 必须严格大于 ⌊n/2⌋ 才算多数元素
        if v > len(nums) // 2:
            return k
```

- 时间复杂度：`O(n)`
- 空间复杂度：`O(n)`

### 解法二：排序

排序后，中间位置 `n // 2` 的元素一定是多数元素：

```python
# 排序会让相同的元素挤在一起，多数元素必然覆盖数组的中位位置
def majorityElement(nums):
    # 原地升序排序，不额外申请数组
    nums.sort()
    # 出现次数超过一半，无论它从哪一侧开始，下标 n//2 一定落在它内部
    return nums[len(nums) // 2]
```

- 时间复杂度：`O(n log n)`
- 空间复杂度：`O(1)` 或 `O(log n)`

### 解法三：Boyer-Moore 投票算法

核心理念：把不同的两两抵消，最后剩下的就是多数元素。

算法步骤：
1. 维护候选者 `candidate` 和计数器 `count`
2. 遍历数组：
   - `count == 0` 时，当前元素成为新的 `candidate`
   - 当前元素 == `candidate` 时，`count += 1`
   - 否则 `count -= 1`
3. 最后 `candidate` 就是答案

为什么正确？因为多数元素出现次数 > n/2，即使和其他所有元素抵消，它仍会幸存。

完整实现见「完整代码实现」：`candidate` 存候选值，`count` 存它还剩下的票数。

- 时间复杂度：`O(n)`
- 空间复杂度：`O(1)`

---

## 完整代码实现

```python
from typing import List

class Solution:
    """
    169. 多数元素 - Boyer-Moore 投票算法

    核心思想：
    把不同的元素两两抵消，最后剩下的就是出现次数超过一半的多数元素。

    时间复杂度：O(n)
    空间复杂度：O(1)
    """

    def majorityElement(self, nums: List[int]) -> int:
        candidate = nums[0]
        count = 0

        for num in nums:
            if count == 0:
                candidate = num
            if num == candidate:
                count += 1
            else:
                count -= 1

        return candidate
```

---

## 示例推演

以 `nums = [2, 2, 1, 1, 1, 2, 2]` 为例：

| 元素 | count 前 | candidate | count 后 |
|------|---------|-----------|---------|
| 2 | 0 | 2 | 1 |
| 2 | 1 | 2 | 2 |
| 1 | 2 | 2 | 1 |
| 1 | 1 | 2 | 0 |
| 1 | 0 | 1 | 1 |
| 2 | 1 | 1 | 0 |
| 2 | 0 | 2 | 1 |

最终 `candidate = 2`。

表里的 `cand` 和 `count` 换成格子看就是下面五个关键帧：橙是本帧读的格，蓝是还记在 `count` 里的票，灰是已经两两抵消掉的。

![169 示例 2 的 5 个关键帧：count 从 1 涨到 2、被两个 1 抵到 0，1 短暂上任又被 2 抵掉，最后 2 以 count=1 熬到底](/diagrams/169-majority-element.png)

所以换人只看 `count` 是否为 0：只要手里还有票，差距就还没抹平，这时候换人会把真正的多数提前丢掉。

从抵消的角度理解：
- 2, 2, 1, 1 互相抵消
- 剩余 1, 2, 2
- 1 和一个 2 抵消
- 剩余 2

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 哈希表 | O(n) | O(n) | 直观但空间占用大 |
| 排序 | O(n log n) | O(1) | 时间比线性解慢 |
| 投票算法（最优） | O(n) | O(1) | 抵消不同元素，剩下的就是多数 |

---

## 易错点总结

1. **`count == 0` 时要让下一个元素接任**：`if count == 0: candidate = num` 不能省。漏掉它，`count` 会一路减成负数，`candidate` 再也没机会换人；例如 `[1,2,2]` 会返回 `1`，而正确答案是 `2`。

---

## 扩展思考

### 如果要求找出所有出现次数 > n/3 的元素？

这是 [229. 多数元素 II](https://leetcode.cn/problems/majority-element-ii/)，需要维护两个候选者。

### 投票算法的本质

这是一种**消去法**。只要某个元素的出现次数严格超过一半，它就是不可被完全抵消的。

## 相关题目

- [229. 多数元素 II](https://leetcode.cn/problems/majority-element-ii/)
- [53. 最大子数组和](https://leetcode.cn/problems/maximum-subarray/)
