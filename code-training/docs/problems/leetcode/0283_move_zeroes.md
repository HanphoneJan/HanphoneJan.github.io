---
title: 283. 移动零
platform: LeetCode
difficulty: Easy
id: 283
url: https://leetcode.cn/problems/move-zeroes/
tags:
  - 数组
  - 双指针
patterns:
  - ../../patterns/two_pointers.md
date_added: 2026-04-09
---

# 283. 移动零

## 题目描述

给定一个数组 `nums`，编写一个函数将所有 `0` 移动到数组的末尾，同时保持非零元素的相对顺序。

**请注意**，必须在不复制数组的情况下原地对数组进行操作。

**示例 1：**

```
输入: nums = [0,1,0,3,12]
输出: [1,3,12,0,0]
```

**示例 2：**

```
输入: nums = [0]
输出: [0]
```

**提示：**
- `1 <= nums.length <= 10^4`
- `-2^31 <= nums[i] <= 2^31 - 1`

**进阶：** 你能尽量减少完成的操作次数吗？

---

## 解题思路

### 第一步：理解问题本质

需要在原地修改数组，将非零元素移到前面，零移到后面，同时保持非零元素的相对顺序。

这是一个典型的数组分区问题，可以使用双指针解决。

### 方法一：额外数组（对比，不满足原地要求）

创建一个新数组，先复制所有非零元素，再填充零，最后复制回原数组。

```python
def moveZeroes_brute(nums):
    n = len(nums)
    # 借一个临时数组存结果，最后再整体倒回 nums
    result = []
    
    # 先复制非零元素
    # 按原顺序追加，非零元素之间的相对次序因此不会变
    for num in nums:
        if num != 0:
            result.append(num)
    
    # 再填充零
    # 缺几个就补几个 0，保证长度和原数组一致
    while len(result) < n:
        result.append(0)
    
    # 复制回原数组
    # 题目要求原地修改，只能逐位写回 nums
    for i in range(n):
        nums[i] = result[i]
```

**为什么不够好？**
- 使用了 O(n) 额外空间，不符合题目要求
- 需要多次遍历数组

### 方法二：两次遍历

第一遍将所有非零元素移到前面，第二遍将剩余位置填充为零。

```python
def moveZeroes_two_pass(nums):
    n = len(nums)
    # left 是下一个非零元素该落的位置，也等于已写入的非零个数
    left = 0
    
    # 第一遍：将非零元素移到前面
    # 用赋值而不是交换：i 扫过的旧值之后会被覆盖，不用保留
    for i in range(n):
        if nums[i] != 0:
            # 非零才写；零被跳过，相当于被后面的元素挤到了末尾
            nums[left] = nums[i]
            left += 1
    
    # 第二遍：填充零
    # left 之后都是多出来的空位，补 0 就能保持非零元素的顺序
    for i in range(left, n):
        nums[i] = 0
```

**复杂度分析：**
- 时间复杂度 O(n) - 两次遍历
- 空间复杂度 O(1) - 原地修改

### 方法三：快慢指针

使用两个指针，一次遍历完成：
- **慢指针**：指向下一个非零元素应该放置的位置
- **快指针**：遍历数组，寻找非零元素

当快指针找到非零元素时，与慢指针交换，然后慢指针前进。

完整实现见「完整代码实现」里的 `moveZeroes_two_pointers`：它只走一遍数组，非零元素原地前移，零被换到后面，不用第二遍补零。

---

## 完整代码实现

```python
from typing import List


class Solution:
    """
    283. 移动零 - 双指针解法

    核心思路：
    使用双指针将数组分为两部分：左边是非零元素，右边是零。

    两种写法：
    1. 两次遍历（当前实现）
    - 第一遍：统计零的个数
    - 第二遍：将所有非零元素移到前面
    - 第三遍：将剩余位置填充为零

    2. 一次遍历（快慢指针）
    - 慢指针指向当前可以放置非零元素的位置
    - 快指针遍历数组，遇到非零元素就与慢指针交换

    时间复杂度: O(n) - 遍历数组一次或两次
    空间复杂度: O(1) - 原地修改，只使用常数额外空间
    """

    def moveZeroes(self, nums: List[int]) -> None:
        """
        两次遍历法：先将非零元素前移，再填充零
        不返回任何值，直接修改输入数组
        """
        n = len(nums)
        # 统计零的个数
        count = 0
        for i in range(n):
            if nums[i] == 0:
                count += 1

        # 将所有非零元素移到数组前面
        left = 0  # 指向下一个可以放置非零元素的位置
        for i in range(n):
            if nums[i] != 0:
                nums[left] = nums[i]
                left += 1

        # 将剩余位置填充为零
        for i in range(n - count, n):
            nums[i] = 0

    def moveZeroes_two_pointers(self, nums: List[int]) -> None:
        """
        快慢指针法：一次遍历完成
        - 慢指针：指向下一个非零元素应该放置的位置
        - 快指针：遍历数组寻找非零元素
        """
        slow = 0  # 慢指针：指向下一个非零元素的位置
        for fast in range(len(nums)):
            if nums[fast] != 0:
                # 交换快慢指针指向的元素
                nums[slow], nums[fast] = nums[fast], nums[slow]
                slow += 1
```

