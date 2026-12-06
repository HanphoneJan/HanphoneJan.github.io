---
title: 148. 排序链表
platform: LeetCode
difficulty: Medium
id: 148
url: https://leetcode.cn/problems/sort-list/
tags:
  - 链表
  - 双指针
  - 分治
  - 排序
  - 归并排序
topics: []
patterns:
  - ../../patterns/recursion.md
  - ../../patterns/sorting.md
  - ../../patterns/two_pointers.md
date_added: 2026-04-03
date_reviewed: []
---

# 0148. 排序链表

## 题目描述

给你链表的头结点 `head` ，请将其按 **升序** 排列并返回 **排序后的链表** 。

**进阶：** 你可以在 `O(n log n)` 时间复杂度和常数级空间复杂度下，对链表进行排序吗？

## 示例

**示例 1：**
```
输入：head = [4,2,1,3]
输出：[1,2,3,4]
```

**示例 2：**
```
输入：head = [-1,5,3,4,0]
输出：[-1,0,3,4,5]
```

**示例 3：**
```
输入：head = []
输出：[]
```

---

## 解题思路

### 题目限制决定了算法

- 进阶要求在 `O(n log n)` 时间内完成：排除冒泡、插入等 `O(n²)` 排序
- 进阶要求的空间复杂度是 `O(1)`：递归的快速排序和归并排序都带栈开销，达不到

对于链表，**自底向上的归并排序**可以满足这两个要求。

### 解法一：转数组排序

把链表值存入数组，排序后再重建链表：

```python
def sortList(head):
    # 先把所有值搬到数组里，链表的指针关系暂时不用管
    vals = []
    cur = head
    while cur:
        vals.append(cur.val)
        cur = cur.next
    vals.sort()
    # 用哑节点省掉「第一个节点怎么接」的特判
    dummy = ListNode()
    cur = dummy
    # 按排好序的值逐个数重建节点
    for v in vals:
        cur.next = ListNode(v)
        cur = cur.next
    return dummy.next
```

- 时间复杂度：`O(n log n)`
- 空间复杂度：`O(n)`（数组 + 新节点）

这是最容易写对的一种，代价是额外开一个数组并重建整条链表，进阶级的常数空间要求达不到。`ListNode` 的定义见下面「完整代码实现」。

### 解法二：递归归并排序

利用快慢指针找到链表中点，分成两半，递归排序后合并：

```python
class Solution:
    def sortList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        # 只剩 0 或 1 个节点时本身有序，直接交回上层
        if not head or not head.next:
            return head

        # 快慢指针找中点：slow 停在左半段的最后一个节点
        slow, fast = head, head.next
        while fast and fast.next:
            slow = slow.next
            fast = fast.next.next

        # 从中间断开，两半各自排序，互不干扰
        mid = slow.next
        slow.next = None

        left = self.sortList(head)
        right = self.sortList(mid)
        return self.merge(left, right)

    def merge(self, a: Optional[ListNode], b: Optional[ListNode]) -> Optional[ListNode]:
        dummy = tail = ListNode()
        while a and b:
            # 每次取较小的那个接到尾部；相等时取 a，相对顺序不变
            if a.val <= b.val:
                tail.next = a
                a = a.next
            else:
                tail.next = b
                b = b.next
            tail = tail.next
        # 剩下的一整段本身有序，整体接上即可，不必逐个搬运
        tail.next = a or b
        return dummy.next
```

`ListNode` 的定义和 `Optional` 的导入见下面「完整代码实现」，这里只保留排序本身。

- 时间复杂度：`O(n log n)`
- 空间复杂度：`O(log n)`（递归栈深度）

这种写法很经典，但空间不满足进阶要求。

### 解法三：自底向上迭代归并

不用递归，而是用迭代的方式：
1. 先计算链表长度 `n`
2. 从 `step = 1` 开始，每次将长度为 `step` 的有序段两两合并
3. `step` 每次翻倍：`1, 2, 4, 8, ...`
4. 直到 `step >= n`

这样就避免了递归栈，空间复杂度为 `O(1)`。

完整实现见「完整代码实现」：`sortList` 按 `step` 扫一轮，`splitList` 负责在指定长度处断链，`mergeTwoLists` 合并两段并带回尾节点，供下一组直接拼接。

