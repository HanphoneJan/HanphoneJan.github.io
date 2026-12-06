---
title: 查找算法
sidebar_position: 5
category: 算法模式
difficulty_range: [简单, 中等]
last_updated: 2026-12-01
---

# 查找算法

查找要解决的问题只有一个：**在数据里找到目标，或者确定它不存在**。
不同的数据结构决定了不同的查找方式，复杂度也从 `O(n)` 一路降到 `O(1)`。

## 几种查找方式

| 查找方式 | 时间复杂度 | 前提 | 适用 |
| --- | --- | --- | --- |
| 线性查找 | O(n) | 无 | 无序、数据量小、只查一次 |
| 二分查找 | O(log n) | 有序，或存在单调谓词 | 静态有序数据、答案空间 |
| 哈希查找 | O(1) 平均，O(n) 最坏 | 需要哈希表 | 频繁查找、计数、去重 |
| 二叉搜索树 | O(h)，平衡时 O(log n) | 维护有序结构 | 动态插入/删除 + 查找 |
| 平衡树 / 跳表 | O(log n) | 维护有序结构 | 需要顺序、范围查询 |

> **先问数据是静态还是动态。** 静态数据排序后二分最划算；频繁增删又要查找，
> 用哈希表或平衡树；只查一两次，直接线性扫描反而最省事。

本文的重点是**二分查找**，因为它的边界写法最容易错，也最能体现「查找」的本质。其余几种不展开，但要知道它们各自解决什么：

- **线性查找**：没有结构可用时的默认选择。数据量小、只查一两次时，它的常数比建哈希表或先排序更划算；顺序扫描连续内存对缓存也最友好。
- **哈希查找**：用空间换平均 `O(1)`，代价是不能回答「比 x 大的下一个是谁」，最坏情况（所有 key 冲突）退化到 `O(n)`。适合频繁查找、计数、去重，详见 [哈希映射](hash_map.md)。
- **二叉搜索树**：中序遍历天然有序，插入、删除、查找都是 `O(h)`（`h` 是树高）；但普通 BST（Binary Search Tree）不保证平衡，按有序顺序插入会退化成一条链，`O(h)` 就成了 `O(n)`。`O(log n)` 的保证来自平衡树 —— AVL（Adelson-Velsky and Landis Tree，自平衡二叉搜索树）与红黑树，不是来自「二叉搜索」这四个字。树的遍历与 BST 的增删查见 [树](../data-structures/tree.md)。
- **平衡树 / 跳表**：在动态数据上同时保住 `O(log n)` 和顺序（范围查询、前驱后继）。跳表用多层链表加索引，实现比红黑树简单，Redis 的有序集合就用了它；再往上需要「第 k 小」「区间和」时，就是树状数组、线段树。

---

## 二分查找

### 二分的本质不是「有序」

很多人把二分记成「有序数组里找目标」。更准确的说法是：

> **存在一个单调的判定，能把候选集合分成「一定不可能」和「仍有可能」两部分。**

数组有序只是最常见的一种单调性。只要能把问题写成
「当 `x` 变大时，条件 `ok(x)` 从真变成假（或从假变成真）」，
就可以二分答案 `x`，而不需要数组本身有序。

```
候选集合： [ 一定不行 | 仍有可能 ]
                 ↑
              每次排除一半
```

由此得到二分的三个前提：

1. **单调性**：判定结果随候选值单调变化；
2. **可判定**：给定一个候选，能在 `O(1)` 或 `O(log n)` 内判断它行不行；
3. **随机访问**：能直接取到区间中点（链表不适合二分）。

### 两种区间约定

二分常见的有两种区间约定，差别在「区间是闭的还是半开的」。**选一种，全程不要混用。**

#### 写法一：闭区间 `[left, right]`

循环条件是 `left <= right`，区间为空时 `left = right + 1`。**循环不变量：** 答案如果存在，一定在 `[left, right]` 里；每次排除 `mid` 后，新区间仍然满足这个不变量，所以循环结束时区间为空，答案不在数组里。

