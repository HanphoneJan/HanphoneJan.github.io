---
title: 240. 搜索二维矩阵 II
platform: LeetCode
difficulty: Medium
id: 240
url: https://leetcode.cn/problems/search-a-2d-matrix-ii/
tags:
  - 数组
  - 二分查找
  - 分治
  - 矩阵
patterns:
  - ../../patterns/recursion.md
  - ../../patterns/search.md
date_added: 2026-04-09
---

# 240. 搜索二维矩阵 II

## 题目描述

编写一个高效的算法来搜索 `m x n` 矩阵 `matrix` 中的一个目标值 `target`。该矩阵具有以下特性：

- 每行的元素从左到右升序排列
- 每列的元素从上到下升序排列

**示例 1：**

```
输入: matrix = [
  [1,   4,  7, 11, 15],
  [2,   5,  8, 12, 19],
  [3,   6,  9, 16, 22],
  [10, 13, 14, 17, 24],
  [18, 21, 23, 26, 30]
], target = 5
输出: true
```

**示例 2：**

```
输入: matrix = [
  [1,   4,  7, 11, 15],
  [2,   5,  8, 12, 19],
  [3,   6,  9, 16, 22],
  [10, 13, 14, 17, 24],
  [18, 21, 23, 26, 30]
], target = 20
输出: false
```

**提示：**
- `m == matrix.length`
- `n == matrix[i].length`
- `1 <= n, m <= 300`
- `-10^9 <= matrix[i][j] <= 10^9`
- 每行的所有元素保证互不相同
- 每列的所有元素保证互不相同

---

## 解题思路

### 第一步：理解问题本质

矩阵具有两个方向的单调性：
- 水平方向：从左到右递增
- 垂直方向：从上到下递增

这种"二维有序"的特性意味着我们可以从特殊位置开始搜索，利用单调性排除大量元素。

### 先想到的做法：逐格扫描

遍历整个矩阵，逐个比较元素。结果一定对，但没有用到任何有序性，300×300 也要走满 9 万格。

```python
def searchMatrix_brute(matrix, target):
    # 行数、列数分开取，后面两层循环要把整个矩阵走一遍
    m, n = len(matrix), len(matrix[0])
    for i in range(m):
        for j in range(n):
            if matrix[i][j] == target:
                # 命中就立刻返回，不必再比较剩下的元素
                return True
    # 全部走完都没命中，说明目标不存在
    return False
```

**为什么不够好？**
- 时间复杂度 O(m*n)，没有利用矩阵的有序性
- 对于 300x300 的矩阵，最多需要 90000 次比较

### 解法一：逐行二分

对每一行进行二分查找。完整实现是「完整代码实现」里的 `searchMatrix_binary_search`。

```python
# bisect_left 返回第一个 >= target 的下标，正好用来做存在性判断
import bisect

def searchMatrix_binary_search(matrix, target):
    m, n = len(matrix), len(matrix[0])
    # 逐行二分：每一行都有序，行内定位只需要 O(log n)
    for i in range(m):
        # 这一行里第一个不小于 target 的位置
        idx = bisect.bisect_left(matrix[i], target)
        # 先防越界，再确认该位置的值真的等于 target
        if idx < n and matrix[i][idx] == target:
            return True
    return False
```

**复杂度分析：**
- 时间复杂度 O(m * log n) - 对 m 行分别二分
- 空间复杂度 O(1)

### 解法二：Z 字形搜索

完整实现是「完整代码实现」里的 `searchMatrix`：`(x, y)` 从右上角出发，大了 `y -= 1`，小了 `x += 1`。

从矩阵的右上角开始搜索，利用矩阵的单调性决定搜索方向。

**为什么选择右上角？**
- 右上角的元素是一行中最大的、一列中最小的
- 从右上角出发，可以明确排除一行或一列

**搜索策略：**
- 当前值 > target：向左移动（减小）
- 当前值 < target：向下移动（增大）
- 当前值 == target：找到目标

---

## 完整代码实现

