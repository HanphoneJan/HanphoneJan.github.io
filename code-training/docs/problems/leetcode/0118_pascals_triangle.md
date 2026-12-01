---
title: 118. 杨辉三角
platform: LeetCode
difficulty: Easy
id: 118
url: https://leetcode.cn/problems/pascals-triangle/
tags:
  - 数组
  - 动态规划
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
date_added: 2026-04-03
date_reviewed: []
---

# 0118. 杨辉三角

## 题目描述

给定一个非负整数 `numRows`，生成「杨辉三角」的前 `numRows` 行。

在「杨辉三角」中，每个数是它左上方和右上方的数的和。

## 示例

**示例 1：**
```
输入：numRows = 5
输出：[[1],[1,1],[1,2,1],[1,3,3,1],[1,4,6,4,1]]
```

**示例 2：**
```
输入：numRows = 1
输出：[[1]]
```

---

## 解题思路

### 问题分析

杨辉三角有两个明显的特点：
1. 每行的第一个和最后一个元素都是 `1`
2. 其他位置的元素 = 上一行的前一列 + 上一行的当前列

用公式表示就是：`triangle[i][j] = triangle[i-1][j-1] + triangle[i-1][j]`

### 方法一：按定义逐格计算

直接按定义，先初始化一个全 0 的三角形，然后根据上一行逐个计算每个元素。

```python
def generate(numRows):
    # 行数非正时没有任何一行可生成
    if numRows <= 0:
        return []
    triangle = []
    for i in range(numRows):
        # 第 i 行有 i+1 个数，先开好长度
        row = [0] * (i + 1)
        # 首尾固定为 1，它们没有「左上 + 右上」两个来源
        row[0] = row[-1] = 1
        # 只有中间元素需要由上一行相加得到
        for j in range(1, i):
            row[j] = triangle[i-1][j-1] + triangle[i-1][j]
        triangle.append(row)
    return triangle
```

这其实已经是比较优的解法了，时间复杂度 `O(numRows²)`，空间复杂度 `O(numRows²)`（用于存储结果）。

### 方法二：全 1 初始化（推荐）

利用「每行初始化时所有元素都是 1」这个特性，直接创建全 1 数组，只修改中间元素。

```python
def generate(numRows):
    triangle = []
    for i in range(numRows):
        # 先全部填 1：首尾正好就是 1，中间的 1 稍后会被真正的值覆盖
        row = [1] * (i + 1)
        # 只改中间；j 停在 i-1，因为最后一格是右边界不必算
        for j in range(1, i):
            row[j] = triangle[i-1][j-1] + triangle[i-1][j]
        triangle.append(row)
    return triangle
```

### 更简洁的写法：列表推导式

这道题的时间复杂度已经到了下界，因为结果本身就有 `O(numRows²)` 个元素，任何算法都必须至少生成这么多输出。代码层面还能写得更短：

```python
# 一次性把每行都铺成 1，首尾元素就此定好
c = [[1] * (i + 1) for i in range(numRows)]
# 从第 3 行（下标 2）起才有中间元素需要计算
for i in range(2, numRows):
    for j in range(1, i):
        c[i][j] = c[i - 1][j - 1] + c[i - 1][j]
```

---

## 完整代码实现

```python
from typing import List

class Solution:
    """
    118. 杨辉三角 - 动态规划

    核心思想：
    杨辉三角的每个数字都等于它上方两数之和。
    1. 每行的第一个和最后一个元素为 1
    2. 其他元素 = 上一行的前一列 + 上一行的当前列

    时间复杂度：O(numRows²)
    空间复杂度：O(numRows²)，存储结果
    """

    def generate(self, numRows: int) -> List[List[int]]:
        if numRows <= 0:
            return []

        triangle = []

        for i in range(numRows):
            # 创建当前行，初始化为1（首尾元素保持为1）
            row = [1] * (i + 1)

            # 计算中间元素
            for j in range(1, i):
                row[j] = triangle[i - 1][j - 1] + triangle[i - 1][j]

            triangle.append(row)

        return triangle
```

---

## 示例推演

以 `numRows = 4` 为例：

**i = 0**：创建 `[1]`，无中间元素，triangle = `[[1]]`

**i = 1**：创建 `[1, 1]`，无中间元素，triangle = `[[1], [1, 1]]`

**i = 2**：创建 `[1, 1, 1]`
- j = 1：`row[1] = triangle[0][0] + triangle[0][1] = 1 + 0`？不对。

实际上 `triangle[0]` 只有 `[1]`，没有 `triangle[0][1]`。但在代码中，当 `i = 2` 时 `j` 的范围是 `range(1, 2)`，只有 `j = 1`：
- `row[1] = triangle[1][0] + triangle[1][1] = 1 + 1 = 2`

triangle = `[[1], [1, 1], [1, 2, 1]]`

**i = 3**：创建 `[1, 1, 1, 1]`
- j = 1：`row[1] = triangle[2][0] + triangle[2][1] = 1 + 2 = 3`
- j = 2：`row[2] = triangle[2][1] + triangle[2][2] = 2 + 1 = 3`

最终结果：`[[1], [1, 1], [1, 2, 1], [1, 3, 3, 1]]`

示例 1 要的是 5 行，把第 4 行也按同一套加法铺上去：绿格是本帧新算出的，橙格是加出它的那两个来源。

![五行逐行相加：1+3、3+3、3+1 得到 4、6、4，首尾始终是 1](/diagrams/118-pascals.png)

所以第 `i` 行的第 `j` 格只读上一行的 `j-1` 与 `j` 两格，上一行其余的值连碰都不用碰。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 逐行递推 | O(numRows²) | O(numRows²) | 结果本身就需要这么多空间 |
| 逐行递推（最优） | O(numRows²) | O(numRows²) | 结果本身就要这么多空间 |

---

## 易错点总结

### 1. 越界问题

j 的循环范围必须是 `range(1, i)`，不能是 `range(1, i+1)`，否则会访问 `triangle[i-1][i]` 导致越界。

### 2. 特殊情况

`numRows <= 0` 时应该返回空列表。

### 3. 初始化技巧

用 `[1] * (i + 1)` 初始化比先创建全 0 再设首尾更加简洁。

---

## 扩展思考

### 如果只需要生成第 n 行怎么办？

可以只用 `O(n)` 额外空间，滚动更新一维数组。

```python
def getRow(rowIndex):
    row = [1] * (rowIndex + 1)
    for i in range(2, rowIndex + 1):
        # 必须从右往左更新：row[j-1] 还是上一行的值，从左往右会被本轮覆盖
        for j in range(i - 1, 0, -1):
            row[j] += row[j - 1]
    return row
```

## 相关题目

- [119. 杨辉三角 II](https://leetcode.cn/problems/pascals-triangle-ii/)
