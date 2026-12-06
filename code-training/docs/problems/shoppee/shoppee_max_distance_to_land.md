---
title: 地图分析 · 0 到最近 1 的最大距离
platform: Shopee
difficulty: 中等
id: shopee-max-distance-to-land
url: https://leetcode.cn/problems/as-far-from-land-as-possible/
tags:
  - 广度优先搜索
  - 多源 BFS
  - 矩阵
topics: []
patterns:
  - ../../patterns/bfs.md
date_added: 2026-09-20
date_reviewed: []
---

# 地图分析 · 0 到最近 1 的最大距离

> 虾皮（Shopee）笔试编程题 · 核心代码模式（原题：LeetCode 1162 地图分析）

## 题目描述

给定一个 `m × n` 的二维网格 `grid`，其中每个格子的取值是 `0` 或 `1`：

- `0` 表示**海洋**；
- `1` 表示**陆地**。

对每一个海洋格子（`0`），计算它到**最近的陆地格子（`1`）**的距离。这里的距离指最短路径长度：只能沿着上、下、左、右四个方向移动，每移动一格距离 `+1`。

请返回所有海洋格子中，这个距离的**最大值**。如果网格上**只有陆地或者只有海洋**，请返回 `-1`。

## 输入格式

- 一个 `m × n` 的二维数组 `grid`，元素为 `0` 或 `1`。

## 输出格式

- 一个整数：所有海洋格子到最近陆地距离的最大值；若没有海洋或没有陆地，返回 `-1`。

## 示例

### 示例 1

**输入：**
```
grid = [
  [1, 0, 1],
  [0, 0, 0],
  [1, 0, 1]
]
```

**输出：**
```
2
```

**说明：**
海洋格子 `(1,1)` 到最近的陆地（四角的 `1` 之一）距离为 `2`，是全部海洋格子中的最大值。

### 示例 2

**输入：**
```
grid = [
  [1, 0, 0],
  [0, 0, 0],
  [0, 0, 0]
]
```

**输出：**
```
4
```

**说明：**
最远的海洋格子是右下角 `(2,2)`，到陆地 `(0,0)` 的距离为 `4`。

### 示例 3

**输入：**
```
grid = [[0, 0, 0], [0, 0, 0]]
```

**输出：**
```
-1
```

**说明：**
全是海洋，没有任何陆地，返回 `-1`。

---

## 解题思路

### 这题问的是多源最短路

对每个海洋格子，要求"到最近陆地的最短距离"，再在这些距离中取最大值。即：

```
答案 = max( 每个 0 格子 到最近 1 格子的最短路径长度 )
```

这是一个"网格图上的多源最短路"问题。多个"源点"（所有陆地）同时向外扩展，计算每个点到最近源点的距离。

### 解法一：枚举海洋格子，和每块陆地算曼哈顿距离

**思路：** 枚举每个海洋格子，再遍历所有陆地格子，直接计算曼哈顿距离取最小。

```python
class Solution:
    def maxDistance(self, grid):
        m, n = len(grid), len(grid[0])
        # 先把所有陆地坐标收集起来，后面每个海洋格子都要和它们逐个比距离
        lands = [(i, j) for i in range(m) for j in range(n) if grid[i][j] == 1]
        # 没有陆地，或全是陆地，都不存在"海洋到陆地"的距离
        if not lands or len(lands) == m * n:
            return -1
        ans = -1
        for i in range(m):
            for j in range(n):
                if grid[i][j] == 0:
                    # 只能上下左右走，最短步数就是行列差之和（曼哈顿距离）
                    d = min(abs(i - x) + abs(j - y) for x, y in lands)
                    ans = max(ans, d)
        return ans
```

网格里没有障碍，任意两点间的最短步数确实等于行列差之和，所以这份代码的结果是对的 —— 慢在比较次数：每个海洋格子都要扫一遍所有陆地，时间复杂度 **O(m²·n²)**，m=n=100 就是 1 亿次，网格再大完全不可行。

### 另一种量法：每个海洋各搜一次 BFS

距离也可以不靠坐标差、直接量出来：对每个 `0` 格子做一次 BFS（Breadth-First Search，广度优先搜索），第一个访问到的 `1` 格子的层数就是它到最近陆地的距离；对所有结果取最大值。

