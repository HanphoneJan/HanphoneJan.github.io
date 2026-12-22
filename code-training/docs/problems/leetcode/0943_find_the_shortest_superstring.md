---
title: 943. 最短超级串
platform: LeetCode
difficulty: Hard
id: 943
url: https://leetcode.cn/problems/find-the-shortest-superstring/
tags:
  - 位运算
  - 数组
  - 字符串
  - 动态规划
  - 状态压缩 DP
topics: []
patterns:
  - ../../patterns/dynamic_programming.md
date_added: 2026-12-22
date_reviewed: []
---

# 943. 最短超级串

## 题目描述

给定一个字符串数组 `words`，找到以 `words` 中每个字符串作为子字符串的最短字符串。如果有多个有效最短字符串满足题目条件，返回其中任意一个即可。

可以假设 `words` 中没有字符串是 `words` 中另一个字符串的子字符串。

**提示：**

- `1 <= words.length <= 12`
- `1 <= words[i].length <= 20`
- `words[i]` 由小写英文字母组成
- `words` 中的所有字符串互不相同

## 示例

### 示例 1

**输入：** words = ["alex","loves","leetcode"]
**输出：** "alexlovesleetcode"
**解释：** "alex"、"loves"、"leetcode" 的所有排列都会被接受。

### 示例 2

**输入：** words = ["catg","ctaagt","gcta","ttca","atgcatc"]
**输出：** "gctaagttcatgcatc"
**解释：** 按顺序拼接并尽量重叠相邻两个字符串的重叠部分，得到长度为 16 的超级串。

## 解题思路

### 这题要走哪条路

没有字符串是另一个字符串的子串，所以最短超级串可以看成把 `words` 排成某种顺序，再把相邻两个字符串尽量重叠着拼起来：前一个字符串的后缀与后一个字符串的前缀重合得越多，总长度越短。问题就变成「找一个排列，使相邻重叠长度之和最大」。

`words.length <= 12` 是明确的信号：全排列有 $12! \approx 4.79 \times 10^8$ 种，直接枚举会超时；但集合大小 12 很小，可以把「已经用过哪些单词」压成长度为 $n$ 的二进制 `mask`，用状态压缩动态规划。每个状态还要知道「最后一个单词是谁」，因为下一个单词能和谁重叠只取决于当前最后一个单词。

### 第一步：预处理两两之间的最大重叠

记 `overlap[i][j]` 为 `words[i]` 的后缀与 `words[j]` 的前缀相同的最大长度。`i == j` 时不需要计算，因为每个单词只用一次；题目保证没有包含关系，所以最大重叠不会超过较短单词的长度，也不会出现整个单词被另一个单词吞掉的情况。

从大到小尝试长度 `k`，第一个满足 `words[i][-k:] == words[j][:k]` 的就是最大重叠；都不满足时为 0：

```python
n = len(words)                                   # 单词个数
# overlap[i][j]：words[i] 的后缀与 words[j] 的前缀的最大重合长度
overlap = [[0] * n for _ in range(n)]
for i in range(n):                               # 枚举前一个单词
    for j in range(n):                           # 枚举后一个单词
        if i == j:                               # 同一个单词不会重复使用
            continue
        # 从大到小试，找到的第一个匹配就是最大重叠
        for k in range(min(len(words[i]), len(words[j])), 0, -1):
            if words[i][-k:] == words[j][:k]:     # 后缀与前缀相同
                overlap[i][j] = k                # 记录最大重叠长度
                break                            # 更长的已经试过，结束尝试
```

### 第二步：状态定义与转移

定义 `dp[mask][i]` 为：已经使用的单词集合是 `mask`，并且最后一个单词是 `words[i]` 时，能够获得的最大重叠总长度。

初始状态是只选了一个单词，没有任何相邻重叠，所以 `dp[1 << i][i] = 0`。从 `(mask, i)` 出发，枚举还没用过的 `words[j]` 接在后面，新增的重叠就是 `overlap[i][j]`：

$$
dp[mask \mid (1 << j)][j]
= \max\left(dp[mask \mid (1 << j)][j],\ dp[mask][i] + overlap[i][j]\right)
$$

