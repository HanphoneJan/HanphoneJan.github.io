---
title: 排序
sidebar_position: 6
category: 算法模式
difficulty_range: [简单, 中等]
last_updated: 2026-12-01
---

# 排序

## 为什么还要手写排序

工程代码里，`sorted()` 几乎总是最好的选择。但算法题里手写排序仍然有意义：

- 题目要求**利用排序过程**（链表排序、颜色分类、求逆序对）；
- 需要 **Top K** 或**第 K 大**，全排序反而浪费；
- 需要理解 **稳定性**，否则多关键字排序会出错；
- 面试会问「快排最坏什么时候发生」「归并为什么稳定」。

先记住一张总表，后面的每一节都在解释这张表里的某一格。

## 排序算法总览

| 算法 | 最好 | 平均 | 最坏 | 额外空间 | 稳定 | 核心特点 |
| --- | --- | --- | --- | --- | --- | --- |
| 冒泡排序 | O(n) | O(n²) | O(n²) | O(1) | 是 | 提前退出时最好 O(n)，教学用 |
| 选择排序 | O(n²) | O(n²) | O(n²) | O(1) | 否 | 交换次数最少（最多 n-1 次） |
| 插入排序 | O(n) | O(n²) | O(n²) | O(1) | 是 | 近乎有序时极快，Timsort 的基本单元 |
| 希尔排序 | O(n log n) | 取决于增量 | O(n²) | O(1) | 否 | 插入排序的分组改进 |
| 归并排序 | O(n log n) | O(n log n) | O(n log n) | O(n) | 是 | 性能稳定，适合链表与外部排序 |
| 快速排序 | O(n log n) | O(n log n) | O(n²) | O(log n) | 否 | 平均最快，原地排序 |
| 堆排序 | O(n log n) | O(n log n) | O(n log n) | O(1) | 否 | 原地、最坏也有保证，适合 Top K |
| 计数排序 | O(n + k) | O(n + k) | O(n + k) | O(k) | 是 | 非比较，要求整数范围小 |
| 桶排序 | O(n + k) | O(n + k) | O(n²) | O(n + k) | 取决于桶内排序 | 数据均匀分布时接近线性 |
| 基数排序 | O(d(n + b)) | O(d(n + b)) | O(d(n + b)) | O(n + b) | 是 | 按位排序，要求固定位数 |

> `n` 是元素个数，`k` 是数值范围，`d` 是位数，`b` 是进制（十进制时 `b = 10`）。
> 「额外空间」不含输入数组本身；快排的 `O(log n)` 是递归栈。

## 稳定性：为什么它不只是个名词

**稳定**：排序前后，相等元素的相对顺序不变。

假设学生记录按「班级」排序后，还想在班级内部保持「入学成绩」的顺序：

```python
# 两次排序：先排次要关键字（成绩），再排主要关键字（班级），靠稳定性保住前一趟的顺序
students = [
    ('A', 90), ('B', 85), ('A', 95), ('B', 88),
]                                                 # 每条记录是 (班级, 成绩) 元组
students.sort(key=lambda x: x[1], reverse=True)   # 先按成绩
students.sort(key=lambda x: x[0])                 # 再按班级（稳定）
```

如果第二次排序是稳定的，同班同学会保持成绩降序；如果用了不稳定的排序，
这个「两次排序」的技巧就失效了。Python 的 `sorted` 是稳定排序，
所以多关键字排序可以拆成多次单关键字排序，也可以直接写
`key=lambda x: (x[0], -x[1])`。

> 归并排序稳定，快速排序和堆排序不稳定，选择排序不稳定。
> 冒泡和插入在「严格大于才交换」的写法下稳定。

## 三种 O(n²) 排序

它们慢，但代码短、常数小，而且在「小规模 / 近乎有序」时经常被更高级的算法当作子过程。

### 1. 冒泡排序

每一轮把当前未排序部分的最大值「冒」到末尾。第 `i` 轮结束后，末尾 `i` 个元素已经有序。

```python
def bubble_sort(nums):
    n = len(nums)                        # 元素个数：轮数和每轮的上界都由它推出来

    for i in range(n - 1):               # 最多 n-1 轮：每轮送一个最大值到末尾，剩下的一个自然就位
        swapped = False                  # 记录这一轮有没有发生过交换
        # 后面 i 个已经排好，不用再比
        for j in range(n - 1 - i):       # 从左往右相邻比较，j+1 不会越界
            if nums[j] > nums[j + 1]:    # 严格大于才换，相等元素不越过彼此，所以稳定
                nums[j], nums[j + 1] = nums[j + 1], nums[j]   # 元组解包交换，不需要临时变量
                swapped = True

        if not swapped:      # 一整轮没有交换：已经有序
            break
```