**代价：** 单个 BFS 最坏 O(m·n)，共 O(m·n) 个海洋格子，总复杂度 **O(m²·n²)**，和曼哈顿那版同阶，并没有变快 —— 所以它同样只是一条基线。但它揭示了下面要用的关键点：**BFS 的层数天然等于最短距离**，只要让所有陆地同时起步，就能一次扫完。

```python
from collections import deque


def max_distance_bfs_each(grid):
    """对每个海洋格子单独 BFS 到最近的陆地；只作基线，大数据会超时。"""
    m, n = len(grid), len(grid[0])
    has_land = any(v == 1 for row in grid for v in row)
    has_water = any(v == 0 for row in grid for v in row)
    if not has_land or not has_water:
        return -1

    def bfs(si, sj):
        q = deque([(si, sj, 0)])
        seen = {(si, sj)}
        while q:
            i, j, d = q.popleft()
            if grid[i][j] == 1:
                return d
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ni, nj = i + di, j + dj
                if 0 <= ni < m and 0 <= nj < n and (ni, nj) not in seen:
                    seen.add((ni, nj))
                    q.append((ni, nj, d + 1))

    ans = -1
    for i in range(m):
        for j in range(n):
            if grid[i][j] == 0:
                ans = max(ans, bfs(i, j))
    return ans
```

### 解法二：所有陆地一起做多源 BFS（最优）

**思路：** 把**所有陆地格子同时**作为 BFS 的起点，一起向外逐层扩散。

- 第一层扩散到的海洋格子，距离为 `1`；
- 第二层扩散到的海洋格子，距离为 `2`；
- 依此类推，一个格子被访问到时所在的层数，就是它到**最近陆地**的距离。

为什么一定是"最近"？因为所有陆地同时从 0 开始扩散，BFS 保证每个格子第一次被访问到时就走了最短路径（BFS 的最短路性质）。因此：

- 最后一个被访问到的海洋格子，层数最大；
- 该层数就是题目要求的最大距离。

**实现细节：**

1. 把所有值为 `1` 的格子全部入队；
2. 若队列为空（没有陆地）或队列长度等于 `m*n`（全是陆地），返回 `-1`；
3. 按层 BFS：每处理完一层，`distance += 1`；
4. 访问到海洋格子时原地标记为 `1`（相当于"被陆地感染"），避免重复入队；
5. BFS 结束后返回 `distance`。

完整实现见「完整代码实现」。

---

## 完整代码实现

### 解法二：所有陆地一起做多源 BFS（最优）

下面的完整实现就是解法二，页面上的「跑样例」跑的也是它；解法一的完整代码在上面「解法一」小节，同样是一个完整的 `Solution` 类。

```python
from collections import deque
from typing import List

class Solution:
    def maxDistance(self, grid: List[List[int]]) -> int:
        m, n = len(grid), len(grid[0])
        # 多源 BFS：把所有陆地格子(1)都作为起点入队
        q = deque()
        for i in range(m):
            for j in range(n):
                if grid[i][j] == 1:
                    q.append((i, j))

        # 没有陆地，或没有海洋，都不存在合法答案
        if not q or len(q) == m * n:
            return -1

        directions = [(1, 0), (-1, 0), (0, 1), (0, -1)]
        distance = -1  # 记录当前 BFS 层数（即到最近陆地的距离）

        while q:
            distance += 1                     # 进入下一层
            for _ in range(len(q)):           # 只处理当前层
                x, y = q.popleft()
                for dx, dy in directions:
                    nx, ny = x + dx, y + dy
                    # 是未访问的海洋格子，就"被陆地感染"，入队
                    if 0 <= nx < m and 0 <= ny < n and grid[nx][ny] == 0:
                        grid[nx][ny] = 1      # 原地标记为已访问
                        q.append((nx, ny))

        # 最后一层处理完的格子，就是离所有陆地最远的海洋格子
        return distance
```

> 笔试环境为"核心代码模式"，只需实现类方法；本地测试时在 `if __name__ == "__main__":` 中补充测试用例即可（见 `code-training/shoppee/shoppee_max_distance_to_land.py`）。