枚举 `mask` 从小到大、再枚举当前末尾 `i` 和下一个 `j`，转移到的 `next_mask = mask | (1 << j)` 一定比 `mask` 更大，所以按 `mask` 递增的顺序就能把所有状态算完。`dp` 初值设为 `-1` 表示不可达，单元素状态的值为 0，可以和不可达区分开。

所有单词都用完时 `mask == (1 << n) - 1`，最大重叠长度是 $\max_i dp[full][i]$，答案长度为：

$$
\sum_{i=0}^{n-1} len(words[i]) - \max_i dp[full][i]
$$

```python
dp = [[-1] * n for _ in range(1 << n)]      # 最大重合总长，-1 表示不可达
parent = [[-1] * n for _ in range(1 << n)]  # 前驱末尾单词，用来还原顺序
for i in range(n):                          # 任意单词都可以作为第一个
    dp[1 << i][i] = 0                       # 只选一个单词时没有重叠
for mask in range(1 << n):                  # 按集合大小递增枚举状态
    for i in range(n):                      # 当前最后一个单词
        if dp[mask][i] < 0:                 # 该状态还不可达
            continue
        for j in range(n):                  # 尝试接上下一个单词
            if mask & (1 << j):             # words[j] 已经用过
                continue
            next_mask = mask | (1 << j)     # 把 j 加入集合
            cand = dp[mask][i] + overlap[i][j]  # 新的重合总长
            if cand >= dp[next_mask][j]:    # 找到更优或相同的结果
                dp[next_mask][j] = cand     # 更新最大重合总长
                parent[next_mask][j] = i    # 记录从哪个末尾单词转移来
```

### 第三步：用 `parent` 还原顺序和字符串

`dp` 只存了最大重叠长度，要输出具体字符串还得知道排列顺序。转移时把前一个单词 `i` 记进 `parent[next_mask][j]`；在最终状态 `full` 上挑一个 `dp[full][end]` 最大的结束单词，沿着 `parent` 一路往回走，每走一步就把当前单词的位从 `mask` 中去掉，直到 `parent` 为 `-1`。把收集到的下标反转，就得到从左到右的排列。

按排列依次拼接：第一个单词全部保留，后面每个单词只追加 `overlap[前一个][当前]:` 之后的部分，重叠部分已经在前一个单词里出现过了。重叠总长相同时取哪个排列都合法；代码在 `cand` 相等时也更新 `parent`，让结果在相同输入下保持确定。

### 推演：示例 2 的排列与拼接

`words = ["catg","ctaagt","gcta","ttca","atgcatc"]`，记下标为 0 到 4，总长度为 $4 + 6 + 4 + 4 + 7 = 25$。

最大重叠长度为 9 的一个排列是 `2 -> 1 -> 3 -> 0 -> 4`：

| 相邻拼接 | 前一个末尾 | 后一个开头 | 重叠 | 新增片段 |
| --- | --- | --- | --- | --- |
| `gcta` → `ctaagt` | `cta` | `cta` | 3 | `agt` |
| `ctaagt` → `ttca` | `t` | `t` | 1 | `tca` |
| `ttca` → `catg` | `ca` | `ca` | 2 | `tg` |
| `catg` → `atgcatc` | `atg` | `atg` | 3 | `catc` |

依次拼接：`gcta` + `agt` + `tca` + `tg` + `catc` = `"gctaagttcatgcatc"`，长度 $25 - 9 = 16$。

示例 1 的 `["alex","loves","leetcode"]` 两两之间都没有可重叠的前后缀，最大重叠总长为 0，按任意顺序拼起来长度都是 $4 + 5 + 8 = 17$，所以 `"alexlovesleetcode"` 是合法答案。

## 完整代码实现