```python
def binary_search(nums, target):
    left, right = 0, len(nums) - 1      # 闭区间：right 指向最后一个元素

    while left <= right:                # 区间非空就继续；空时 left = right + 1
        mid = left + (right - left) // 2   # 等价于 (left+right)//2，但不会溢出
        if nums[mid] == target:
            return mid                  # 下标就是答案
        if nums[mid] < target:          # 中点偏小，答案只可能在右半
            left = mid + 1          # mid 已排除
        else:
            right = mid - 1         # mid 已排除

    return -1                           # 区间已空，说明目标不存在
```

#### 写法二：左闭右开 `[left, right)`

循环条件是 `left < right`，`right` 的初值是 `len(nums)`。
这种写法天然适合「插入位置」类问题。**为什么 `right = len`？** 因为 `right` 是开区间端点，表示「候选范围的右边界」，而答案可能是「插在最后」，对应下标 `len`。

```python
def lower_bound(nums, target):
    left, right = 0, len(nums)      # 注意 right = len

    while left < right:             # 区间里至少还有 1 个元素；左右相遇时就结束
        mid = left + (right - left) // 2
        if nums[mid] < target:      # 中点偏小，第一个 >= target 只可能在它右边
            left = mid + 1          # mid 自己已经小于 target，可以排除
        else:
            right = mid             # mid 可能是答案，不能排除

    return left                     # 第一个 >= target 的位置
```

把这个过程走一遍（`nums = [1,3,5,7,9,11,13]`、`target = 7`）：

![lower_bound 的四次收缩：左闭右开区间最后只剩一个位置](/diagrams/lower-bound-steps.png)

看图时只盯两种颜色：灰格是已经确定 `< target` 的左半边，蓝格是已经确定 `≥ target`
的右半边，白格才是还没排除的候选。每轮区间少一半，循环结束时 `left == right`，
分界线自己浮出来。

#### 两种写法的对应关系

| 需求 | 闭区间写法 | 左闭右开写法 |
| --- | --- | --- |
| 找任意一个等于 target 的位置 | `nums[mid] == target` 直接返回 | 先找下界，再检查 |
| 第一个 `>= target` | 循环结束后特判 | `lower_bound` 直接返回 `left` |
| 最后一个 `<= target` | 对称写法 | `upper_bound - 1` |
| 插入位置 | 特判 | `lower_bound` 直接返回 `left` |
| 循环条件 | `left <= right` | `left < right` |
| 区间为空 | `left = right + 1` | `left == right` |

### 边界问题：lower_bound 与 upper_bound

这是二分最容易考、也最容易写错的地方。

- `lower_bound(target)`：第一个 **`>= target`** 的位置；
- `upper_bound(target)`：第一个 **`> target`** 的位置；
- `target` 的出现次数 = `upper_bound - lower_bound`；
- `target` 的最后一个位置 = `upper_bound - 1`。

```python
def lower_bound(nums, target):
    left, right = 0, len(nums)      # right 是越界哨兵，本身不是元素，所以不能访问 nums[right]
    while left < right:
        mid = left + (right - left) // 2   # 向下取整，mid 落在左半边
        if nums[mid] < target:      # 严格小于：等于时保留 mid
            left = mid + 1
        else:
            right = mid             # mid 可能是答案，不能排除
    return left                     # 循环结束时 left == right，即分界点


def upper_bound(nums, target):      # 和 lower_bound 只差下面一处比较符
    left, right = 0, len(nums)
    while left < right:             # 相遇时区间只剩一个候选
        mid = left + (right - left) // 2   # 和上面同一个取法，mid 不会等于 right
        if nums[mid] <= target:     # 小于等于：等于时跳过 mid
            left = mid + 1
        else:
            right = mid             # mid 可能就是上界，保留它
    return left                     # 第一个 > target 的位置
```

**口诀：**

- 判断条件写 `<` → 等于不跳过 → 找到的是**下界**；
- 判断条件写 `<=` → 等于也跳过 → 找到的是**上界**。

#### 查找区间（LeetCode 34）

[34. 在排序数组中查找元素的第一个和最后一个位置](../problems/leetcode/0034_find_first_and_last_position_of_element_in_sorted_array.md)

