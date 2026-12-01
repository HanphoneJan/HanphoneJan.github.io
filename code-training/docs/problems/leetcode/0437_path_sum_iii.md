---
title: 437. 路径总和 III
platform: LeetCode
difficulty: Medium
id: 437
url: https://leetcode.cn/problems/path-sum-iii/
tags:
  - 树
  - 深度优先搜索
  - 哈希表
  - 前缀和
  - 二叉树
topics: []
patterns:
  - ../../patterns/dfs.md
  - ../../patterns/hash_map.md
date_added: 2026-04-09
date_reviewed: []
---

# 437. 路径总和 III

## 题目描述

给定一个二叉树的根节点 `root`，和一个整数 `targetSum`，求该二叉树里节点值之和等于 `targetSum` 的路径的数目。

**路径** 不需要从根节点开始，也不需要在叶子节点结束，但是路径方向必须是向下的（只能从父节点到子节点）。

**示例 1：**
```
输入：root = [10,5,-3,3,2,null,11,3,-2,null,1], targetSum = 8
输出：3
解释：和等于 8 的路径有 3 条：
      5 -> 3
      5 -> 2 -> 1
      -3 -> 11
```

**示例 2：**
```
输入：root = [5,4,8,11,null,13,4,7,2,null,null,5,1], targetSum = 22
输出：3
```

---

## 解题思路

### 第一步：理解问题本质

这道题与「路径总和 I/II」的区别在于：
- 路径**不需要从根节点开始**
- 路径**不需要在叶子节点结束**
- 路径方向必须是向下的

这意味着**任意两个节点之间的向下的路径**都可能是答案。

### 方法一：双重 DFS（Depth-First Search，深度优先搜索；前缀和思路）

**思路：** 以每个节点为起点，向下搜索所有可能的路径。

```python
class Solution:
    def pathSum(self, root: Optional[TreeNode], targetSum: int) -> int:
        # 空树没有任何路径
        if not root:
            return 0
        
        # 以当前节点为起点的路径数 + 以左右子树任意节点为起点的路径数
        return self.countFromRoot(root, targetSum) + \
               self.pathSum(root.left, targetSum) + \
               self.pathSum(root.right, targetSum)
    
    def countFromRoot(self, node, remain):
        if not node:
            return 0
        # count 统计「以传入节点为起点」的路径条数
        count = 0
        # remain 被扣到 0 说明当前节点正好收尾，路径可以停在任意节点，不必是叶子
        if node.val == remain:
            count += 1
        # 继续往下延伸：目标余额扣掉当前节点的值，交给左右孩子
        count += self.countFromRoot(node.left, remain - node.val)
        count += self.countFromRoot(node.right, remain - node.val)
        return count
```

**为什么不够好？** 时间复杂度 O(n^2)，最坏情况下（链表）会超时。

### 方法二：前缀和 + 哈希表

**关键洞察：** 这道题可以转化为「和为 K 的子数组」的树上版本。

**前缀和定义：** 从根节点到当前节点的路径和。

**核心思想：**
- 如果存在两个节点的前缀和之差等于 targetSum，则这两个节点之间的路径和为 targetSum
- 即：`prefix[j] - prefix[i] = targetSum`，则 `prefix[i] = prefix[j] - targetSum`

**算法步骤：**
1. 用哈希表记录每个前缀和出现的次数
2. 遍历树时，计算当前前缀和 `curr_sum`
3. 以当前节点为终点的有效路径数 = `cnt[curr_sum - targetSum]`
4. 将当前前缀和加入哈希表，递归处理子树
5. **回溯**时恢复哈希表状态

```python
from collections import defaultdict

class Solution:
    def pathSum(self, root: Optional[TreeNode], targetSum: int) -> int:
        # cnt[prefix] 记录「从根走到当前节点这条链上」各前缀和出现过几次
        cnt = defaultdict(int)
        cnt[0] = 1  # 前缀和为 0 的路径有 1 条
        ans = 0
        
        def dfs(node, curr_sum):
            nonlocal ans
            # 空节点不用统计，直接返回
            if not node:
                return
            
            # 前缀和沿根到当前节点的路径累加
            curr_sum += node.val
            # 以当前节点为终点：前面出现过几次 curr_sum - targetSum，就有几条路径
            ans += cnt[curr_sum - targetSum]
            
            # 把自己的前缀和登记进表，供孩子节点当「祖先」用
            cnt[curr_sum] += 1
            dfs(node.left, curr_sum)
            dfs(node.right, curr_sum)
            # 回溯必须减 1：离开这棵子树后，它上面这些前缀和不该再参与统计
            cnt[curr_sum] -= 1
        
        dfs(root, 0)
        return ans
```

下面用示例 1 的 `[10,5,-3,3,2,null,11,3,-2,null,1]`（`targetSum = 8`）走 4 个关键帧：橙 = 这一帧的当前节点，蓝 = 当前链上已登记的祖先，绿 = 这一帧新登记的前缀和与答案路径，灰 = 已经回溯的节点与被减掉的登记。

![路径总和 III：10、5 处不命中，3 处查 cnt[10] 得到 5→3；离开 3 这整支把 18、21、16 减回 0；1 与 11 处 curr 都是 18，再各 +1 到 ans=3](/diagrams/437-path-sum-iii.png)

