---
title: 968. 监控二叉树
platform: LeetCode
difficulty: Hard
id: 968
url: https://leetcode.cn/problems/binary-tree-cameras/
tags:
  - 树
  - 二叉树
  - 深度优先搜索
  - 动态规划
  - 树形DP
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
  - ../../patterns/dfs.md
date_added: 2026-12-22
date_reviewed: []
---

# 968. 监控二叉树

## 题目描述

给定一个二叉树，我们在树的节点上安装摄像头。

节点上的每个摄像头都可以监视**其父对象、自身及其直接子对象**。

计算监控二叉树的所有节点所需的最小摄像头数量。

**提示：**

- 给定树的节点数的范围是 `[1, 1000]`。
- 每个节点的值都是 `0`。

## 示例

### 示例 1

**输入：** root = [0,0,null,0,0]
**输出：** 1
**解释：** 一台摄像头足以监控所有节点。

### 示例 2

**输入：** root = [0,0,null,0,null,0,null,null,0]
**输出：** 2
**解释：** 需要至少两个摄像头来监视树的所有节点。

---

## 解题思路

### 这题要走哪条路

一个摄像头只影响自己、父亲和孩子这三层，某个节点怎么被覆盖，只取决于「自己放不放」以及「父亲有没有放」。这种只和相邻层有关、且子树之间互不干扰的问题，适合在树上做自底向上的动态规划：后序遍历，让每个节点根据左右孩子汇报上来的结果，算出自己这棵子树的最少摄像头数。把每个节点向上交的「账」拆成三栏：自己装摄像头、自己不装靠父亲覆盖、自己不装靠孩子覆盖，父亲拿到这三栏后就能决定怎么组合。

### 三种状态：每个节点向上交三栏账

对以节点 `node` 为根的子树，记 `dfs(node)` 返回三个数，依次是这三种状态下的最少摄像头数：

1. `with_cam`（状态 0）：`node` 自己装摄像头。它能覆盖自己、父亲和左右孩子，所以左右孩子都已经被父亲 `node` 覆盖住了，孩子本身可以是「装摄像头」「靠父亲」「靠孩子」三种状态中代价最小的那个。
2. `by_parent`（状态 1）：`node` 不装摄像头，靠自己的父亲覆盖。此时 `node` 没有摄像头，不能帮孩子覆盖，所以孩子不能处在「靠父亲」状态，只能自己装摄像头，或靠它们各自的孩子。
3. `by_child`（状态 2）：`node` 不装摄像头，也不靠父亲，而是靠至少一个孩子覆盖。这个孩子自己装了摄像头就能反向覆盖 `node`；另一个孩子则可以装摄像头，也可以靠它自己的孩子。

把左右孩子的三栏分别记为 `l0, l1, l2` 和 `r0, r1, r2`，三种状态的转移就是：

$$
\begin{aligned}
\text{with\_cam} &= 1 + \min(l_0,l_1,l_2) + \min(r_0,r_1,r_2) \\
\text{by\_parent} &= \min(l_0,l_2) + \min(r_0,r_2) \\
\text{by\_child} &= \min(l_0+r_0,\ l_0+r_2,\ l_2+r_0)
\end{aligned}
$$

递归边界在空节点：空节点不能放摄像头，`with_cam` 记为无穷大；空节点本身不需要被任何摄像头覆盖，所以 `by_parent` 和 `by_child` 都是 `0`。得到整棵树的结果后，根节点没有父亲，不可能处在 `by_parent` 状态，答案取 `min(with_cam, by_child)`。

```python
INF = 10 ** 9  # 表示不可能达到的状态

def dfs(node):
    # 空节点不能装摄像头（无穷大），也没有节点需要覆盖（0）
    if node is None:
        return INF, 0, 0  # 空节点交出的三栏账

    # 后序遍历：先拿左右子树各自的三栏账
    l0, l1, l2 = dfs(node.left)   # 左子树的三栏账
    r0, r1, r2 = dfs(node.right)  # 右子树的三栏账

    # 状态 0：node 装摄像头，孩子已经被它覆盖，三种状态都可选
    with_cam = 1 + min(l0, l1, l2) + min(r0, r1, r2)

    # 状态 1：node 靠父亲覆盖，不能帮孩子，孩子只能自己装或靠它们的孩子
    by_parent = min(l0, l2) + min(r0, r2)

    # 状态 2：node 靠至少一个装摄像头的孩子覆盖
    by_child = min(l0 + r0, l0 + r2, l2 + r0)

    return with_cam, by_parent, by_child  # 向父亲交三栏账

# 后序遍历整棵树
with_cam, _, by_child = dfs(root)
return min(with_cam, by_child)  # 根节点没有父亲，不能取 by_parent
```