- 最好情况（已经有序）：第一轮发现没有交换，直接退出，`O(n)`。
- 最坏情况（完全逆序）：比较次数 `(n-1) + ... + 1 = n(n-1)/2`，`O(n²)`。
- 稳定：只有 `>` 才交换，相等元素不会越过彼此。

### 2. 选择排序

每一轮从未排序部分选出最小值，放到已排序部分的末尾。

```python
def selection_sort(nums):
    n = len(nums)                        # 每轮从未排序区 [i, n) 里挑出最小值

    for i in range(n - 1):               # 第 i 小的放到位置 i，最后一个自然就位
        min_idx = i                      # 先假设自己就是最小的
        for j in range(i + 1, n):        # 只在未排序部分里找，i 左边已经是最终结果
            if nums[j] < nums[min_idx]:
                min_idx = j              # 只记下标，扫完才交换一次
        if min_idx != i:                 # 自己就是最小就不用换，省一次写操作
            nums[i], nums[min_idx] = nums[min_idx], nums[i]   # 换完 [0, i] 就是全局最小的前 i+1 个
```

- 比较次数永远是 `O(n²)`，与输入是否有序无关。
- **交换次数最少**：最多 `n - 1` 次，适合「写操作很贵」的场景。
- **不稳定**：`[2a, 2b, 1]` 第一轮把 `1` 和 `2a` 交换，得到 `[1, 2b, 2a]`，
  两个 2 的相对顺序变了。

### 3. 插入排序

把当前元素插入到左边已经有序的部分中，像整理扑克牌。

```python
def insertion_sort(nums):
    # 下标 0 单独一个元素天然有序，所以从 1 开始
    for i in range(1, len(nums)):
        key = nums[i]                    # 先存下来：它原来的位置会被前面的元素覆盖
        j = i - 1                        # 从有序区的最后一个元素往前扫
        while j >= 0 and nums[j] > key:   # 严格大于才后移，保证稳定
            nums[j + 1] = nums[j]        # 大的元素右移一格，给 key 腾位置
            j -= 1
        nums[j + 1] = key                # 循环停在 <= key 的元素上，key 插在它右边
```

- 最好情况（已经有序）：内层循环一次都不进，`O(n)`。
- 最坏情况（完全逆序）：每次都要移动整个前缀，`O(n²)`。
- 稳定：相等元素不会越过彼此。
- **实际价值**：小数组上比归并/快排更快，所以 Timsort 在 run 长度小于 64 时用插入排序。

> 三者的选择：数据几乎有序 → 插入；写操作昂贵 → 选择；教学/稳定性演示 → 冒泡。
> 真正写业务代码时，直接用 `sorted`。

## 希尔排序

插入排序在「几乎有序」的数组上接近 `O(n)`，但它每次只能把元素往前挪一格。希尔排序利用这一点：先按一个较大的间隔 `gap` 把数组分成若干组，组内做插入排序，再逐渐缩小 `gap`，最后 `gap = 1` 时就是一次普通插入排序。

以 `[5, 2, 9, 1, 5, 6, 3]` 为例，`gap = 3` 时分成三组：

- 下标 `0, 3, 6`：`5, 1, 3` → 排成 `1, 3, 5`；
- 下标 `1, 4`：`2, 5` → 不变；
- 下标 `2, 5`：`9, 6` → 排成 `6, 9`。

数组变成 `[1, 2, 6, 3, 5, 9, 5]`。`gap = 1` 的最后一趟面对的是一个「大致有序」的数组，插入排序只需要少量移动。

```python
def shell_sort(nums):
    n = len(nums)                        # gap 的初值和 for 的上界都从这里来
    gap = n // 2                         # 初始间隔取一半，之后每轮减半

    while gap > 0:                       # gap 折到 0 就说明增量用完了
        # 对每个间隔为 gap 的子序列做插入排序
        for i in range(gap, n):
            key = nums[i]                # 本组里待插入的元素
            j = i
            while j >= gap and nums[j - gap] > key:   # 同组前一个更大就往后挪一个 gap
                nums[j] = nums[j - gap]
                j -= gap
            nums[j] = key                # 挪完把 key 放回空位
        gap //= 2                        # 最后一轮 gap = 1 就是普通插入排序
```

- 时间取决于增量序列：Shell 最初取 `n/2, n/4, ..., 1`，最坏仍是 `O(n²)`；换成 Hibbard 序列 `2^k - 1` 最坏 `O(n^1.5)`，Sedgewick 序列可以到约 `O(n^1.3)`。也正因为这样，希尔排序没有唯一的复杂度答案，教材通常只写「取决于增量」。
- 空间 `O(1)`，原地排序。
- 不稳定：`gap > 1` 时相等元素可能被分到不同组，交换后相对顺序就变了。
- 实际工程里很少手写：同样「利用局部有序」的思路，Timsort 做得更彻底。它的价值主要是理解「让插入排序面对更有序的数据」，以及面试里解释为什么它比普通插入快、又为什么不能给出确定的 `O(n log n)`。

