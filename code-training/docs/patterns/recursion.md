---
title: 递归
sidebar_position: 1
category: 算法模式
difficulty: 简单-中等
applicable_to:
  - 树
  - 分治
  - 动态规划
last_updated: 2026-12-01
---

# 递归

## 一句话说清递归

递归就是**函数调用自己**，把一个大问题交给「规模更小、但形状相同」的子问题，
直到小到可以直接回答，再一层层把答案返回。

```
factorial(4)
= 4 × factorial(3)
= 4 × 3 × factorial(2)
= 4 × 3 × 2 × factorial(1)
= 4 × 3 × 2 × 1
= 24
```

递归代码之所以短，是因为它只描述**一层**做什么，剩下的交给「同样的函数」。
代价是每次调用都要在调用栈上保存现场，递归太深会栈溢出。

## 递归三要素

| 要素 | 作用 | 例子 |
| --- | --- | --- |
| **终止条件**（base case） | 最小子问题的直接答案，阻止无限递归 | `n <= 1` 时返回 1 |
| **递推关系** | 当前问题如何由子问题得到 | `fact(n) = n × fact(n-1)` |
| **递归调用** | 向更小规模推进 | `fact(n-1)` |

写递归的顺序应该是：

1. 先写终止条件（最简单的情况怎么答）；
2. 再写递推关系（当前这层要做什么）；
3. 最后检查「每次调用是否真的在变小」。

### 「相信递归」

初学者常犯的错是试图在脑子里展开每一层。正确的心态是：

> **假设 `dfs(子问题)` 已经能返回正确答案，我只负责用它的结果拼出当前答案。**

只要终止条件正确、递推关系正确、每次规模都在减小，递归就一定能工作。
这就是所谓的「递归的信仰之跃」。

## 执行顺序：前序与后序

递归函数里，代码可以放在递归调用的**前面**或**后面**，执行时机完全不同：

```python
# 同一个节点会被打印三次，位置不同、含义就不同
def dfs(node):
    if not node:                # 空节点没有值可打印，直接回溯
        return

    print("前序", node.val)     # 进入节点时执行
    dfs(node.left)
    print("中序", node.val)     # 左子树返回后执行
    dfs(node.right)
    print("后序", node.val)     # 右子树返回后执行
```

- **前序位置**：信息从父节点流向子节点（路径、深度、剩余目标）；
- **后序位置**：信息从子节点流回父节点（高度、节点数、子树是否合法）。

一句话：**往下传用前序，往上传用后序。**

## 三种递归形态

### 1. 线性递归（每层一个子问题）

每层只调用一次自己，问题规模沿一条线递减，比如阶乘：

```python
def factorial(n):
    # 0! 和 1! 都等于 1，所以这里用 <= 兜住两种最小情况
    if n <= 1:              # 终止条件
        return 1
    # 这一层只负责乘 n，n-1 的答案交给下一次调用
    return n * factorial(n - 1)
```

调用链是一条直线：`fact(4) → fact(3) → fact(2) → fact(1)`。
时间复杂度 `O(n)`，空间复杂度 `O(n)`（调用栈）。

### 2. 树形递归（每层多个子问题）

每层分裂成两个子问题，调用链是一棵树，比如斐波那契：

```python
def fib(n):
    # 最小子问题直接给答案，不再往下拆
    if n <= 1:
        return n                    # fib(0)=0、fib(1)=1，值本身就是答案
    # 每层分裂成两个子问题；没有缓存时同一个 fib(k) 会被重复计算
    return fib(n - 1) + fib(n - 2)
```

调用链是一棵树：每个节点分裂成两个子节点。没有记忆化时，同一个 `fib(k)`
会被重复计算，复杂度是 `O(2^n)`。

![fib(4) 的递归树：橙色的 fib(2)、fib(1)、fib(0) 都是重复计算](/diagrams/fib-recursion-tree.png)