---

## 示例推演

以 `nums = [0, 1, 0, 3, 12]` 为例：

下面用五个关键帧看两次遍历法，绿色是本帧写入的位置，蓝色是已经就位的非零：

![移动零五帧：非零依次搬到 left 位，i 走完后从 left 到末尾补零](/diagrams/283-move-zeroes.png)

`i` 只负责读、`left` 只负责写，所以非零的先后顺序不会被打乱，`left` 之后也就只剩等着补零的空位。

### 两次遍历法：

**第一遍（统计零）：**
```
nums = [0, 1, 0, 3, 12]
零的个数 count = 2
```

**第二遍（移动非零元素）：**
```
初始: left = 0
i=0: nums[0]=0, 跳过
i=1: nums[1]=1, nums[0]=1, left=1
i=2: nums[2]=0, 跳过
i=3: nums[3]=3, nums[1]=3, left=2
i=4: nums[4]=12, nums[2]=12, left=3

此时 nums = [1, 3, 12, 3, 12]
```

**第三遍（填充零）：**
```
从索引 n-count=3 到 n-1=4 填充零
nums[3] = 0
nums[4] = 0

最终结果: [1, 3, 12, 0, 0]
```

### 快慢指针法：

```
初始: slow = 0, nums = [0, 1, 0, 3, 12]

fast=0: nums[0]=0, 是零，不交换
        nums = [0, 1, 0, 3, 12], slow=0

fast=1: nums[1]=1, 非零，交换 nums[0] 和 nums[1]
        nums = [1, 0, 0, 3, 12], slow=1

fast=2: nums[2]=0, 是零，不交换
        nums = [1, 0, 0, 3, 12], slow=1

fast=3: nums[3]=3, 非零，交换 nums[1] 和 nums[3]
        nums = [1, 3, 0, 0, 12], slow=2

fast=4: nums[4]=12, 非零，交换 nums[2] 和 nums[4]
        nums = [1, 3, 12, 0, 0], slow=3

最终结果: [1, 3, 12, 0, 0]
```

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 操作次数 | 说明 |
|------|-----------|-----------|---------|------|
| 额外数组 | O(n) | O(n) | 3n | 先把非零元素抄进新数组，再补零 |
| 两次遍历 | O(n) | O(1) | 2n | 两次遍历数组 |
| 快慢指针（最优） | O(n) | O(1) | 一次遍历，非零元素原地前移 |

---

## 易错点总结

1. **一次遍历必须交换，不能直接赋值**：`nums[slow] = nums[fast]` 会把 `slow` 位置上待处理的零直接覆盖掉，末尾的零就补不回来。
2. **`slow` 只在交换后前移**：无交换也前移时，`slow` 会越过还没处理的零，非零元素被写到错误的位置。
3. **两次遍历法第一遍结束后要补零**：`for i in range(slow, n): nums[i] = 0`。漏掉这一步，`slow` 之后的格子还留着原来的旧值。

## 扩展思考

### 1. 相关题目

- [27. 移除元素](https://leetcode.cn/problems/remove-element/) - 类似的双指针
- [26. 删除有序数组中的重复项](https://leetcode.cn/problems/remove-duplicates-from-sorted-array/) - 快慢指针
- [80. 删除有序数组中的重复项 II](https://leetcode.cn/problems/remove-duplicates-from-sorted-array-ii/)

### 2. 变体问题

**题目：将数组中的负数移到前面，正数移到后面**

解法相同，只需修改判断条件：
```python
def moveNegatives(nums):
    # 框架和「移动零」完全一样，只把判定条件换成「小于 0」
    slow = 0
    for fast in range(len(nums)):
        if nums[fast] < 0:  # 负数移到前面
            nums[slow], nums[fast] = nums[fast], nums[slow]
            slow += 1
```

### 3. 荷兰国旗问题

将数组分成三部分（红、白、蓝），需要三个指针：
```python
def sortColors(nums):
    # 三段区间：[0, red) 是 0，[red, white) 是 1，(blue, n-1] 是 2
    red, white, blue = 0, 0, len(nums) - 1
    # white 是当前待判定的位置，blue 之后都已确定是 2
    while white <= blue:
        if nums[white] == 0:
            # 换来的值一定是 1，所以 red 和 white 一起后移
            nums[red], nums[white] = nums[white], nums[red]
            red += 1
            white += 1
        elif nums[white] == 1:
            # 本来就是 1，white 直接后移
            white += 1
        else:
            # 换来的值还没检查过，white 不能动，只收缩右端
            nums[white], nums[blue] = nums[blue], nums[white]
            blue -= 1
```