## 归并排序

分治：把数组从中间劈开，分别排序，再合并两个有序数组。

```
[38, 27, 43, 3]
      /        \
 [38, 27]    [43, 3]
  /   \       /   \
[38] [27]   [43] [3]
  \   /       \   /
[27, 38]    [3, 43]
      \        /
   [3, 27, 38, 43]
```

```python
def merge_sort(nums):
    if len(nums) <= 1:                  # 递归出口：空或单个元素天然有序
        return nums

    mid = len(nums) // 2                # 从中间劈开
    left = merge_sort(nums[:mid])       # 切片复制出新列表，左右两半互不影响
    right = merge_sort(nums[mid:])      # 右半段同样递归到只剩一个元素
    return merge(left, right)           # 两段都排好了，合并成一段往上返回


def merge(a, b):
    out = []                            # 合并结果
    i = j = 0                           # 两条有序段各自的读指针

    while i < len(a) and j < len(b):
        if a[i] <= b[j]:        # <= 保证稳定性
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])            # 左边更大，取右段的头
            j += 1

    out.extend(a[i:])                   # 一段取空了，另一段剩下的直接整体接上
    out.extend(b[j:])                   # 右段剩下的同理，顺序本来就是对的
    return out
```

- 时间永远是 `O(n log n)`：共 `log n` 层，每层合并 `O(n)`。
- 空间 `O(n)`：合并需要临时数组。
- 稳定：相等时优先取左边。
- 适合**链表**：链表归并不需要随机访问，合并时可以做到 `O(1)` 额外空间。

把「合并」这一步摊开看（`a = [2,5,7]`、`b = [1,4,8]`）：

![归并的合并步：两个有序段各一根指针，谁小取谁](/diagrams/merge-two-sorted.png)

每取走一个元素，只移动它所在那一段的指针；一段空了，另一段直接接上。
等式 `a[i] <= b[j]` 里的 `=` 就是稳定性的来源 —— 相等时先取左边那段的元素。

### 链表排序（LeetCode 148）

[148. 排序链表](../problems/leetcode/0148_sort_list.md)

用快慢指针找中点，断开后分别排序，再合并两个有序链表：

```python
def sort_list(head):
    if not head or not head.next:    # 0 个或 1 个节点，已经有序
        return head

    # 快慢指针找中点（slow 最终停在左半段的最后一个节点）
    slow, fast = head, head.next     # fast 先多走一步，slow 才会停在左半的末尾
    while fast and fast.next:        # 后面至少还有两个节点，fast 才能走两步
        slow = slow.next
        fast = fast.next.next        # fast 两步、slow 一步，fast 到头时 slow 正好在左半末尾

    mid = slow.next                  # 右半段的头
    slow.next = None                 # 断开

    # 两半各自递归排序，回到这里再做一次合并
    left = sort_list(head)
    right = sort_list(mid)           # 两段都已有序，下面直接合并

    dummy = ListNode(0)              # 哑节点，省掉「合并后的头是哪个」的判断
    tail = dummy                     # tail 始终指向已合并部分的最后一个节点
    while left and right:
        if left.val <= right.val:    # 相等先取左边，保持稳定
            tail.next = left         # 接到尾部，左半指针前移一格
            left = left.next
        else:                        # 右半更小，同样摘过来接上
            tail.next = right        # 接到尾部，右半指针前移一格
            right = right.next
        tail = tail.next             # tail 停在已合并部分的末尾

    tail.next = left or right        # 剩下那段整体接上（or 返回非空的那一边）
    return dummy.next                # 哑节点本身不属于结果
```

链表归并的递归深度是 `O(log n)`，额外空间只来自递归栈。

## 快速排序

快速排序的核心是**一次划分**：从区间里选一个元素当基准（pivot），把区间重排成「左边都不大于 pivot、右边都不小于 pivot」，pivot 自己落到最终位置上。此后左右两段互不影响，各自递归排序即可 —— 这也是它和归并排序最大的不同：归并要先递归再合并，快排先把 pivot 放对，再递归。

划分只做三件事：把 pivot 暂存到区间末尾，让它退出扫描；用 `i` 守住「小于区」的右边界，`j` 从左往右扫，遇到比 pivot 小的就换进小于区；扫完后把 pivot 换到 `i` 的位置，它左边全比它小、右边全不比它小，位置就定死了。

pivot 选得均不均衡，决定划分是不是「对半分」。固定取端点时，已经有序的数组会让每次划分只排除一个元素，退化成 `O(n²)`；随机选 pivot 让「大致对半分」成为期望行为，平均复杂度才是 `O(n log n)`。代价是不稳定，递归栈平均 `O(log n)`。

