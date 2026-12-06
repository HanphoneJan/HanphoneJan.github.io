---
title: 226. 翻转二叉树
platform: LeetCode
difficulty: Easy
id: 226
url: https://leetcode.cn/problems/invert-binary-tree/
tags:
  - 树
  - 深度优先搜索
  - 广度优先搜索
  - 二叉树
topics: []
patterns:
  - ../../patterns/bfs.md
  - ../../patterns/dfs.md
date_added: 2026-04-09
date_reviewed: []
---

# 226. 翻转二叉树

## 题目描述

给你一棵二叉树的根节点 `root`，翻转这棵二叉树，并返回其根节点。

**翻转**：交换每个节点的左右子树。

## 示例

**示例 1：**
```
输入: root = [4,2,7,1,3,6,9]
输出: [4,7,2,9,6,3,1]

     4              4
    / \            / \
   2   7    ->    7   2
  / \  / \        / \  / \
 1  3 6  9      9  6 3  1
```

**示例 2：**
```
输入: root = [2,1,3]
输出: [2,3,1]
```

---

## 解题思路

### 第一步：理解问题本质

翻转二叉树 = 交换每个节点的左右子节点。

这是一个**递归结构**的问题：整棵树的翻转 = 左子树翻转 + 右子树翻转 + 交换左右子树。

### 解法一：递归复制一棵新树

遍历原树，创建新树，左右子树交换位置。整棵新树的根就是返回值。

```python
def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
    # 空节点没有左右子树可换，直接返回
    if not root:
        return None
    # 复制一份当前节点，原树保持不动
    new_root = TreeNode(root.val)
    # 左孩子接「翻转后的右子树」、右孩子接「翻转后的左子树」，这就是翻转
    new_root.left = self.invertTree(root.right)
    new_root.right = self.invertTree(root.left)
    return new_root
```

**代价**：每个节点都要新建一个对象，空间 O(n)。题目没有禁止新建节点，但原树在这之后仍然存在，多占一份内存。

### 解法二：原地递归

直接修改原树的指针，无需创建新节点。完整实现与「完整代码实现」相同，关键在下面的 `left` / `right`：先把两个递归结果都接住，再改指针。

```python
def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
    # 递归出口：空节点无处可翻，原样返回
    if not root:
        return None
    # 先递归翻转
    # 两个结果必须先存下来：一旦改写 root.left，就再也找不到原来的左子树
    left = self.invertTree(root.left)
    right = self.invertTree(root.right)
    # 再交换
    root.left = right
    root.right = left
    # 当前节点已翻转完，返回给父节点接链
    return root
```

### 解法三：迭代（队列逐层交换）

递归要占 O(h) 的调用栈，深树在 Python 里会撞到默认递归上限。改成队列后，每个节点只出队一次，栈深度变成堆内存：

```python
from collections import deque

class Solution:
    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
        if not root:
            return None
        queue = deque([root])
        while queue:
            # 出队一个节点，立刻交换它的两个孩子
            node = queue.popleft()
            node.left, node.right = node.right, node.left
            # 按交换后的新指针入队，左右两边都会轮到，先后不影响结果
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        return root
```

三者都是 O(n) 次访问；区别只在空间花在递归栈、复制出的新树，还是队列上。

---

## 完整代码实现

```python
from typing import Optional

class Solution:
    """
    翻转二叉树 - 递归法

    核心思路：
    递归地翻转左右子树，然后交换它们。

    时间复杂度：O(n)
    空间复杂度：O(h) - h 为树高度
    """

    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
        if not root:
            return None

        # 递归翻转左右子树
        left = self.invertTree(root.left)
        right = self.invertTree(root.right)

        # 交换左右子树
        root.left = right
        root.right = left

        return root
```

---

## 示例推演

以 `[4,2,7,1,3,6,9]` 为例：

```
     4
    / \
   2   7
  / \  / \
 1  3 6  9
```

**递归过程**：

1. `invertTree(4)`
   - `invertTree(2)`
     - `invertTree(1)` -> 返回 1
     - `invertTree(3)` -> 返回 3
     - 交换：2 的左=3，右=1
     - 返回 2
   - `invertTree(7)`
     - `invertTree(6)` -> 返回 6
     - `invertTree(9)` -> 返回 9
     - 交换：7 的左=9，右=6
     - 返回 7
   - 交换：4 的左=7，右=2
   - 返回 4

**结果**：
```
     4
    / \
   7   2
  / \  / \
 9  6 3  1
```

三次交换连同叶子 1 的空交换画成四帧 —— 橙色是这一帧处理的节点，绿色是已经翻好、交回父节点的子树：

![翻转二叉树：先翻 2 和 7 的子树，最后根 4 交换左右，得到 [4,7,2,9,6,3,1]](/diagrams/226-invert-tree.png)

真正改变结构的只有 2、7、4 三个节点：叶子 1、3、6、9 交换的是两个空指针，交换前后是同一棵树。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 复制新树 | O(n) | O(n) | 需要额外空间 |
| 原地递归（最优） | O(n) | O(h) | 直接交换左右孩子，不复制节点 |
| BFS（Breadth-First Search，广度优先搜索）迭代 | O(n) | O(w) | w 为树的最大宽度 |

---

## 易错点总结

### 1. 忘记返回 root

**错误**：
```python
# 子树确实已经原地翻好，但本函数返回 None，父节点接不到它
self.invertTree(root.left)
self.invertTree(root.right)
# 没有 return root
```

**正确**：
```python
# 翻转虽然是原地改指针，但调用方要靠返回值接住这棵子树
return root  # 必须返回根节点
```

### 2. 空节点处理

```python
# 空节点上取 .left / .right 会报错，先挡住；返回 None 而不是 root
if not root:
    return None  # 不是 return root
```

---

## 扩展思考

### 1. 翻转 N 叉树

[559. N 叉树的最大深度](https://leetcode.cn/problems/maximum-depth-of-n-ary-tree/) 类似思路，交换 children 列表。

### 2. 相关题目

- [101. 对称二叉树](https://leetcode.cn/problems/symmetric-tree/) - 判断树是否对称
- [100. 相同的树](https://leetcode.cn/problems/same-tree/) - 判断两棵树是否相同
- [226. 翻转二叉树](https://leetcode.cn/problems/invert-binary-tree/) - 本题

---

## 相关题目

- [101. 对称二叉树](https://leetcode.cn/problems/symmetric-tree/)
- [100. 相同的树](https://leetcode.cn/problems/same-tree/)
- [572. 另一棵树的子树](https://leetcode.cn/problems/subtree-of-another-tree/)