```python
from typing import List
import bisect


class Solution:
    """
    240. 搜索二维矩阵 II

    核心思路：
    利用矩阵的排序特性：每行从左到右递增，每列从上到下递增。

    解法一：逐行二分查找
    - 对每一行进行二分查找，时间复杂度 O(m * log n)

    解法二：从右上角开始搜索（Z字形搜索）
    - 从矩阵右上角 (0, n-1) 开始
    - 如果当前值 > target，向左移动（列减1）
    - 如果当前值 < target，向下移动（行加1）
    - 如果相等，返回 True

    时间复杂度: 逐行二分 O(m * log n)；Z 字形 O(m + n)
    空间复杂度: O(1) - 只使用常数额外空间
    """

    # 解法一：逐行二分查找，时间复杂度 O(m * log n)
    def searchMatrix_binary_search(self, matrix: List[List[int]], target: int) -> bool:
        m = len(matrix)
        n = len(matrix[0])
        for i in range(m):
            idx = bisect.bisect_left(matrix[i], target)
            if idx < len(matrix[i]) and matrix[i][idx] == target:
                return True
        return False

    # 解法二：Z字形搜索，时间复杂度 O(m + n)
    def searchMatrix(self, matrix: List[List[int]], target: int) -> bool:
        m, n = len(matrix), len(matrix[0])
        # 从右上角开始
        x, y = 0, n - 1

        while x < m and y >= 0:
            if matrix[x][y] == target:
                return True
            elif matrix[x][y] > target:
                # 当前值太大，向左移动（减小）
                y -= 1
            else:
                # 当前值太小，向下移动（增大）
                x += 1

        return False
```

---

## 示例推演

以示例 1 为例，`target = 5`：

```
初始位置: (0, 4) = 15

步骤 1: matrix[0][4] = 15 > 5，向左移动
       位置: (0, 3) = 11

步骤 2: matrix[0][3] = 11 > 5，向左移动
       位置: (0, 2) = 7

步骤 3: matrix[0][2] = 7 > 5，向左移动
       位置: (0, 1) = 4

步骤 4: matrix[0][1] = 4 < 5，向下移动
       位置: (1, 1) = 5

步骤 5: matrix[1][1] = 5 == 5，找到目标！
       返回 True
```

五帧看灰色区域怎么长出来：橙格是当前格，灰色整列 / 整行是这一步排除掉的。

![从右上角出发，比目标大就往左，小就往下](/diagrams/240-search-a-2d-matrix-ii.png)

所以每走一步至少排除一整行或一整列，最多 `m + n` 步。

以示例 2 为例，`target = 20`：

```
初始位置: (0, 4) = 15

步骤 1: 15 < 20，向下 -> (1, 4) = 19
步骤 2: 19 < 20，向下 -> (2, 4) = 22
步骤 3: 22 > 20，向左 -> (2, 3) = 16
步骤 4: 16 < 20，向下 -> (3, 3) = 17
步骤 5: 17 < 20，向下 -> (4, 3) = 26
步骤 6: 26 > 20，向左 -> (4, 2) = 23
步骤 7: 23 > 20，向左 -> (4, 1) = 21
步骤 8: 21 > 20，向左 -> (4, 0) = 18
步骤 9: 18 < 20，向下 -> x = 5，超出边界

返回 False
```

**关键观察：**
- 每次比较都能排除一行或一列
- 最多移动 m + n 步

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 逐格扫描 | O(m*n) | O(1) | 遍历整个矩阵 |
| 逐行二分 | O(m*log n) | O(1) | 对每行分别二分查找 |
| Z 字形搜索（最优） | O(m+n) | O(1) | 从右上角开始，每步排除一行或一列 |

---

## 易错点总结

1. **必须从右上角或左下角出发**：从左上角出发时右边和下边都更大，`target` 比当前值大时无法确定该往哪走。
2. **循环条件是 `x < m and y >= 0`**：`y` 只减，写成 `y > 0` 会漏掉最左一列；`x` 写成 `<= m` 会越界。
3. **移动方向只看当前值与 `target` 的大小**：`matrix[x][y] > target` 就 `y -= 1`，否则 `x += 1`。方向写反时，坐标会朝数值相同的方向移动，永远走不到 `target`。

## 扩展思考

### 1. 相关题目

- [74. 搜索二维矩阵](https://leetcode.cn/problems/search-a-2d-matrix/) - 矩阵整体有序，可以用两次二分
- [378. 有序矩阵中第 K 小的元素](https://leetcode.cn/problems/kth-smallest-element-in-a-sorted-matrix/) - 类似思路

### 2. 变体问题

**如果矩阵每行每列都严格递增，能否做到 O(log(m*n))？**

不能。240 这种矩阵不能按行拉平成一个有序数组：上一行的末尾可能比下一行的开头大（示例里第一行末尾是 15，第二行开头是 2），所以「先二分找行、再在行内二分」没有依据，目标可能落在任何一行。能做到 O(log(m*n)) 的是 74 题那种更强的条件——每一行的第一个元素都大于上一行的最后一个元素，整个矩阵按行拉平后全局有序。240 在这种「行、列各自有序」的条件下，标准解法就是上面的 Z 字形搜索，O(m+n)。

### 3. 左下角开始同样有效

从左下角开始：
- 当前值 > target：向上移动（减小）
- 当前值 < target：向右移动（增大）