```python
def search_range(nums, target):
    left = lower_bound(nums, target)        # 第一个 >= target 的下标
    if left == len(nums) or nums[left] != target:   # 越界、或那个位置不是 target
        return [-1, -1]

    right = upper_bound(nums, target) - 1   # 第一个 > target 的前一个，就是最后一个 ==
    return [left, right]
```

先判断 `left` 是否越界或不等，避免对不存在的目标继续求上界。

#### 搜索插入位置（LeetCode 35）

[35. 搜索插入位置](../problems/leetcode/0035_search_insert_position.md)

插入位置就是「第一个 `>= target` 的位置」，直接返回 `lower_bound`：

```python
def search_insert(nums, target):
    return lower_bound(nums, target)    # 插入位置就是第一个 >= target 的下标
```

目标比所有元素都大时返回 `len(nums)`，正好是追加到末尾的位置。

### 旋转数组：有序性被切断了怎么办

旋转数组形如 `[4, 5, 6, 7, 0, 1, 2]`：整体不再有序，但**任意一刀切下去，至少有一半是有序的**。
二分时先判断哪一半有序，再看目标是否落在这一半里。

#### 搜索旋转排序数组（LeetCode 33）

[33. 搜索旋转排序数组](../problems/leetcode/0033_search_in_rotated_sorted_array.md)

```python
def search(nums, target):
    left, right = 0, len(nums) - 1            # 闭区间，right 指向最后一个元素

    while left <= right:                      # 区间非空就继续找
        mid = left + (right - left) // 2      # 取中点，减法写法不会溢出

        if nums[mid] == target:               # 命中就直接返回下标
            return mid

        if nums[left] <= nums[mid]:              # 左半段有序
            if nums[left] <= target < nums[mid]: # 链式比较：target 落在左半段内
                right = mid - 1
            else:
                left = mid + 1                   # 左半段有序却没命中，只能去右边
        else:                                    # 右半段有序
            if nums[mid] < target <= nums[right]:   # 同样用链式比较判断右半段
                left = mid + 1
            else:
                right = mid - 1              # 右半段有序却没命中，只能去左边

    return -1                                # 区间空了还没命中，说明不存在
```

判断「左半段有序」用 `nums[left] <= nums[mid]`，等号不能少：
当区间只剩两个元素时，`nums[left] == nums[mid]`，仍应归入左半段。

#### 寻找旋转数组的最小值（LeetCode 153）

[153. 寻找旋转排序数组中的最小值](../problems/leetcode/0153_find_minimum_in_rotated_sorted_array.md)

最小值是「旋转点」。拿 `nums[mid]` 和 `nums[right]` 比较：

- `nums[mid] > nums[right]`：最小值在右半段，`left = mid + 1`；
- 否则：最小值在左半段（可能包含 `mid`），`right = mid`。

```python
def find_min(nums):
    left, right = 0, len(nums) - 1       # 闭区间，但循环用 <，结束时 left == right

    while left < right:
        mid = left + (right - left) // 2     # mid 落在左半边，right 才有机会收缩
        if nums[mid] > nums[right]:      # mid 在较大的一段，最小值一定在它右边
            left = mid + 1
        else:                            # 否则 mid 可能就是最小值，保留它
            right = mid

    return nums[left]                    # 区间收缩成一个位置，那就是旋转点
```

这里用 `left < right` 而不是 `<=`：循环结束时 `left == right`，指向的就是唯一候选。

### 二维矩阵中的查找

#### 行列分别有序：从右上角走（LeetCode 240）

[240. 搜索二维矩阵 II](../problems/leetcode/0240_search_a_2d_matrix_ii.md)

矩阵的每一行从左到右递增，每一列从上到下递增。从**右上角**出发：

- 当前值大于目标 → 这一列下面都更大，往左走；
- 当前值小于目标 → 这一行左边都更小，往下走。

