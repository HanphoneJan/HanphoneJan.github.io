---
title: 25. K 个一组翻转链表
platform: LeetCode
difficulty: Hard
id: 25
url: https://leetcode.cn/problems/reverse-nodes-in-k-group/
tags:
  - 链表
  - 递归
  - 迭代
topics: []
patterns:
  - ../../patterns/recursion.md
date_added: 2026-03-23
date_reviewed: []
---

# 0025. K 个一组翻转链表

## 题目描述

给你链表的头节点 `head` ，每 `k` 个节点一组进行翻转，请你返回修改后的链表。

`k` 是一个正整数，它的值小于或等于链表的长度。如果节点总数不是 `k` 的整数倍，那么请将最后剩余的节点保持原有顺序。

你不能只是单纯的改变节点内部的值，而是需要实际进行节点交换。

## 示例

**示例 1：**
```
输入：head = [1,2,3,4,5], k = 2
输出：[2,1,4,3,5]
```

**示例 2：**
```
输入：head = [1,2,3,4,5], k = 3
输出：[3,2,1,4,5]
```

---

## 解题思路

### 问题分析

核心操作：**链表的局部翻转**

- 不是翻转整个链表，而是每 k 个节点为一组进行翻转
- 组与组之间需要正确连接
- 最后一组不足 k 个时不翻转

### 解法一：递归

递归思路：
1. 先遍历 k 个节点，检查是否够 k 个
2. 翻转这 k 个节点
3. 递归处理后面的链表
4. 连接翻转后的尾部和递归结果

```python
def reverseKGroup(head, k):
    # 检查是否有 k 个节点
    curr = head
    for _ in range(k):
        if not curr:
            return head  # 不足 k 个，不翻转
        curr = curr.next

    # 翻转前 k 个节点
    prev, curr = None, head
    for _ in range(k):
        next_temp = curr.next
        curr.next = prev
        prev = curr
        curr = next_temp

    # head 现在是翻转后的尾部，连接递归结果
    head.next = reverseKGroup(curr, k)
    return prev  # 返回新的头部
```

`ListNode` 的定义在下面「完整代码实现」里；递归每层只做一次 k 步翻转，栈深度是 `n/k`。

### 解法二：迭代（虚拟头节点）

递归解法虽然简洁，但对于很长的链表可能导致栈溢出。迭代解法更稳健：

**核心思想**：
- 用虚拟头节点简化边界处理
- 维护 `group_prev` 指向当前组的前一个节点
- 每次检查是否有 k 个节点，然后进行翻转

每一步怎么落地（存 `ktail`、记 `group_next`、组内翻转、接回）的完整实现见「完整代码实现」。

---

## 完整代码实现

```python
from typing import Optional

# Definition for singly-linked list.
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class Solution:
    def reverseKGroup(self, head: Optional[ListNode], k: int) -> Optional[ListNode]:
        """
        K个一组翻转链表 - 迭代解法

        核心思想：分段翻转，用虚拟头节点简化边界处理
        """
        if not head or k <= 1:
            return head

        # 创建虚拟头节点
        dummy = ListNode(0)
        dummy.next = head
        group_prev = dummy  # 当前组的前一个节点

        while True:
            # 检查是否还有k个节点
            ktail = group_prev
            for _ in range(k):
                ktail = ktail.next
                if not ktail:
                    return dummy.next  # 不足k个，直接返回

            # 记录下一组的起始节点
            group_next = ktail.next

            # 翻转当前组 [group_prev.next, ktail]
            prev = ktail.next  # 翻转后的尾部指向下一组的头
            curr = group_prev.next  # 当前组的第一个节点

            # 标准链表翻转
            while curr != group_next:
                next_temp = curr.next
                curr.next = prev
                prev = curr
                curr = next_temp

            # 更新连接
            temp = group_prev.next  # 原来的头（现在的尾）
            group_prev.next = ktail  # 连接到新的头
            group_prev = temp  # 移动到下一组的前一个位置
```

---

## 示例推演

**示例**：`head = [1,2,3,4,5], k = 2`

**初始化**：
- `dummy -> 1 -> 2 -> 3 -> 4 -> 5`
- `group_prev = dummy`

**第一组处理**（节点 1, 2）：
1. 检查：`ktail` 经过 2 步到达节点 2，存在
2. `group_next = 3`（下一组的头）
3. 翻转 1->2：变成 `2 -> 1 -> 3`
4. 更新连接：`dummy -> 2`，`1 -> 3`
5. `group_prev` 移动到节点 1

**第二组处理**（节点 3, 4）：
1. 检查：`ktail` 经过 2 步到达节点 4，存在
2. `group_next = 5`（下一组的头）
3. 翻转 3->4：变成 `4 -> 3 -> 5`
4. 更新连接：`1 -> 4`，`3 -> 5`
5. `group_prev` 移动到节点 3

**第三组检查**（从节点 5 开始）：
- 检查是否有 2 个节点，只有节点 5，不足 k 个
- 直接返回 `dummy.next = [2,1,4,3,5]`

**结果**：`[2,1,4,3,5]`

四帧把「翻转」和「接回」分开看：橙色是当前组，箭头是 next 方向。

![每组先保存后驱，反转后把组尾接到下一组](/diagrams/25-reverse-nodes-in-k-group.png)

所以每组的操作都是固定的三步，只有最后一组要判「够不够 k 个」。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 递归 | O(n) | O(n/k) - 递归栈 | 代码简洁，有栈溢出风险 |
| 迭代（最优） | O(n) | O(1) | 原地翻转每组，空间更优 |

---

## 易错点总结

### 1. 先保存原头再改指针

```python
temp = group_prev.next    # 先保存原来的头
group_prev.next = ktail   # 再更新连接
group_prev = temp         # 最后移动 group_prev
```

顺序颠倒后 `group_prev.next` 已被覆盖，下一组的起点就找不到了。

### 2. 不足 k 个要原样返回

`for _ in range(k)` 里 `ktail` 变成 `None` 时立即 `return dummy.next`；继续翻转会把最后一组不足 k 个的节点也倒过来。

### 3. 组尾要接 `group_next` 而不是 `None`

翻转后当前组的尾部（原来的头）要连到 `group_next`，接 `None` 会把后面的链表整段丢掉。

## 扩展思考

### 1. 如果要求保留不足 k 个的组也要翻转？

在返回前添加一段代码翻转剩余部分即可。

### 2. 链表翻转的通用模板

```python
def reverseList(head):
    prev, curr = None, head
    while curr:
        next_temp = curr.next
        curr.next = prev
        prev = curr
        curr = next_temp
    return prev  # 新的头节点
```

### 3. 如何反转从位置 m 到 n 的链表？

类似的思想：找到 m 的前一个节点，翻转 m 到 n 的部分，再连接。

---

## 相关题目

- [206. 反转链表](https://leetcode.cn/problems/reverse-linked-list/)
- [92. 反转链表 II](https://leetcode.cn/problems/reverse-linked-list-ii/)
- [24. 两两交换链表中的节点](https://leetcode.cn/problems/swap-nodes-in-pairs/)