```python
import random

def quick_sort(nums, left=0, right=None):
    if right is None:            # 默认参数里写不出 len(nums)-1，只能进来再算一次
        right = len(nums) - 1
    if left >= right:            # 区间长度 <= 1，天然有序
        return

    p = partition(nums, left, right)   # p 是 pivot 落定后的下标
    quick_sort(nums, left, p - 1)      # 基准已就位，左段全部小于它
    quick_sort(nums, p + 1, right)     # 右段全部不小于它，两段互不影响


def partition(nums, left, right):
    # 随机选 pivot，避免已排序数组退化成 O(n²)
    idx = random.randint(left, right)  # randint 取的是闭区间，两端都能取到
    nums[idx], nums[right] = nums[right], nums[idx]   # 把基准换到区间末尾，暂时退出扫描区
    pivot = nums[right]                               # 用值保存基准；后面交换会覆盖 nums[right]

    i = left                     # i 指向「小于区」的下一个空位
    for j in range(left, right):  # 只扫到 right-1，right 位置暂存着 pivot
        if nums[j] < pivot:       # 只有严格小于才进小于区，等于的留在右边
            nums[i], nums[j] = nums[j], nums[i]   # 把较小值换到小于区末尾，i 右移
            i += 1

    nums[i], nums[right] = nums[right], nums[i]   # 基准归位：左边全小、右边全不小
    return i                     # pivot 的最终位置
```

- 平均 `O(n log n)`，最坏 `O(n²)`：每次 pivot 都取到最大值或最小值。
- 原地排序，额外空间是递归栈 `O(log n)`（最坏 `O(n)`）。
- 不稳定：partition 会交换相等元素的位置。比如 `[5a, 5b, 3]` 走完分区变成 `[3, 5b, 5a]`。
- **随机化很重要**：对已经有序的数组，固定取最后一个元素当 pivot 会退化成 `O(n²)`。

### 分区这一步到底发生了什么

上面代码里的 `partition` 是 Lomuto 写法，只有两个变量：

- `pivot` 先被换到最右边，暂时不参与扫描；
- `i` 是「小于区」的下一个空位，它左边的元素都已经确认 `< pivot`；
- `j` 从左往右扫，遇到 `< pivot` 的 `nums[j]`，就把它和 `nums[i]` 交换，然后 `i += 1`。

拿 `[5, 2, 9, 1, 5, 6, 3]` 走一遍（假设随机选中的 pivot 正好是末尾的 `3`）：

| 步骤 | `j` | `nums[j]` | 动作 | 数组 |
| --- | --- | --- | --- | --- |
| 初始 | — | — | `i = 0` | `[5, 2, 9, 1, 5, 6, 3]` |
| 1 | 0 | 5 | 不小于 pivot，跳过 | 不变 |
| 2 | 1 | 2 | 与 `nums[0]` 交换，`i = 1` | `[2, 5, 9, 1, 5, 6, 3]` |
| 3 | 2 | 9 | 跳过 | 不变 |
| 4 | 3 | 1 | 与 `nums[1]` 交换，`i = 2` | `[2, 1, 9, 5, 5, 6, 3]` |
| 5 | 4 | 5 | 跳过 | 不变 |
| 6 | 5 | 6 | 跳过 | 不变 |
| 收尾 | — | — | 把 pivot 换到 `nums[i]` | `[2, 1, 3, 5, 5, 6, 9]` |

收尾的交换不能省：`i` 指向「小于区」后面的第一个位置，把 `pivot` 放进去，左边就全是小于它的、右边全是不小于它的。返回 `i`，两段递归正好是 `[left, i-1]` 和 `[i+1, right]`。

**为什么平均是 `O(n log n)`？** 每一层分区都要把当前区间的元素扫一遍，代价是区间长度；如果每次都能把区间大致对半分，一共只有 `log n` 层，总代价是 `n + 2·(n/2) + 4·(n/4) + ... = O(n log n)`。随机选 pivot 保证的是「期望上大致对半分」；最坏情况依然存在——每次恰好选到最小值或最大值，区间只缩小一个元素，退化成 `n` 层、每层 `O(n)`，也就是 `O(n²)`。

**递归深度也要管。** 平均深度是 `O(log n)`，最坏是 `O(n)`，而 Python 默认递归上限约 1000。工程写法可以只对较小的一侧递归、较大的一侧用循环，栈深度就稳定在 `O(log n)`：

```python
def quick_sort_bounded(nums, left=0, right=None):
    if right is None:                     # 只在最外层调用时执行一次
        right = len(nums) - 1

    while left < right:                   # 用循环处理较长一侧，栈深只跟较短一侧有关
        p = partition(nums, left, right)  # p 是当前区间里 pivot 的最终位置
        if p - left < right - p:          # 左边更短，先递归左边
            quick_sort_bounded(nums, left, p - 1)
            left = p + 1                  # 右边用循环继续
        else:
            quick_sort_bounded(nums, p + 1, right)
            right = p - 1                 # 左边更长，改成循环处理左边，栈深不变
```