```python
from typing import List

class Solution:
    def shortestSuperstring(self, words: List[str]) -> str:
        """
        状态压缩 DP：把「哪些单词已经用掉」压成二进制 mask。

        overlap[i][j] 表示 words[i] 的后缀与 words[j] 的前缀的最大重合长度。
        dp[mask][i] 表示已用单词集合为 mask、最后一个单词是 i 时的最大重合总长。
        答案长度是总长减去最大重合总长，parent[mask][i] 记录转移来源。
        """
        n = len(words)                          # 单词个数
        full = (1 << n) - 1                     # 全集：n 位全为 1
        total_len = sum(len(w) for w in words)  # 所有单词的总长度

        # 预处理两两之间的最大重叠长度
        overlap = [[0] * n for _ in range(n)]
        for i in range(n):                      # 枚举前一个单词 i
            a = words[i]                        # 前一个单词
            for j in range(n):                  # 枚举后一个单词 j
                if i == j:                      # 同一个单词不与自己重叠
                    continue
                b = words[j]                    # 后一个单词
                # 从最大可能的长度开始试，找到第一个匹配的就是最大重叠
                for k in range(min(len(a), len(b)), 0, -1):
                    if a[-k:] == b[:k]:         # 后缀与前缀相等
                        overlap[i][j] = k       # 记下最大重叠长度
                        break

        # dp[mask][i] = -1 表示该状态还不可达
        dp = [[-1] * n for _ in range(1 << n)]
        parent = [[-1] * n for _ in range(1 << n)]  # 记录每个状态的前驱末尾单词

        # 任意单词都可以作为第一个单词，初始重叠为 0
        for i in range(n):                      # 枚举第一个单词
            dp[1 << i][i] = 0                   # 只选一个单词时没有重叠

        # mask 递增枚举，转移到的 next_mask 一定更大，天然满足拓扑顺序
        for mask in range(1 << n):
            for i in range(n):                  # 枚举当前最后一个单词
                if dp[mask][i] < 0:             # 该状态不可达
                    continue
                # 尝试把还没用过的 words[j] 接在 words[i] 后面
                for j in range(n):
                    if mask & (1 << j):         # j 已经用过
                        continue
                    next_mask = mask | (1 << j)  # 把 j 加入集合
                    cand = dp[mask][i] + overlap[i][j]  # 新的重合总长
                    # 相等时也更新，让多种最优顺序下得到确定的一种
                    if cand >= dp[next_mask][j]:
                        dp[next_mask][j] = cand  # 更新最大重合总长
                        parent[next_mask][j] = i  # 记录从哪个末尾单词转移来

        # 所有单词都用完时，重合总长最大的结束单词
        end = 0                                 # 先假设结束单词是 0
        for i in range(1, n):                   # 枚举其余可能的结束单词
            if dp[full][i] >= dp[full][end]:    # 找到更大值（相等时取后面的）
                end = i

        # 沿着 parent 反向找回单词顺序
        order = []
        mask, cur = full, end                   # 从最终状态开始回溯
        while cur != -1:                        # 一直回溯到第一个单词
            order.append(cur)                   # 收集当前单词
            prev = parent[mask][cur]            # 转移前的末尾单词
            # 去掉当前最后一个单词，回到转移前的 mask
            mask ^= 1 << cur
            cur = prev                          # 继续往前回溯
        order.reverse()

        # 按顺序拼接，只保留每个单词去掉重叠后的后缀
        ans = [words[order[0]]]
        for a, b in zip(order, order[1:]):      # 依次追加后一个单词
            ans.append(words[b][overlap[a][b]:])  # 只追加去掉重叠后的部分
        return "".join(ans)                     # 拼成完整字符串
```

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| ---- | ---------- | ---------- | ---- |
| 状态压缩动态规划（最优） | O(2^n×n^2 + n^2×L) | O(2^n×n) | 枚举 `mask`、末尾 `i` 和下一个 `j`；`L` 为单词最大长度 |

> 预处理重叠需要 `O(n^2×L)`，状态数为 `2^n×n`，每个状态枚举至多 `n` 个后继。`n = 12` 时状态数不到 5 万。

## 扩展思考

- 如果题目只问最短超级串的**长度**，可以省掉 `parent` 数组和收尾的还原步骤，直接从 `max(dp[full])` 算出长度。
- 847. 访问所有节点的最短路径 也把「已经访问过的节点」压成 `mask`，区别是本题按排列把状态一层层往前推，那题每一步代价都是 1，用广度优先搜索按层扩展。