---

## 示例推演

以**示例 1**为例，`grid = [[1,0,1],[0,0,0],[1,0,1]]`：

```
初始：
1 0 1
0 0 0
1 0 1
```

**初始化：** 四个角的陆地全部入队，`distance = -1`。

**第 1 层（distance = 0）：** 处理四块陆地，把相邻的海洋格子 `(0,1)`、`(1,0)`、`(1,2)`、`(2,1)` 全部标记并入队。

```
1 1 1
1 0 1
1 1 1   （新标成 1 的四个格子：最近距离 = 1）
```

**第 2 层（distance = 1）：** 处理这 4 个格子，只剩中心的 `(1,1)` 还是海洋，把它标成 1 入队。

**第 3 层（distance = 2）：** 弹出中心，它的四邻都已经是 1，没有新格子入队，队列空了，循环结束。

返回 `2`。

这四步画成关键帧是这样：蓝是陆地（BFS 的起点），绿是本帧刚感染的海洋，灰是更早感染的格子。

![多源 BFS 在示例 1 的 3×3 网格上扩三层：中心 (1,1) 最后被感染，返回 2](/diagrams/shoppee-max-distance.png)

每层只从上一层刚入队的格子往外扩，所以格子上的数字就是它到最近陆地的步数，最大的那个数就是答案。

验证：`(1,1)` 到最近的陆地确实需要 2 步（如 `(1,1) → (1,0) → (0,0)`），且它是所有海洋格子中距离最远的，答案正确。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 暴力（枚举 0 遍历所有 1） | O(m²·n²) | O(m·n) | 每个海洋格子扫一遍所有陆地 |
| 单源 BFS（对每个 0） | O(m²·n²) | O(m·n) | 每个海洋格子做一次 BFS |
| 多源 BFS（最优） | O(m·n) | O(m·n) | 每个格子最多入队一次 |

其中 `m`、`n` 分别为网格的行数与列数。

---

## 易错点总结

### 1. 忘了"没有陆地/没有海洋"返回 -1

- 没有陆地：`q` 为空；
- 没有海洋：`len(q) == m*n`。
两个条件都要判断，缺一不可。

### 2. 层数计数错误

`distance` 的初始值和自增时机要配合好：先自增再处理当前层，返回的就是"最后一个格子的层数"。若初始设为 `0` 会导致结果偏大 1。

### 3. 按层处理 vs 逐格处理

如果不在 `for _ in range(len(q))` 中按层推进，而是一次只 `popleft` 一个格子，`distance` 就不再是层数，而会变成出队的格子数 —— 示例 1 返回 `8` 而不是 `2`。**必须按层批量处理。**

---

## 扩展思考

- **多源 BFS 的本质：** 把"多个源点求最近距离"转化为"从超源点（一个虚拟节点连向所有陆地）出发的单源 BFS"，层数即距离。这是网格 BFS 的通用套路。
- **DP（Dynamic Programming）两遍扫描：** 本题也可以用两次动态规划（左上→右下、右下→左上）在 O(m·n) 内求出每个 0 到最近 1 的距离，不需要显式队列，可作为理解"动态规划 vs BFS"的对比练习。
- **相关题目：** [542. 01 矩阵](https://leetcode.cn/problems/01-matrix/)（求每个 0 到最近 1 的距离矩阵）、[994. 腐烂的橘子](https://leetcode.cn/problems/rotting-oranges/)（多源 BFS + 最短时间）、[286. 墙与门](https://leetcode.cn/problems/walls-and-gates/)（多源 BFS）。
- **面试追问：** 如果要求返回"最远海洋格子的坐标"而不是距离，只需在最后一层出队时记录坐标即可。

---

## 相关题目

- [542. 01 矩阵](https://leetcode.cn/problems/01-matrix/) — 多源 BFS / DP 求距离矩阵
- [994. 腐烂的橘子](https://leetcode.cn/problems/rotting-oranges/) — 多源 BFS 求最短时间
- [1162. 地图分析](https://leetcode.cn/problems/as-far-from-land-as-possible/) — 本题原题
- [286. 墙与门](https://leetcode.cn/problems/walls-and-gates/) — 多源 BFS