---
title: 45. 跳跃游戏 II
platform: LeetCode
difficulty: Medium
id: 45
url: https://leetcode.cn/problems/jump-game-ii/
tags:
  - 贪心
  - 数组
  - 动态规划
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
  - ../../patterns/greedy.md
date_added: 2026-03-23
date_reviewed: []
---

# 0045. 跳跃游戏 II

## 题目描述

给定一个长度为 `n` 的 **0 索引**整数数组 `nums`。初始位置为 `nums[0]`。

每个元素 `nums[i]` 表示从索引 `i` 向前跳转的最大长度。换句话说，如果你在 `nums[i]` 处，你可以跳转到任意 `nums[i + j]` 处:

- `0 <= j <= nums[i]`
- `i + j < n`

返回到达 `nums[n - 1]` 的最小跳跃次数。题目保证可以到达 `nums[n - 1]`。

## 示例

**示例 1：**
```
输入: nums = [2,3,1,1,4]
输出: 2
解释: 跳到最后一个位置的最小跳跃数是 2。
     从下标为 0 跳到下标为 1 的位置，跳 1 步，然后跳 3 步到达最后一个位置。
```

**示例 2：**
```
输入: nums = [2,3,0,1,4]
输出: 2
```

---

## 解题思路

### 问题分析

关键信息：
1. 可以跳 1 到 `nums[i]` 的任意长度
2. 要求**最少**跳跃次数
3. 题目保证一定能到达终点

这不是简单的"能不能到达"，而是"怎样跳次数最少"。

### 解法一：BFS（Breadth-First Search，广度优先搜索）

**BFS 思路**：
- 把每个位置看作一个节点
- 从位置 i 可以到达 `[i+1, i+nums[i]]` 范围内的所有位置
- 用BFS找最短路径

```python
from collections import deque

def jump(nums):
    n = len(nums)
    if n <= 1:
        return 0

    queue = deque([(0, 0)])  # (位置, 步数)
    visited = [False] * n
    visited[0] = True

    while queue:
        pos, steps = queue.popleft()
        # 尝试所有可能的跳跃
        for next_pos in range(pos + 1, min(pos + nums[pos] + 1, n)):
            if next_pos == n - 1:
                return steps + 1
            if not visited[next_pos]:
                visited[next_pos] = True
                queue.append((next_pos, steps + 1))
    return -1
```

时间复杂度：O(n²) - 每个位置可能扩展 O(n) 个位置

### 解法二：贪心（按层推最远边界）

完整实现见「完整代码实现」：`current_end` 是当前步数的边界，`farthest` 是下一步能到的最远处，只有 `i == current_end` 时才结算一步。

**核心思想**：把能到达的位置按步数分层。`current_end` 之内都是走 `ans` 步能到的位置；扫描这一层时只更新下一层能到的最远处 `farthest`。扫到 `current_end` 说明这一层用完了，步数加一，边界推到 `farthest`。

**关键变量**：
- `current_end`：当前这一步能到达的最远位置
- `farthest`：从当前范围出发，下一步能到达的最远位置

**算法流程**：
1. 遍历数组，维护 `farthest`（下一步能到达的最远位置）
2. 当到达 `current_end` 时，必须跳一步
3. 更新 `current_end = farthest`，继续

---

## 完整代码实现

```python
from typing import List

class Solution:
    def jump(self, nums: List[int]) -> int:
        """
        跳跃游戏 II - 贪心算法

        核心思想：每一步都跳到能覆盖最远范围的位置
        """
        n = len(nums)
        if n <= 1:
            return 0

        ans = 0           # 跳跃次数
        current_end = 0   # 当前这一步能到达的最远位置
        farthest = 0      # 下一步能到达的最远位置

        for i in range(n - 1):  # 不需要遍历到最后一个位置
            # 更新下一步能到达的最远位置
            farthest = max(farthest, i + nums[i])

            # 到达当前步数的边界，必须跳一步
            if i == current_end:
                ans += 1
                current_end = farthest  # 更新当前步数的边界

        return ans
```

---

## 示例推演

**示例**：`nums = [2,3,1,1,4]`

**初始化**：
- `ans = 0`, `current_end = 0`, `farthest = 0`

**遍历过程**：

| i | nums[i] | farthest (max) | i == current_end? | 操作 | ans | current_end |
|---|---------|----------------|-------------------|------|-----|-------------|
| 0 | 2 | max(0, 0+2) = 2 | 0 == 0 ✓ | ans=1, cur=2 | 1 | 2 |
| 1 | 3 | max(2, 1+3) = 4 | 1 == 2 ✗ | - | 1 | 2 |
| 2 | 1 | max(4, 2+1) = 4 | 2 == 2 ✓ | ans=2, cur=4 | 2 | 4 |
| 3 | 1 | max(4, 3+1) = 4 | 3 == 4 ✗ | - | 2 | 4 |

**结果**：`ans = 2`

**为什么遍历到 n-1 而不是 n？**
因为最后一个位置是终点，到达它就不需要再跳了。

四帧按上表的四行走：橙格是当前下标，下面三个数字是 `current_end`、`farthest`、`ans`。

![按当前能到哪分层，走到边界就多跳一次](/diagrams/45-jump-game-ii.png)

所以 `ans` 只在 `i == current_end` 时加一，`farthest` 只负责把下一次边界推远。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| BFS | O(n²) | O(n) | 最坏情况每个位置扩展 n 次 |
| 贪心（最优） | O(n) | O(1) | 按层扩展最远边界，一次遍历 |

---

## 易错点总结

### 1. 先扩展 `farthest`，再判断 `current_end`

```python
farthest = max(farthest, i + nums[i])   # 先更新
if i == current_end:                     # 再判断
    ans += 1
    current_end = farthest
```

顺序反过来时，`i = 0` 拿到的是初始的 `current_end = 0`，结算后边界又被这个 0 覆盖，之后 `i` 再也不会等于它；`[2,3,1,1,4]` 只会返回 1，少算一步。

### 2. 循环只到 `n - 2`

```python
for i in range(n - 1):   # 不是 range(n)
    farthest = max(farthest, i + nums[i])
```

到达最后一格时任务已经完成。多跑一轮会让 `i == current_end` 再触发一次 `ans += 1`，答案偏大 1。

## 扩展思考

### 1. 如果要求输出具体的路径？

需要记录每个位置的"前驱"，回溯得到路径。

### 2. 如果改为"最多能跳多远"？

这就是 [55. 跳跃游戏]，只需要判断 `max_reach >= n-1`。

### 3. 贪心算法的正确性证明

核心思想：
- 在当前可达范围内，选择能跳最远的位置作为下一跳
- 这样保证每一步都"不浪费"覆盖范围
- 最终得到的跳跃次数一定是最少的

---

## 相关题目

- [55. 跳跃游戏](https://leetcode.cn/problems/jump-game/)
- [1306. 跳跃游戏 III](https://leetcode.cn/problems/jump-game-iii/)
- [1345. 跳跃游戏 IV](https://leetcode.cn/problems/jump-game-iv/)