**Lomuto 不是唯一写法。** Hoare 版本从两端向中间扫，交换逆序的对，交换次数更少、常数更小，但 pivot 最后不一定落在分界点上，递归边界要写成 `[left, j]` 和 `[j+1, right]`，循环里的比较也不能随便改成 `<` / `>`，否则区间可能不缩小。本文的 Lomuto 胜在好懂；重复元素多的情况交给下一节的三路划分。

### 有大量重复元素时：三路划分

普通 partition 把「等于 pivot」的元素都分到右边，重复元素很多时左右极不均衡。
三路划分把它们单独放中间：

```python
def quick_sort_3way(nums, left=0, right=None):
    if right is None:                     # 最外层调用没给右界，进来补成末位下标
        right = len(nums) - 1
    if left >= right:                     # 不足两个元素，不需要再划分
        return

    lt, gt = partition3(nums, left, right)   # [lt, gt] 全是等于 pivot 的，不用再排
    quick_sort_3way(nums, left, lt - 1)
    quick_sort_3way(nums, gt + 1, right)


def partition3(nums, left, right):
    pivot = nums[random.randint(left, right)]   # 只取一个值当基准，不把它挪到边上
    lt, i, gt = left, left, right        # lt 左侧是小于区，gt 右侧是大于区，i 是当前扫描位

    while i <= gt:                       # i 和 gt 相撞就说明扫完了
        if nums[i] < pivot:
            nums[lt], nums[i] = nums[i], nums[lt]   # 换到小于区末尾，两个指针一起前进
            lt += 1
            i += 1
        elif nums[i] > pivot:            # 比基准大的甩到右端
            nums[i], nums[gt] = nums[gt], nums[i]   # 换到大于区头部；换回来的还没看过，i 不能动
            gt -= 1
        else:
            i += 1                       # 等于 pivot，留在中间，看下一个

    return lt, gt                # [left, lt) < pivot, [lt, gt] == pivot
```

[75. 颜色分类](../problems/leetcode/0075_sort_colors.md) 就是三路划分的特例（只有 0、1、2 三种值）。

### 快速选择

只关心「第 K 大」时，不需要把两边都排好，只递归包含目标下标的那一半，平均 `O(n)`。
代码与详细分析见 [查找算法 · 快速选择](search.md)。

## 堆排序

堆是一棵完全二叉树，用数组存储：下标 `i` 的左孩子是 `2i+1`，右孩子是 `2i+2`。
大顶堆满足「父节点 ≥ 子节点」。

```python
def heap_sort(nums):
    n = len(nums)                        # 堆的规模，后面作为「有效范围」传下去

    # 1. 建堆：从最后一个非叶节点往前下沉，O(n)
    for i in range(n // 2 - 1, -1, -1):  # n//2-1 是最后一个非叶节点；倒序才保证孩子已是大顶堆
        sift_down(nums, i, n)

    # 2. 反复把堆顶（最大值）换到末尾，再调整剩余部分
    for end in range(n - 1, 0, -1):      # 每轮堆的范围缩到 [0, end)
        nums[0], nums[end] = nums[end], nums[0]   # 堆顶就是当前最大值，换到它的最终位置
        sift_down(nums, 0, end)          # 新堆顶可能不满足大顶堆，往下沉修正

    return nums


def sift_down(nums, i, n):
    while True:                          # 一路下沉，直到比两个孩子都大
        largest = i                      # 先假设父节点最大
        left = 2 * i + 1                 # 数组存完全二叉树：左孩子 2i+1，右孩子 2i+2
        right = 2 * i + 2

        if left < n and nums[left] > nums[largest]:   # 先判越界，再看孩子是不是更大
            largest = left
        if right < n and nums[right] > nums[largest]:   # 右孩子越界检查和比较同上
            largest = right

        if largest == i:                 # 已经满足父 >= 子，下沉结束
            break

        nums[i], nums[largest] = nums[largest], nums[i]   # 交换后父节点才大于两个孩子
        i = largest                      # 从刚换下去的位置继续往下比较
```

- 建堆是 `O(n)`，不是 `O(n log n)`：高度为 `h` 的节点最多 `n / 2^{h+1}` 个，每个最多下沉 `h` 层，按高度求和 $\sum h \cdot n/2^{h+1} = O(n)$ —— 越往下节点越多、下沉越浅，两边正好抵消。
- 排序阶段 `n` 次弹出，每次 `O(log n)`，总计 `O(n log n)`。
- 原地、最坏也有 `O(n log n)` 保证；缺点是不稳定、常数比快排大、缓存不友好。
- Python 的 `heapq` 是小顶堆，适合「动态维护前 K 小/大」而不是完整排序：

