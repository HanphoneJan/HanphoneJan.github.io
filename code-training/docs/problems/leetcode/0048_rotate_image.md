---
title: 48. 旋转图像
platform: LeetCode
difficulty: Medium
id: 48
url: https://leetcode.cn/problems/rotate-image/
tags:
  - 数组
  - 矩阵
  - 数学
patterns: []
date_added: 2026-03-25
---

# 48. 旋转图像

## 题目描述

给定一个 n × n 的二维矩阵 `matrix` 表示一个图像。请你将图像顺时针旋转 90 度。

你必须在**原地**旋转图像，这意味着你需要直接修改输入的二维矩阵。请不要使用另一个矩阵来旋转图像。

## 示例

**示例 1：**
```
输入：matrix = [[1,2,3],[4,5,6],[7,8,9]]
输出：[[7,4,1],[8,5,2],[9,6,3]]
```

**示例 2：**
```
输入：matrix = [[5,1,9,11],[2,4,8,10],[13,3,6,7],[15,14,12,16]]
输出：[[15,13,2,5],[14,3,4,1],[12,6,8,9],[16,7,10,11]]
```

---

## 解题思路

### 第一步：理解问题本质

顺时针旋转 90 度的坐标变换：
- 原位置 `(i, j)` → 新位置 `(j, n-1-i)`

### 解法一：按圈四角轮换（原地）

**思路**：一圈一圈地旋转，从外到内。每一圈里，上、右、下、左四条边上的四个位置组成一组，按顺时针方向轮换，只需要一个临时变量。

```python
from typing import List

class Solution:
    def rotate(self, matrix: List[List[int]]) -> None:
        n = len(matrix)
        top, bottom, left, right = 0, n - 1, 0, n - 1

        while top < bottom and left < right:
            for i in range(right - left):
                # 保存上边元素
                tmp = matrix[top][left + i]
                # 左边 -> 上边
                matrix[top][left + i] = matrix[bottom - i][left]
                # 下边 -> 左边
                matrix[bottom - i][left] = matrix[bottom][right - i]
                # 右边 -> 下边
                matrix[bottom][right - i] = matrix[top + i][right]
                # 上边 -> 右边
                matrix[top + i][right] = tmp

            top += 1
            bottom -= 1
            left += 1
            right -= 1
```

**优点**：原地修改，空间复杂度 O(1)
**缺点**：代码较复杂，容易出错

### 解法二：转置 + 行翻转

**核心洞察**：
- 转置：行列互换
- 行翻转：每行逆序
- 这两个操作的组合等价于顺时针旋转 90 度

**算法步骤**：
1. 转置矩阵：`matrix[i][j]` 和 `matrix[j][i]` 交换
2. 每行翻转：反转每一行

**为什么正确**：
```
原始：          转置后：        行翻转后（结果）：
1 2 3           1 4 7           7 4 1
4 5 6     ->    2 5 8     ->    8 5 2
7 8 9           3 6 9           9 6 3
```

完整实现见「完整代码实现」：转置只遍历对角线右上方（`j` 从 `i + 1` 开始），所以每个元素只换一次。本页开头的坐标变换已经说明，两步接起来就是 `(i, j) → (j, n-1-i)`。

---

## 完整代码实现

```python
from typing import List

class Solution:
    """
    旋转图像 - 转置 + 行翻转

    核心思想：
    顺时针旋转 90 度 = 转置 + 行翻转

    坐标变换：
    (i, j) → (j, i) 【转置】→ (j, n-1-i) 【行翻转】

    算法步骤：
    1. 转置矩阵：遍历对角线上方元素，与对称位置交换
    2. 行翻转：反转每一行

    时间复杂度：O(n²)，需要访问每个元素两次
    空间复杂度：O(1)，原地修改
    """

    def rotate(self, matrix: List[List[int]]) -> None:
        n = len(matrix)

        # 第一步：转置矩阵
        for i in range(n):
            for j in range(i + 1, n):
                matrix[i][j], matrix[j][i] = matrix[j][i], matrix[i][j]

        # 第二步：每行翻转
        for i in range(n):
            matrix[i].reverse()
```

---

## 示例推演

以 `matrix = [[1,2,3],[4,5,6],[7,8,9]]` 为例：

下面 5 个关键帧把「转置 + 行翻转」拆开看：橙色是本帧对调的两格，蓝色是还要交换的对称对（转置之后是已转置的格），灰色是对角线——它在整个转置里原地不动。

![旋转图像示例 1 的 5 个关键帧：先只换对角线上方 3 对完成转置，再把每行首尾对调，得到顺时针 90 度的结果](/diagrams/48-rotate-image.png)

转置把 `(i, j)` 挪到 `(j, i)`，行翻转再把列号换成 `n-1-j`，两步接起来正好是 `(i, j) → (j, n-1-i)`，也就是顺时针 90°。

**初始状态**：
```
1 2 3
4 5 6
7 8 9
```

**第一步：转置**
```
1 4 7
2 5 8
3 6 9
```

**第二步：行翻转**
```
7 4 1
8 5 2
9 6 3
```

**结果**：顺时针旋转 90 度成功

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 原地旋转 | O(n²) | O(1) | 代码复杂 |
| **转置+翻转（最优）** | **O(n²)** | **O(1)** | 代码简洁 |

---

## 易错点总结

### 1. 转置时遍历了整个方阵

`for j in range(i + 1, n)` 写成 `for j in range(n)`，每对 `(i, j)` 会被交换两次，转置这一步等于没做；再执行反转每行，示例 1 会得到 `[[3,2,1],[6,5,4],[9,8,7]]`，而正确答案是 `[[7,4,1],[8,5,2],[9,6,3]]`。转置只该处理对角线右上方那一半。

## 扩展思考

### 1. 如果要求逆时针旋转 90 度？

```python
# 方法1：转置 + 列翻转
for j in range(n // 2):
    for i in range(n):
        matrix[i][j], matrix[i][n-1-j] = matrix[i][n-1-j], matrix[i][j]

# 方法2：行翻转 + 转置
```

### 2. 顺时针旋转 90 度的坐标变换公式？
```
new_i = j
new_j = n - 1 - i
```

---

## 相关题目

- [54. 螺旋矩阵](https://leetcode.cn/problems/spiral-matrix/)
- [59. 螺旋矩阵 II](https://leetcode.cn/problems/spiral-matrix-ii/)