表里只放「当前这条根到节点的链」上的前缀和 —— 回溯那一步不减，兄弟子树就会把别处的和当成自己的祖先，同一段路被算进另一条分支。

---

## 完整代码实现

```python
from typing import Optional
from collections import defaultdict

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

class Solution:
    """
    路径总和 III - 前缀和 + 哈希表

    核心思路：
    利用前缀和的思想。定义从根节点到当前节点的路径和为 curr_sum，
    如果存在某个祖先节点的前缀和为 curr_sum - targetSum，
    则从该祖先节点到当前节点的路径和为 targetSum。

    时间复杂度: O(n)
    空间复杂度: O(n)
    """
    def pathSum(self, root: Optional[TreeNode], targetSum: int) -> int:
        cnt = defaultdict(int)
        cnt[0] = 1  # 前缀和为 0 的路径有 1 条（空路径）
        ans = 0

        def dfs(node: Optional[TreeNode], curr_sum: int) -> None:
            nonlocal ans
            if not node:
                return

            curr_sum += node.val
            ans += cnt[curr_sum - targetSum]
            cnt[curr_sum] += 1
            dfs(node.left, curr_sum)
            dfs(node.right, curr_sum)
            cnt[curr_sum] -= 1  # 回溯

        dfs(root, 0)
        return ans
```

---

## 示例推演

以 `root = [10,5,-3,3,2,null,11,3,-2,null,1], targetSum = 8` 为例：

**树结构：**

```text
        10
       /  \
      5   -3
     / \     \
    3   2    11
   / \   \
  3  -2   1
```

**先序遍历过程**（`cnt` 记「当前这条根到节点的链上，各前缀和出现过几次」，根之前先垫一个 `0:1`）：

| 节点 | 当前前缀和 | `cnt[curr-8]` | 新增 |
|------|-----------|---------------|------|
| 10 | 10 | `cnt[2]=0` | 0 |
| 5 | 15 | `cnt[7]=0` | 0 |
| 3（5 的左孩子） | 18 | `cnt[10]=1` | 1：`5 → 3` |
| 3（3 的左孩子） | 21 | `cnt[13]=0` | 0 |
| -2 | 19 | `cnt[11]=0` | 0 |
| 2 | 17 | `cnt[9]=0` | 0 |
| 1 | 18 | `cnt[10]=1` | 1：`5 → 2 → 1` |
| -3 | 7 | `cnt[-1]=0` | 0 |
| 11 | 18 | `cnt[10]=1` | 1：`-3 → 11` |

**最终结果：** 3 条路径

- `5 → 3`（和为 8）
- `5 → 2 → 1`（和为 8）
- `-3 → 11`（和为 8）

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 双重 DFS（Depth-First Search，深度优先搜索） | O(n^2) | O(n) | 最坏情况退化为链表 |
| 前缀和 + 哈希（最优） | O(n) | O(n) | 每个节点只访问一次 |

**说明：**
- n 是树的节点数
- 前缀和解法的时间复杂度是 O(n)，因为每个节点只访问一次
- 空间复杂度包括哈希表和递归栈

---

## 易错点总结

### 1. 哈希表初始值

```python
# 必须初始化 cnt[0] = 1
cnt = defaultdict(int)
cnt[0] = 1  # 空路径：让「路径正好从根节点开始」这种情况也能被统计到
```

### 2. 回溯的时机

```python
# 在递归子树之前增加计数
cnt[curr_sum] += 1
dfs(node.left, curr_sum)
dfs(node.right, curr_sum)
cnt[curr_sum] -= 1  # 回溯时必须减 1
# 少了这一句，左子树的前缀和会漏到右子树，路径会跨过当前节点被误算
```

### 3. 前缀和的计算顺序

```python
# 先计算当前前缀和
curr_sum += node.val
# 再查询以当前节点为终点的有效路径数
ans += cnt[curr_sum - targetSum]
# 最后将当前前缀和加入哈希表
cnt[curr_sum] += 1
# 顺序写反会把自己也当成祖先，targetSum 为 0 时会凭空多算一条
```

---

## 扩展思考

### 1. 与「和为 K 的子数组」的关系

这道题是 [560. 和为 K 的子数组](https://leetcode.cn/problems/subarray-sum-equals-k/) 的树上版本，核心思想完全相同。

### 2. 如果需要返回具体的路径？

可以用栈记录当前路径，当找到有效路径时复制路径加入结果。

### 3. 相关题目

- [112. 路径总和](https://leetcode.cn/problems/path-sum/) - 路径必须从根到叶子
- [113. 路径总和 II](https://leetcode.cn/problems/path-sum-ii/) - 返回所有路径
- [560. 和为 K 的子数组](https://leetcode.cn/problems/subarray-sum-equals-k/) - 数组版本

---

## 相关题目

- [112. 路径总和](https://leetcode.cn/problems/path-sum/)
- [113. 路径总和 II](https://leetcode.cn/problems/path-sum-ii/)
- [560. 和为 K 的子数组](https://leetcode.cn/problems/subarray-sum-equals-k/)