```python
# heapq 只有小顶堆；要维护「前 K 大」时，习惯把值取负再存进去
import heapq

heapq.heapify(nums)                 # 原地建小顶堆，O(n)
smallest = heapq.heappop(nums)      # 弹出最小值，O(log n)
heapq.heappush(nums, x)             # 插入，O(log n)
```

[215. 数组中的第 K 个最大元素](../problems/leetcode/0215_kth_largest_element_in_an_array.md) 可以用大小为 K 的小顶堆，时间 `O(n log k)`；
[347. 前 K 个高频元素](../problems/leetcode/0347_top_k_frequent_elements.md) 则是「哈希计数 + 堆」。

## 非比较排序

比较排序的下界是 `O(n log n)`。如果数据有额外结构（整数、范围小、位数固定），
可以绕过比较，做到线性时间。

### 计数排序

统计每个值出现多少次，再按值从小到大展开。要求数据是**范围不大的整数**。

```python
def counting_sort(nums):
    if not nums:                         # 没有元素就没有值域可算
        return []

    lo, hi = min(nums), max(nums)        # 值域上下界，决定计数数组开多大
    count = [0] * (hi - lo + 1)          # 用 x - lo 把值映射成下标，负数和偏移都能处理

    for x in nums:
        count[x - lo] += 1               # 统计每个值出现了几次

    # 前缀和：count[i] 变成「值 <= i+lo 的元素个数」
    for i in range(1, len(count)):
        count[i] += count[i - 1]

    out = [0] * len(nums)                # 先开好结果数组，按前缀和算出的位置落座
    # 从后往前填，保证稳定性
    for x in reversed(nums):
        count[x - lo] -= 1               # 先减 1 才是空位下标：count 里存的是「该值最后一格 + 1」
        out[count[x - lo]] = x           # 落到该值的最后一个空位，倒序填才保稳定

    return out
```

- 时间 `O(n + k)`，空间 `O(k)`。
- `k` 是 `max - min + 1`。如果 `k` 远大于 `n`（例如只有 10 个数，但范围是 0 到 10^9），
  计数数组会爆炸，不能用。
- 用途：年龄、分数、颜色分类；也是基数排序的底层。

拿 `[5, 2, 9, 1, 5, 6, 3]` 走一遍：

- 计数：`lo = 1, hi = 9`，`count = [1, 1, 1, 0, 2, 1, 0, 0, 1]`（值 1..9 各出现几次，`5` 出现两次）；
- 前缀和：`count` 变成 `[1, 2, 3, 3, 5, 6, 6, 6, 7]`，`count[v - lo]` 表示「值 ≤ v 的元素个数」；
- 从后往前放：`3 → 下标 2`、`6 → 5`、`5 → 4`、`1 → 0`、`9 → 6`、`2 → 1`、最后一个 `5 → 3`，得到 `[1, 2, 3, 5, 5, 6, 9]`。

从后往前是稳定性的来源：值相同的元素，后出现的先放，最终仍然排在后面。

### 桶排序

把数据按范围分到若干个桶里，每个桶内部再排序，最后按桶的顺序拼接。

```python
# 先按值域把元素分到若干个桶，桶内各自排序，再按桶的顺序拼接
def bucket_sort(nums, bucket_count=10):
    if len(nums) <= 1:                   # 0 或 1 个元素不用分桶
        return nums[:]                   # 切片返回副本，不把入参原样交出去

    lo, hi = min(nums), max(nums)        # 需要值域才能算出每个元素进哪个桶
    if lo == hi:
        return nums[:]                   # 所有值相同，顺便避开下面的除零

    buckets = [[] for _ in range(bucket_count)]   # 列表推导建 k 个独立空桶（写成 [[]] * k 会共用同一个）
    for x in nums:
        idx = min(int((x - lo) / (hi - lo) * bucket_count), bucket_count - 1)   # min 把它夹到最后一个桶
        buckets[idx].append(x)

    out = []                             # 按桶的先后收集结果
    for bucket in buckets:
        out.extend(sorted(bucket))       # 桶内排好序后，按桶的顺序拼接
    return out
```

- 数据**均匀分布**时，每个桶约 `n / k` 个元素，总时间接近 `O(n + k)`；
- 数据全挤在一个桶里时，退化为桶内排序，最坏 `O(n²)`；
- 桶的数量通常取 `k ≈ n`。太多浪费空间，太少退化成普通排序。

### 基数排序

从最低位到最高位，依次对每一位做一次**稳定**的计数排序。
因为低位已经排好，高位排序时相同高位的元素会保持低位的相对顺序。