图中 `① fib(2)` 与 `② fib(2)` 是同一个子问题，朴素递归会把 ② 整棵重新展开。
`n` 每加 1，树的节点数大约翻倍；记忆化把每个 `fib(k)` 的结果存下来，橙色节点变成一次取缓存。

### 3. 分治（分解 + 合并）

分治是递归的一种**策略**：把问题拆成若干个互不重叠的子问题，分别求解后再合并。归并排序、快速排序、二分查找都是分治。

```python
def merge_sort(nums):
    # 只剩 0 个或 1 个元素时天然有序，直接返回
    if len(nums) <= 1:
        return nums                     # 这半段已经有序，原样交给上一层去合并

    mid = len(nums) // 2                # 左半是 [0, mid)，右半是 [mid, n)
    # 切片会复制出新列表，左右两半互不影响
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])  # 右半段长度是 n - mid，和左半没有重叠元素
    # 两半各自有序之后，合并成一个大有序表
    return merge(left, right)


def merge(a, b):
    out = []                     # 合并结果攒在这里，最后一次性返回
    i = j = 0                    # 链式赋值：i、j 同时置 0
    # 两个指针各走各的，每次取较小的那个
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:         # 相等时先取左边，排序才是稳定的
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])     # 右边更小，这一位先出
            j += 1
    # 有一边先走完，另一边剩下的已经有序，整段接上即可
    out.extend(a[i:])
    out.extend(b[j:])
    return out                   # 两边都取尽，合并完成
```

## 递归树与复杂度

分析递归复杂度，最直观的方法是画**递归树**：数一数有多少个节点、每个节点做多少工作。

| 递推式 | 复杂度 | 例子 |
| --- | --- | --- |
| `T(n) = T(n-1) + O(1)` | O(n) | 阶乘、反转链表 |
| `T(n) = T(n-1) + T(n-2) + O(1)` | O(2^n) | 朴素斐波那契 |
| `T(n) = T(n/2) + O(1)` | O(log n) | 二分查找 |
| `T(n) = 2T(n/2) + O(n)` | O(n log n) | 归并排序 |
| `T(n) = 2T(n/2) + O(1)` | O(n) | 二叉树遍历 |
| `T(n) = T(n-1) + O(n)` | O(n²) | 某些字符串 DP（Dynamic Programming，动态规划）的暴力递归 |

以归并排序为例：

```
                n
        n/2            n/2
    n/4  n/4        n/4  n/4
     ...             ...
```

每一层合并的总工作量是 `O(n)`，一共有 `log n` 层，所以 `O(n log n)`。

## 例题精讲

### 例 1：反转链表（LeetCode 206）

[206. 反转链表](../problems/leetcode/0206_reverse_linked_list.md)

递归写法是**后序**的典型：先反转后面的链表，再处理当前节点。

```python
# 后序递归：先处理 head 后面的部分，再改当前节点的指针
def reverse_list(head):
    if not head or not head.next:     # 空链表或单节点
        return head

    new_head = reverse_list(head.next)   # 先反转后面的部分

    head.next.next = head             # 让后一个节点指回自己
    head.next = None                  # 断开原来的指向，避免成环

    return new_head                   # 新的头一直是原链表的尾节点
```

以 `1 → 2 → 3` 为例：

1. 递归到 `3`，返回 `3`；
2. 回到 `2`：`2.next.next = 2`，`2.next = None`，返回 `3`；
3. 回到 `1`：`1.next.next = 1`，`1.next = None`，返回 `3`。

最终 `3 → 2 → 1`。**`head.next = None` 不能省**，否则 `1` 和 `2` 会互相指向，形成环。

### 例 2：二叉树的最大深度（LeetCode 104）

[104. 二叉树的最大深度](../problems/leetcode/0104_maximum_depth_of_binary_tree.md)

后序：先拿到左右子树的高度，再取较大值加一。