```python
def search_matrix(matrix, target):
    if not matrix or not matrix[0]:     # 空矩阵或空行，直接判否
        return False

    i, j = 0, len(matrix[0]) - 1        # 右上角

    while i < len(matrix) and j >= 0:   # 走出矩阵边界就说明目标不存在
        if matrix[i][j] == target:      # 找到就直接返回
            return True
        if matrix[i][j] > target:       # 当前值偏大，这一列下面只会更大
            j -= 1                       # 排除这一列
        else:
            i += 1                       # 排除这一行

    return False
```

每一步都能排除一整行或一整列，最多走 `m + n` 步，复杂度 `O(m + n)`。

#### 整体按行展开有序：当成一维数组（LeetCode 74）

[74. 搜索二维矩阵](../problems/leetcode/0074_search_a_2d_matrix.md)

如果矩阵满足「每行递增，且下一行第一个数大于上一行最后一个数」，
把 `m × n` 个格子按行优先看成一维有序数组即可：

```python
def search_matrix(matrix, target):
    m, n = len(matrix), len(matrix[0])  # 行数、列数
    left, right = 0, m * n - 1          # 把 m×n 个格子按行优先编号成一维

    while left <= right:
        mid = left + (right - left) // 2     # 取中点，和普通一维二分完全一样
        value = matrix[mid // n][mid % n]   # 一维编号换回行列：// 得行号，% 得列号

        if value == target:              # 命中就返回
            return True
        if value < target:               # 偏小，答案在右半
            left = mid + 1
        else:
            right = mid - 1              # 偏大，答案在左半

    return False
```

### 二分答案：数组无序也能二分

这是二分最强大的用法：**二分的对象不是下标，而是答案本身**。

题目通常问「最小的最大值」「最大的最小值」「最少需要多少」。
只要「给定一个答案 `x`，能否做到」是关于 `x` 的单调函数，就能二分 `x`。

**为什么不是直接模拟？** 模拟每一步都要决定「这一步选谁」。有的题存在正确的局部规则，P0276 的 LPT（Longest Processing Time first，最长处理时间优先）就是：照着规则一轮一轮推就能得到最优解。难点不在规则，而在代价 —— 轮数随答案增长，数据一大就推不动；没有这样的规则时，模拟还得枚举所有选择，状态数指数增长。

二分答案换了个方向：先把目标 `x` 固定，把问题变成「给定 `x` 能否做到」。判定里才出现截止期、容量、段数这些约束，才能用扫描、贪心或搜索做可行性检查；求最优值变成判一个值，往往比逐轮推进便宜得多。

例如 P0276（多核轮调收尾）：每轮取剩余时间最长的 `p` 个任务（LPT）确实能得到最优调度，可答案最大到 `10^8`，`q = 1` 时轮数也是这个量级，一轮一轮推必然超时。二分把同一套判定压成「给定 `T`，按截止轮分块填容量」，`O(K² log S)`（`K` 是不同时长的种类数，`S` 是答案上界）就能算完 —— 不是模拟错了，是它太慢。P5468 / P6086 的切分、P5568 的分配也是这个套路：先固定候选值，再用一次判定算出可行性。

#### 最小化最大值

例如「把数组分成 `k` 段，使最大段和最小」。段和越大越容易分，所以 `ok(x)` 单调。

```python
def minimize_max(nums, k):
    def ok(limit):
        parts = 1                       # 段数，至少有一段
        current = 0                     # 当前这一段的累加和
        for x in nums:
            if current + x > limit:     # 装不下就另起一段
                parts += 1
                current = x             # 新的一段从 x 重新累加
                if parts > k:           # 段数超了，说明 limit 太小
                    return False
            else:
                current += x
        return True                     # 段数没超 k，说明 limit 够大

    left, right = max(nums), sum(nums)    # 答案的上下界
    while left < right:
        mid = left + (right - left) // 2   # 向下取整：可行时收缩 right
        if ok(mid):
            right = mid                   # 可行，尝试更小
        else:
            left = mid + 1                # 不可行，必须更大

    return left
```

#### 最大化最小值

例如「在数轴上选 `k` 个点，使最近两点距离最大」。距离越小越容易放下，`ok(x)` 单调递减。