```python
def radix_sort(nums):
    if not nums:                         # 空数组没有位可排
        return []

    out = nums[:]                        # 复制一份，不改动传入的列表
    exp = 1                              # exp 是当前处理的位权：1、10、100……
    while max(out) // exp > 0:           # 最大数在这一位还有值就继续，超过最高位时退出
        out = counting_sort_by_digit(out, exp)   # 每一趟都必须稳定，否则上一趟的结果会被打乱
        exp *= 10                        # 换到下一位
    return out


def counting_sort_by_digit(nums, exp):
    count = [0] * 10                     # 十进制只有 10 种数字
    for x in nums:
        count[(x // exp) % 10] += 1      # 先整除去掉低位，再取余拿到这一位

    for i in range(1, 10):
        count[i] += count[i - 1]         # 前缀和：变成「该数字最后一个位置 + 1」

    out = [0] * len(nums)
    for x in reversed(nums):             # 从后往前填，同样的数字里后出现的仍排在后面
        digit = (x // exp) % 10
        count[digit] -= 1
        out[count[digit]] = x            # 放进这一位排序后的位置
    return out
```

- 时间 `O(d × (n + 10))`，`d` 是最大位数；
- 空间 `O(n + 10)`；
- 只适用于非负整数（负数可以先整体平移，或按符号分组处理）；
- 稳定：每一位的计数排序都从后往前填。

以 `[170, 45, 75, 90, 802, 24, 2, 66]` 为例，`exp = 1`（个位）时排成 `[170, 90, 802, 2, 24, 45, 75, 66]`；`exp = 10`（十位）在这份结果上再排一次；`exp = 100`（百位）排第三次，最终得到 `[2, 24, 45, 66, 75, 90, 170, 802]`。

每一趟都必须是稳定排序：十位相同的两个数，要保持个位那一趟排好的先后；否则上一趟的工作会被覆盖。

## 字典序：一种比较规则

字典序不是某种排序算法，而是**两个序列谁大谁小**的规则：从第 1 位开始逐位比，第一处不同就决定大小；如果前面全部相同，短的更小。

```text
[0, 4] < [1, 3]        # 第 1 位 0 < 1
[1, 2] < [1, 10]       # 第 1 位相同，第 2 位 2 < 10
[1, 2] < [1, 2, 0]     # 一个是另一个的前缀
"ab" < "abc"
```

比较的元素不同，结果就可能不同：

- **整数序列按数值比**：`2 < 10`，所以 `[1, 2] < [1, 10]`；
- **字符串按字符编码比**：先比第 1 个字符的码点，`'1' < '2' < 'A' < 'a'`，所以 `"10" < "2"`，而且大写字母排在小写字母前面。

Python 的 `list`、`tuple`、`str` 默认就用这套规则：

```python
sorted([[1, 10], [1, 2], [0, 4]])   # [[0, 4], [1, 2], [1, 10]]
sorted(["10", "2", "A", "a"])       # ['10', '2', 'A', 'a']
```

这也是为什么 `sorted(words, key=lambda w: (len(w), w))` 表示「先按长度，长度相同再按字典序」：元组的第一项比完，第二项自动按字符串的字典序接着比。

题目要求「按字典序输出」时，通常不需要专门排序：只要按位的枚举顺序是对的，结果就是字典序。[P5518 分苹果](../problems/codefun2000/huawei-non-ai/P5518.md) 先让第 1 个人从 0 枚举到剩余数，再让第 2 个人在每种取值里从 0 枚举 —— 这正是逐位比较的展开顺序，所以收集到的方案天然升序；把内层循环反过来写，得到的就是降序，此时才需要再排一次。

## Python 内置排序

Python 的 `list.sort()` 和 `sorted()` 使用 **Timsort**（归并 + 插入的混合）：

- 稳定；
- 对部分有序数据接近 `O(n)`；
- 最坏 `O(n log n)`；
- `key` 函数只对每个元素调用一次，结果被缓存（decorate-sort-undecorate）。

```python
nums.sort()                          # 原地排序，返回 None
arr = sorted(nums)                   # 返回新列表
nums.sort(reverse=True)              # 降序
words.sort(key=len)                  # 按长度
pairs.sort(key=lambda p: (p[1], -p[0]))   # 多关键字：第二列升序，第一列降序
```

需要自定义比较逻辑时：

```python
from functools import cmp_to_key

# 返回负数表示 a 排前面，正数表示 b 排前面，0 表示两者相等
def compare(a, b):
    if a[0] != b[0]:                 # 第一列不同时由第一列决定先后
        return a[0] - b[0]           # 第一列升序
    return b[1] - a[1]               # 第一列相同，第二列降序

nums.sort(key=cmp_to_key(compare))   # 每次比较都要调用一次，比 key 慢；能用 key 就别用它
```

`cmp_to_key` 要求比较函数满足**严格弱序**：
`compare(a, a) == 0`，且不能出现 `a < b`、`b < c` 但 `c < a` 这种循环。
比较函数写错时，Python 不会报错，只会给出一个「看起来排过但顺序奇怪」的结果。

## 怎么选排序算法