```python
def max_depth(root):
    # 空树深度为 0，这就是终止条件
    if not root:
        return 0                        # 回溯时每往上一层就 +1，所以这里必须记 0

    # 先拿到左右子树的深度，回到这一层再比较
    left = max_depth(root.left)
    right = max_depth(root.right)
    # 较深的那一边加上当前节点自己这一层
    return max(left, right) + 1
```

空树的深度是 0，这是终止条件；当前深度 = 较深子树 + 1，这是后序合并。

### 例 3：二叉树展开为链表（LeetCode 114）

[114. 二叉树展开为链表](../problems/leetcode/0114_flatten_binary_tree_to_linked_list.md)

要求把二叉树原地展开成「只有右孩子」的链表，顺序与前序遍历一致。
后序处理：先把左右子树分别展开，再把左子树接到右子树前面。**返回「尾节点」是关键**：父节点需要知道把右子树接在哪里，这是后序递归常见的返回值设计。

```python
def flatten(root):
    # 内层 dfs 返回「展开后链表的尾节点」，父节点靠它接右子树
    def dfs(node):
        # 空节点没有子树可展开，也就没有尾节点可以交回
        if not node:
            return None                 # 交给上层用 or 兜住：谁非空就接谁

        # 两棵子树各自展开成「只有右孩子」的链，各拿回自己的尾节点
        left_tail = dfs(node.left)
        right_tail = dfs(node.right)    # 右子树的尾巴就是整合之后整条链的末尾

        # 左子树为空时没有东西可搬，右子树已经在正确位置上
        if node.left:
            left_tail.right = node.right    # 左子树的末尾接上右子树
            node.right = node.left          # 左子树变成右子树
            node.left = None

        # 返回展开后这条链表的最后一个节点
        # 有右子树就是 right_tail，否则退到 left_tail，都没有就是自己
        return right_tail or left_tail or node

    dfs(root)
```

### 例 4：不同的二叉搜索树（LeetCode 96）

[96. 不同的二叉搜索树](../problems/leetcode/0096_unique_binary_search_trees.md)

选 `i` 作为根，左子树有 `i-1` 个节点，右子树有 `n-i` 个节点，两边独立：

$$
G(n)=\sum_{i=1}^{n}G(i-1)\,G(n-i),\qquad G(0)=G(1)=1
$$

```python
def num_trees(n):
    # 0 个或 1 个节点都只有一种形态
    if n <= 1:
        return 1

    dp = [0] * (n + 1)      # dp[i] 表示 i 个节点能组成多少棵 BST
    dp[0] = dp[1] = 1

    for i in range(2, n + 1):    # 节点数从小到大递推，依赖的两个 dp 值都已经算好
        # 枚举根左边放 j-1 个节点，右边自然剩 i-j 个；两边方案数相乘
        for j in range(1, i + 1):
            dp[i] += dp[j - 1] * dp[i - j]

    return dp[n]                     # 表填完，n 个节点的方案数就在最后一格
```

递归式直接翻译成递推就是 DP。这类「子问题重叠」的递归，加缓存或改递推都能避免指数爆炸。

### 例 5：合并两个有序链表（LeetCode 21）

[21. 合并两个有序链表](../problems/leetcode/0021_merge_two_sorted_lists.md)

终止条件：有一条链表为空，直接返回另一条；递推：较小的头节点后面接「剩下两条链表合并的结果」。

```python
def merge_two_lists(l1, l2):
    # 有一条先空，另一条剩下的部分本来就排好序，整段返回
    if not l1:
        return l2
    if not l2:
        return l1

    # 谁的头更小谁就当这一层的结果，它后面接「剩下两条链表合并的结果」
    if l1.val <= l2.val:
        l1.next = merge_two_lists(l1.next, l2)   # 只推进 l1 一条链，l1 留在原位当这一层的头
        return l1
    else:
        l2.next = merge_two_lists(l1, l2.next)   # 对称：l2 更小，下一次只把 l2 往后挪
        return l2
```

## 记忆化：消灭重复子问题