---

## 完整代码实现

```python
from typing import Optional

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class Solution:
    """
    148. 排序链表 - 自底向上归并排序（迭代法）

    核心思想：
    按步长 step = 1, 2, 4, 8... 将链表分段合并，
    每轮合并后有序段长度翻倍，直到整个链表有序。

    时间复杂度：O(n log n)
    空间复杂度：O(1)
    """

    def getListLength(self, head: Optional[ListNode]) -> int:
        length = 0
        while head:
            length += 1
            head = head.next
        return length

    def splitList(self, head: Optional[ListNode], size: int):
        cur = head
        for _ in range(size - 1):
            if cur is None:
                break
            cur = cur.next
        if cur is None or cur.next is None:
            return None
        next_head = cur.next
        cur.next = None
        return next_head

    def mergeTwoLists(self, list1: Optional[ListNode], list2: Optional[ListNode]):
        cur = dummy = ListNode()
        while list1 and list2:
            if list1.val < list2.val:
                cur.next = list1
                list1 = list1.next
            else:
                cur.next = list2
                list2 = list2.next
            cur = cur.next
        cur.next = list1 or list2
        while cur.next:
            cur = cur.next
        return dummy.next, cur

    def sortList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        length = self.getListLength(head)
        dummy = ListNode(next=head)
        step = 1

        while step < length:
            new_list_tail = dummy
            cur = dummy.next
            while cur:
                head1 = cur
                head2 = self.splitList(head1, step)
                cur = self.splitList(head2, step)
                head, tail = self.mergeTwoLists(head1, head2)
                new_list_tail.next = head
                new_list_tail = tail
            step *= 2

        return dummy.next
```

---

## 示例推演

以 `head = [4, 2, 1, 3]` 为例，长度 `n = 4`。

**step = 1**：把每 1 个节点当作一段，两两合并
- 段1：`[4]`, 段2：`[2]` -> 合并为 `[2, 4]`
- 段3：`[1]`, 段4：`[3]` -> 合并为 `[1, 3]`

链表变为：`2 -> 4 -> 1 -> 3`

**step = 2**：把每 2 个节点当作一段，两两合并
- 段1：`[2, 4]`, 段2：`[1, 3]` -> 合并为 `[1, 2, 3, 4]`

链表变为：`1 -> 2 -> 3 -> 4`

**step = 4**：`step >= length`，结束。

最终答案：`[1, 2, 3, 4]`

同一组 `[4, 2, 1, 3]` 摊成 4 个关键帧：绿是本帧刚合并好的节点，橙是正在比较的段头，浅框表示一段。

![排序链表示例 1 的四个关键帧：step = 1 时 4|2、1|3 各自合并，step = 2 时两段合成 1→2→3→4](/diagrams/148-sort-list.png)

每轮 `step` 翻倍、段数减半，比较次数不超过 `n`；合并只改 `next`，所以除了哑节点不需要额外空间。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 数组排序 | O(n log n) | O(n) | 不符合空间要求 |
| 递归归并 | O(n log n) | O(log n) | 有递归栈开销 |
| 迭代归并（最优） | O(n log n) | O(1) | 自底向上合并，不用递归栈 |

---

## 易错点总结

### 1. splitList 的断开操作

`cur.next = None` 必须做，否则两段链表还是连在一起的，合并时会出问题。

### 2. 返回尾节点

`mergeTwoLists` 不仅要返回新头节点，还要返回尾节点，以便下一轮快速拼接。

---

## 扩展思考

### 链表归并 vs 数组归并

数组归并需要额外 `O(n)` 辅助空间，但链表不需要，因为只需要修改指针即可原地合并。这是链表排序相比数组排序的最大优势。

### 快速排序能做吗？

链表的快速排序实现起来比归并排序复杂，且最坏情况下时间复杂度会退化到 `O(n²)`。归并排序是链表排序的首选。

## 相关题目

- [21. 合并两个有序链表](https://leetcode.cn/problems/merge-two-sorted-lists/)
- [23. 合并K个升序链表](https://leetcode.cn/problems/merge-k-sorted-lists/)
- [147. 对链表进行插入排序](https://leetcode.cn/problems/insertion-sort-list/)