```python
def maximize_min(points, k):
    points.sort()                       # 先排序，才能从左往右贪心地隔着距离选点

    def ok(dist):
        count = 1                       # 第一个点一定选
        last = points[0]                # 上一个选中的点
        for x in points[1:]:            # 切片跳过第一个点
            if x - last >= dist:        # 距离够了就选它
                count += 1
                last = x                # 参照点换成刚选中的这个点
                if count >= k:          # 已经放下 k 个，这个距离可行
                    return True
        return False                    # 扫完所有点仍不足 k 个，距离太大

    left, right = 0, points[-1] - points[0]   # 答案范围：0 到首尾跨度
    while left < right:
        mid = left + (right - left + 1) // 2   # 向上取整
        if ok(mid):
            left = mid                         # 可行，尝试更大
        else:
            right = mid - 1                    # 不可行，距离必须更小

    return left
```

**为什么这里的 `mid` 要向上取整？** 因为可行时执行 `left = mid`。
如果 `mid` 向下取整，当 `left + 1 == right` 时 `mid == left`，`left` 永远不动，死循环。
记住一条规则：

- 收缩时写 `right = mid` → `mid` 向下取整；
- 收缩时写 `left = mid` → `mid` 向上取整。

### 快速选择：只找第 K 个，不必全排序

[215. 数组中的第 K 个最大元素](../problems/leetcode/0215_kth_largest_element_in_an_array.md)

排序整个数组是 `O(n log n)`，但只找第 K 个可以做到平均 `O(n)`：
借用快排的 partition，每次只递归包含目标下标的那一半。

```python
import random

def find_kth_largest(nums, k):
    target = len(nums) - k          # 第 k 大 = 升序下标 len-k

    def quick_select(left, right):
        pivot = nums[random.randint(left, right)]   # 随机取一个值当基准，不换位
        i, j = left, right          # 双指针从两端往中间扫

        while i <= j:
            while nums[i] < pivot:  # 左边第一个 >= pivot 的位置
                i += 1
            while nums[j] > pivot:  # 右边第一个 <= pivot 的位置
                j -= 1
            if i <= j:              # 两个指针没交叉，交换后一起往中间收
                nums[i], nums[j] = nums[j], nums[i]
                i += 1
                j -= 1

        if target <= j:             # 目标在左边这一段，只递归这一半
            return quick_select(left, j)
        if target >= i:             # 目标在右边这一段
            return quick_select(i, right)
        return nums[target]         # j 和 i 之间（不含两端）全是等于 pivot 的元素，直接取

    return quick_select(0, len(nums) - 1)
```

- 平均 `O(n)`：每次期望排除一半；
- 最坏 `O(n²)`：每次 pivot 都取到极值；
- 随机 pivot 可以把最坏情况的概率压到极低。

### 两个有序数组的中位数（LeetCode 4）

[4. 寻找两个正序数组的中位数](../problems/leetcode/0004_median_of_two_sorted_arrays.md)

把两个数组都切成「左半」和「右半」，使：

1. 左半部分元素个数 = 右半部分（或相差 1）；
2. 左半部分的最大值 ≤ 右半部分的最小值。

在较短的数组上二分切割位置 `i`，另一个数组的切割位置 `j` 由总长度推出。

```python
def find_median_sorted_arrays(nums1, nums2):
    if len(nums1) > len(nums2):         # 只在较短的数组上二分，切点范围更小
        nums1, nums2 = nums2, nums1     # 元组解包交换：在短的那个数组上二分

    m, n = len(nums1), len(nums2)
    half = (m + n + 1) // 2             # 左半一共放这么多（奇数时左边多一个）
    left, right = 0, m                  # 在「nums1 左半取几个」上二分，取值 0..m

    while left <= right:
        i = (left + right) // 2          # nums1 左半取 i 个
        j = half - i                     # nums2 左半取 j 个

        left1 = nums1[i - 1] if i > 0 else float('-inf')    # 越界就用无穷当哨兵，省掉特判
        right1 = nums1[i] if i < m else float('inf')
        left2 = nums2[j - 1] if j > 0 else float('-inf')    # nums2 左半最大值，越界用 -inf
        right2 = nums2[j] if j < n else float('inf')

        if left1 <= right2 and left2 <= right1:    # 两个交叉条件都满足，切割有效
            if (m + n) % 2:                        # 总数为奇数：中位数是左半最大值
                return max(left1, left2)
            return (max(left1, left2) + min(right1, right2)) / 2   # 偶数个：中间两数的平均

        if left1 > right2:               # nums1 左半太大，i 左移
            right = i - 1
        else:                            # nums2 左半太大，i 右移
            left = i + 1

    return 0.0                           # 理论走不到这里，兜底返回值
```