朴素斐波那契的递归树里有大量重复节点。把结果缓存起来，每个状态只算一次：

```python
from functools import cache

# 装饰器把「参数 -> 返回值」记下来，同一个参数只真正算一次
@cache
def fib(n):
    # 与朴素版同一条终止条件：规模小到 1 就直接给答案
    if n <= 1:
        return n                    # 0 和 1 的答案就是自己，缓存也会把它记下来
    # 第二次遇到同一个 n 时直接取缓存，不再往下展开整棵树
    return fib(n - 1) + fib(n - 2)
```

- 时间从 `O(2^n)` 降到 `O(n)`；
- 空间是 `O(n)`（缓存 + 递归栈）。

> `@cache` 要求参数可哈希。传 `list` 会报 `TypeError`，先转成 `tuple`。
> 递归深度太大时，记忆化搜索也可能栈溢出，此时改写成递推。

记忆化搜索就是**自顶向下的动态规划**，详见 [动态规划](dynamic_programming.md)。

## 递归转迭代

### 1. 线性递归 → 循环

```python
def factorial_iter(n):
    result = 1                  # 累加器起始值：0! 和 1! 都等于它，也是乘法的单位元
    # 用循环变量 i 代替递归的每一层，从 2 一路乘到 n
    for i in range(2, n + 1):
        result *= i
    return result               # 循环结束，result 里就是 n!
```

### 2. 树递归 → 显式栈

```python
def preorder(root):
    # 空树没有节点可访问，返回空列表而不是 None
    if not root:
        return []

    ans = []                    # 按访问顺序收集节点值
    stack = [root]              # 用列表当栈，只在末尾进出

    while stack:
        node = stack.pop()      # 弹最近压入的那个，保证左子树先被展开
        ans.append(node.val)
        # 栈是后进先出：先压右孩子，弹出时才是左孩子在前
        if node.right:
            stack.append(node.right)    # 右孩子先进栈，压在下面
        if node.left:
            stack.append(node.left)     # 左孩子后进栈，下一轮先出

    return ans                  # 栈空即遍历完，顺序正好是前序
```

### 3. 尾递归

尾递归是「递归调用是函数的最后一步，返回值不再参与运算」。把阶乘写成累加器形式就是尾递归：

```python
def fact_tail(n, acc=1):
    # acc 是累加器，默认参数让调用方只传 n 也能直接用
    if n <= 1:
        return acc                  # 累加器里已经装着 1..n 的乘积，不用再往上乘
    # 递归调用就是最后一步，它的返回值不再参与任何运算
    return fact_tail(n - 1, acc * n)
```

`fact_tail(4, 1)` 展开成 `fact_tail(3, 4) → fact_tail(2, 12) → fact_tail(1, 24)`，每一层的结果就是下一层的返回值，没有「回来之后还要乘一下」的步骤。

支持尾调用优化的语言会把它改写成循环，栈不增长；**Python 没有做这个优化**，CPython 每层调用都要保留帧，`fact_tail(10000)` 照样 `RecursionError`。所以「尾递归不会爆栈」在 Python 里不成立，深递归还是改写成上面 `factorial_iter` 那种循环。

### 4. 递归深度限制

Python 默认递归深度约 1000：

```python
import sys
sys.setrecursionlimit(100000)      # 默认约 1000，这里调到 10 万
```

调大限制只能解决「深度略超」的情况；真正的深递归（例如 10^5 个节点的链）
应该改写成迭代，否则可能触发 C 栈溢出，直接崩溃。

## 递归 vs 迭代 vs 分治 vs 回溯

| 概念 | 本质 | 例子 |
| --- | --- | --- |
| 递归 | 函数调用自身 | 阶乘、树的遍历 |
| 迭代 | 用循环重复 | 数组遍历、动态规划递推 |
| 分治 | 拆成互不重叠的子问题再合并 | 归并排序、二分查找 |
| 回溯 | 递归 + 撤销选择，枚举所有路径 | 子集、排列、N 皇后 |
| 记忆化搜索 | 递归 + 缓存 | 斐波那契、自顶向下 DP |