### 推演：示例 1 自底向上交账

示例 1 的树是：根节点 `R` 的左孩子是 `L`，`L` 又有左右两个叶子 `A`、`B`；`R` 的右孩子为空。空节点交出的账是 `(∞, 0, 0)`，一个叶子节点的左右都是空节点，所以：

- 叶子（`A` 或 `B`）的 `with_cam = 1 + 0 + 0 = 1`，`by_parent = 0 + 0 = 0`，`by_child = min(∞+∞, ∞+0, 0+∞) = ∞`，记为 `(1, 0, ∞)`。
- `L` 的左右孩子都是 `(1, 0, ∞)`：`with_cam = 1 + min(1,0,∞) + min(1,0,∞) = 1`；`by_parent = min(1,∞) + min(1,∞) = 2`；`by_child = min(1+1, 1+∞, ∞+1) = 2`，记为 `(1, 2, 2)`。
- 根 `R` 的左孩子是 `(1, 2, 2)`、右孩子为空 `(∞, 0, 0)`：`with_cam = 1 + min(1,2,2) + min(∞,0,0) = 2`；`by_parent = min(1,2) + min(∞,0) = 1`；`by_child = min(1+∞, 1+0, 2+∞) = 1`。

根节点只能取 `with_cam` 或 `by_child`，答案是 `min(2, 1) = 1`：把摄像头装在 `L` 上，它同时覆盖父亲 `R` 和两个叶子 `A`、`B`。示例 2 的树是一条带折弯的链，用同样方式从叶子往上算，根节点会得到 `min(with_cam, by_child) = 2`。

---

## 完整代码实现

```python
from typing import Optional


class Solution:
    """
    968. 监控二叉树 - 树形动态规划（后序遍历）

    对每个节点，返回覆盖整棵子树所需的最少摄像头数，分三种状态：
      0. with_cam：当前节点装摄像头
      1. by_parent：当前节点不装摄像头，靠父亲节点的摄像头覆盖
      2. by_child：当前节点不装摄像头，靠自己的某个孩子覆盖

    自底向上处理：先拿到左右子树的三种状态，再推出当前节点的三种状态。
    空节点不能装摄像头（状态 0 记无穷大），也不需要被覆盖（状态 1、2 为 0）。

    时间复杂度：O(n)，每个节点访问一次
    空间复杂度：O(h)，递归栈深度为树高
    """

    def minCameraCover(self, root: Optional[TreeNode]) -> int:
        INF = 10 ** 9  # 表示不可能达到的状态

        def dfs(node: Optional[TreeNode]):
            # 空节点：不能放摄像头；没有节点需要被覆盖
            if node is None:
                return INF, 0, 0  # 空节点交出的三栏账

            # 后序遍历：先拿左右子树各自的三栏账
            l0, l1, l2 = dfs(node.left)   # 左子树的三栏账
            r0, r1, r2 = dfs(node.right)  # 右子树的三栏账

            # 状态 0：当前节点装摄像头，孩子已被它覆盖，可以取三种状态中代价最小的
            with_cam = 1 + min(l0, l1, l2) + min(r0, r1, r2)

            # 状态 1：当前节点靠父亲覆盖，孩子不能靠当前节点，
            # 只能自己装摄像头，或靠它们自己的孩子
            by_parent = min(l0, l2) + min(r0, r2)

            # 状态 2：当前节点靠孩子覆盖，至少一个孩子装摄像头；
            # 另一个孩子可以装摄像头，也可以靠它自己的孩子
            by_child = min(l0 + r0, l0 + r2, l2 + r0)

            return with_cam, by_parent, by_child  # 向父亲交三栏账

        # 后序遍历整棵树
        with_cam, _, by_child = dfs(root)
        # 根节点没有父亲，不能处在「靠父亲」状态
        return min(with_cam, by_child)
```

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 树形动态规划 + 后序遍历（最优） | O(n) | O(n) | 每个节点只访问一次；递归栈深度最坏为链高 n |

---

## 相关题目

- [337. 打家劫舍 III](https://leetcode.cn/problems/house-robber-iii/)
- [979. 在二叉树中分配硬币](https://leetcode.cn/problems/distribute-coins-in-binary-tree/)
- [124. 二叉树中的最大路径和](https://leetcode.cn/problems/binary-tree-maximum-path-sum/)