复杂度 `O(log(min(m, n)))`，空间 `O(1)`。这题边界极多，建议先写出
「切割后满足两个条件」的判定，再处理空数组的中性哨兵 `±inf`。

## 复杂度分析

| 算法 | 时间复杂度 | 空间复杂度 | 前提 |
| --- | --- | --- | --- |
| 线性查找 | O(n) | O(1) | 无 |
| 二分查找 | O(log n) | O(1) | 有序或单调谓词 |
| lower/upper_bound | O(log n) | O(1) | 有序 |
| 旋转数组查找 | O(log n) | O(1) | 旋转有序 |
| 二维矩阵（右上角） | O(m + n) | O(1) | 行列分别有序 |
| 二分答案 | O(log(range) × check) | O(1) | 判定单调 |
| 快速选择 | 平均 O(n)，最坏 O(n²) | O(log n) | 可原地交换 |
| 两个有序数组中位数 | O(log(min(m, n))) | O(1) | 两个数组有序 |

## 易错点

- ❌ **区间约定混用**：一会儿 `left <= right`，一会儿 `right = len`，边界必然错。
- ❌ **死循环**：可行时写 `left = mid` 却用向下取整。改成向上取整，或把 `left = mid` 换成 `mid + 1`。
- ❌ **越界访问**：闭区间写法里 `mid + 1`、`mid - 1` 要保证不越界；半开写法里 `right = len` 时不能访问 `nums[right]`。
- ❌ **忘记判空**：`nums` 为空时，`len(nums) - 1` 是 `-1`，循环不执行并返回 `-1`，看起来正确，但二维题要先判 `matrix[0]`。
- ❌ **`lower_bound` 与 `upper_bound` 搞反**：`<` 是下界，`<=` 是上界。
- ❌ **有重复元素时用「找到就返回」**：普通二分可能返回中间某个重复元素，求边界必须用 lower/upper_bound。
- ❌ **把「数组有序」当成二分的唯一前提**：答案二分只需要判定单调，数组可以无序。
- ❌ **`mid = (left + right) // 2` 在 C++/Java 溢出**：Python 不会溢出，但写成 `left + (right - left) // 2` 是更好的习惯。
- ❌ **旋转数组的等号漏掉**：`nums[left] <= nums[mid]` 的 `=` 决定了两元素区间走哪边。

## 相关题目

- [4. 寻找两个正序数组的中位数](../problems/leetcode/0004_median_of_two_sorted_arrays.md)
- [33. 搜索旋转排序数组](../problems/leetcode/0033_search_in_rotated_sorted_array.md)
- [34. 在排序数组中查找元素的第一个和最后一个位置](../problems/leetcode/0034_find_first_and_last_position_of_element_in_sorted_array.md)
- [35. 搜索插入位置](../problems/leetcode/0035_search_insert_position.md)
- [74. 搜索二维矩阵](../problems/leetcode/0074_search_a_2d_matrix.md)
- [153. 寻找旋转排序数组中的最小值](../problems/leetcode/0153_find_minimum_in_rotated_sorted_array.md)
- [215. 数组中的第 K 个最大元素](../problems/leetcode/0215_kth_largest_element_in_an_array.md)
- [240. 搜索二维矩阵 II](../problems/leetcode/0240_search_a_2d_matrix_ii.md)

## 相关模式

- [排序](sorting.md)：二分的前提通常由排序提供。
- [双指针](two_pointers.md)：有序数组上的另一种线性扫描方式。
- [哈希映射](hash_map.md)：`O(1)` 查找的另一种选择。
- [数组](../data-structures/array.md)：随机访问是二分的基础。