| 场景 | 推荐 | 原因 |
| --- | --- | --- |
| 日常开发 | `sorted()` / `list.sort()` | Timsort，稳定且高度优化 |
| 小数组（n < 64） | 插入排序 | 常数小，实际比归并/快排快 |
| 近乎有序 | 插入排序 / Timsort | 接近 O(n) |
| 需要稳定 | 归并排序 / Timsort | 相等元素保持原顺序 |
| 内存敏感 | 堆排序 / 快速排序 | 原地，额外空间 O(1) / O(log n) |
| 链表 | 归并排序 | 不需要随机访问，可做到 O(1) 额外空间 |
| Top K / 第 K 大 | 堆 / 快速选择 | O(n log k) 或平均 O(n) |
| 数据范围小的整数 | 计数排序 | O(n + k)，接近线性 |
| 固定位数的整数 | 基数排序 | O(d(n + b)) |
| 数据分布均匀的浮点数 | 桶排序 | 平均 O(n) |
| 最坏情况也要 O(n log n) | 归并 / 堆排序 | 快排最坏会退化 |

## 复杂度小结

- **比较排序的下界是 `Ω(n log n)`。** 归并、快排、堆排序都达到了这个下界（快排是平均意义下）；
  想再快，只能利用数据的额外结构，比如值域小（计数）、分布均匀（桶）、位数固定（基数）。
- **时间与空间的取舍：** 归并稳定但要 `O(n)` 额外空间；快排原地、平均最快，但最坏会退化且不稳定；
  堆排序最坏也有 `O(n log n)` 保证，常数更大。
- **稳定性来自「相等时怎么处理」：** 归并的 `<=`、插入的严格 `>`、冒泡的严格 `>` 都是在保护相等元素的相对顺序；
  选择排序的交换、快排的 partition、堆的交换则会破坏它。

## 易错点

- ❌ **把稳定性当成默认属性**：快排、堆排、选择排序都不稳定，多关键字排序时要用 `key` 元组或稳定排序。
- ❌ **比较函数不满足严格弱序**：`cmp_to_key` 里出现 `<=` 返回 0 以外的值，可能得到错误的顺序。
- ❌ **快排不随机化**：对已经有序的数组取端点做 pivot，直接退化为 `O(n²)`。
- ❌ **快排递归深度**：最坏 `O(n)` 层，Python 递归限制约 1000，大数组可能栈溢出。
- ❌ **归并排序忘记 `<=`**：写成 `<` 会破坏稳定性。
- ❌ **计数排序范围过大**：`max - min` 很大时内存爆炸，应先判断 `k` 与 `n` 的关系。
- ❌ **基数排序处理负数**：`(x // exp) % 10` 对负数的结果不是期望的十进制位，需要先平移或按符号分组。
- ❌ **边遍历边修改列表**：排序会改变下标，遍历中 `pop` / `insert` 极易越界。
- ❌ **把字符串当数字排序**：`sorted(['10', '2', '1'])` 得到 `['1', '10', '2']`，需要 `key=int`。

## 相关题目

- [148. 排序链表](../problems/leetcode/0148_sort_list.md)
- [75. 颜色分类](../problems/leetcode/0075_sort_colors.md)
- [215. 数组中的第 K 个最大元素](../problems/leetcode/0215_kth_largest_element_in_an_array.md)
- [347. 前 K 个高频元素](../problems/leetcode/0347_top_k_frequent_elements.md)
- [56. 合并区间](../problems/leetcode/0056_merge_intervals.md)
- [406. 根据身高重建队列](../problems/leetcode/0406_queue_reconstruction_by_height.md)
- [49. 字母异位词分组](../problems/leetcode/0049_group_anagrams.md)

## 相关模式

- [查找算法](search.md)：排序是二分的前提，快速选择是二分的亲戚。
- [贪心](greedy.md)：大量贪心题的第一步是排序。
- [双指针](two_pointers.md)：有序数组上的两数之和、去重。
- [哈希映射](hash_map.md)：计数排序之外的另一种「按值索引」。
- [堆与优先队列](../data-structures/heap.md)：Top K 的常用工具。

## 算法可视化

下面有三个播放器，输入同一组数 `5,2,9,1,5,6,3`（逗号分隔），可以换成自己的数组。

**冒泡排序**：右侧深色部分是「已经排好的后缀」，每一轮都在缩短。把输入改成已经有序的
`1,2,3,4,5`，第一轮没有发生交换，算法会立刻结束 —— 这就是冒泡的最好情况 `O(n)`。

**归并排序**：先一路拆到单元素，再两两合并。注意合并时总是先取较小的一方，
相等时取左边（`<=`），这就是归并稳定的原因。

**快速排序**：每一轮选一个 pivot，把小于它的放左边、大于它的放右边，pivot 落位后就不再移动。
观察 pivot 的位置如何把数组切成两段，再分别递归。输入里有两个 `5`，
可以留意它们相对顺序的变化 —— 快排是不稳定的。