递归是**实现手段**，分治和回溯是**策略**，记忆化是**优化**。它们经常一起出现，
但不是同一个概念。

## 复杂度分析

| 递归形态 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 线性递归 | O(n) | O(n) | 调用栈深度 n |
| 树形递归（无缓存） | O(2^n) | O(n) | 斐波那契 |
| 树形递归（有缓存） | O(n) | O(n) | 每个状态算一次 |
| 二叉树遍历 | O(n) | O(h) | h 是树高，最坏 O(n) |
| 二分查找 | O(log n) | O(log n) | 递归栈 |
| 归并排序 | O(n log n) | O(n) | 合并需要额外数组 |
| 快速排序 | 平均 O(n log n) | O(log n) | 递归栈 |

## 易错点

- ❌ **忘记终止条件**：无限递归，最终 `RecursionError`。
- ❌ **终止条件边界错**：`n <= 1` 写成 `n < 1`，`n = 1` 时会继续递归成负数。
- ❌ **递归没有向终止条件推进**：`dfs(n)` 里调用 `dfs(n)`，规模没变小。
- ❌ **可变默认参数**：`def dfs(path=[])` 的默认列表在所有调用间共享，必须用 `None` 再初始化。
- ❌ **共享可变状态未恢复**：回溯里的 `path`、`board` 修改后要撤销。
- ❌ **返回值路径不完整**：只在部分分支 `return`，其余分支返回 `None`，调用方拿到意外结果。
- ❌ **递归深度超限**：链状结构、网格 DFS（Depth-First Search，深度优先搜索）在 Python 里很容易超过 1000 层。
- ❌ **重复计算**：树形递归没有记忆化，`n = 40` 的朴素斐波那契就可能卡住。
- ❌ **以为 Python 优化尾递归**：没有这回事，深递归必须改迭代。

## 相关题目

**入门：**

- [206. 反转链表](../problems/leetcode/0206_reverse_linked_list.md)
- [104. 二叉树的最大深度](../problems/leetcode/0104_maximum_depth_of_binary_tree.md)
- [226. 翻转二叉树](../problems/leetcode/0226_invert_binary_tree.md)
- [21. 合并两个有序链表](../problems/leetcode/0021_merge_two_sorted_lists.md)
- [24. 两两交换链表中的节点](../problems/leetcode/0024_swap_nodes_in_pairs.md)

**树与分治：**

- [114. 二叉树展开为链表](../problems/leetcode/0114_flatten_binary_tree_to_linked_list.md)
- [236. 二叉树的最近公共祖先](../problems/leetcode/0236_lowest_common_ancestor_of_a_binary_tree.md)
- [543. 二叉树的直径](../problems/leetcode/0543_diameter_of_binary_tree.md)
- [124. 二叉树中的最大路径和](../problems/leetcode/0124_binary_tree_maximum_path_sum.md)
- [105. 从前序与中序遍历序列构造二叉树](../problems/leetcode/0105_construct_binary_tree_from_preorder_and_inorder_traversal.md)
- [108. 将有序数组转换为二叉搜索树](../problems/leetcode/0108_convert_sorted_array_to_binary_search_tree.md)

**递归与 DP：**

- [70. 爬楼梯](../problems/leetcode/0070_climbing_stairs.md)
- [96. 不同的二叉搜索树](../problems/leetcode/0096_unique_binary_search_trees.md)
- [95. 不同的二叉搜索树 II](../problems/leetcode/0095_unique_binary_search_trees_ii.md)

## 相关模式

- [DFS 模式](dfs.md)：树与图的递归遍历。
- [回溯](backtracking.md)：递归 + 撤销选择。
- [动态规划](dynamic_programming.md)：记忆化搜索与递推。
- [排序](sorting.md)：归并排序与快速排序都是分治递归。
- [树](../data-structures/tree.md)。
