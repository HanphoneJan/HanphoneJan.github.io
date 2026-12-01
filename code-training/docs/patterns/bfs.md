---
title: BFS 模式
sidebar_position: 8
category: 算法模式
difficulty: 简单-中等
applicable_to:
  - 树
  - 图
  - 矩阵
last_updated: 2026-12-01
---

# BFS（广度优先搜索）

## 一句话说清 BFS（Breadth-First Search，广度优先搜索）

从起点出发，**先看完所有距离为 1 的点，再看距离为 2 的点**，像水波一样一圈一圈往外扩。
这个「按距离分层」的顺序由**先进先出队列**保证，也是 BFS 能求最短路的根本原因。

```
起点 ──► 距离 1 的所有点 ──► 距离 2 的所有点 ──► ...
        （同一层内部不分先后）
```

## 为什么队列能保证「第一次到达就是最短」

BFS 有两个同时成立的性质：

1. **出队顺序的距离单调不降。** 起点距离为 0；每次把邻居入队时，邻居的距离是当前点距离 + 1。
   队列先进先出，所以距离小的点一定先出队。
2. **同一时刻队列里的点，距离最多相差 1。** 因为只有当前层处理完，才会开始处理下一层。

由此得到一个重要结论：**在边权都为 1 的图里，一个点第一次被访问时，走的就是最短路径。**
之后即使还有别的路径能到达它，也不会更短，所以可以直接标记为「已访问」，不再入队。

> **边权不全是 1 时，BFS 不再正确。** 例如边权有 0、2、5，先出队不代表距离更近，
> 这时要用优先队列（Dijkstra），或者边权只有 0/1 时用双端队列的 0-1 BFS。

### 为什么必须在「入队时」标记访问

差别只在标记时机：入队前标记，还是出队后标记。先看出队标记为什么会让同一个点被重复塞进队列。

```python
# 正确：入队时立刻标记
if not visited[nr][nc]:
    visited[nr][nc] = True      # 入队前先落锁，后到的邻居看到它就进不来
    q.append((nr, nc))          # 标记完才入队，队列里不会出现同一个格子

# 错误：出队时才标记
q.append((nr, nc))       # 此刻还没有任何标记，别的邻居也能把它再塞一次
...
r, c = q.popleft()        # 出队时才补标记：重复入队已经发生过了
visited[r][c] = True   # 同一个格子可能已经被多个邻居重复入队
```

如果出队才标记，同一层的多个点会把自己的共同邻居反复塞进队列。
最坏情况下一个点会被重复入队很多次，队列规模从 `O(V)` 膨胀到与边数同级甚至更大 ——
答案看起来仍然正确，这是最隐蔽的一类超时。

把这一过程画出来（`S → A/B → X → T`）：

![BFS 的队列推进：X 在入队时就被标记，只进队一次](/diagrams/bfs-queue-marking.png)

第 ③ 步 B 再次看到 X 时，`visited` 已经把它挡住了。若等 X 出队才标记，
它会在第 ② 步和第 ③ 步各进一次队列；图越大，这种重复越接近边数。

## 什么时候该想到 BFS

| 题目信号 | 对应模型 |
| --- | --- |
| 「最少走几步」「最少几次操作」「最短距离」 | 无权图最短路 |
| 「按层输出」「每一层」「右视图」 | 树的层序遍历 |
| 「同时从多个点开始扩散」「到最近的源的距离」 | 多源 BFS |
| 「课程先后顺序」「能否完成所有任务」 | DAG（Directed Acyclic Graph，有向无环图）上的拓扑排序（Kahn） |
| 「每次只能变一个字符 / 拨一位数字」 | 状态空间搜索 |
| 「把所有可达位置找出来」 | 连通块遍历（BFS（Breadth-First Search，广度优先搜索）或 DFS（Depth-First Search，深度优先搜索）都可以） |

**不适合 BFS 的情况：**

- **带权最短路**：用 Dijkstra（优先队列），BFS 的「先到即最短」不成立。
- **要枚举所有路径 / 所有方案**：BFS 只擅长找「第一个」，枚举要用 DFS（Depth-First Search，深度优先搜索）+ 回溯。
- **只要判断连通性、且图很深**：DFS 的空间是 O(高度)，BFS 要存一整层，DFS 更省内存。
- **需要利用子问题结果**：比如树形 DP（Dynamic Programming，动态规划）、记忆化搜索，DFS 的后序位置更自然。

## 通用模板

### 模板一：树的层序遍历

层序遍历要把「当前层」和「下一层」分开：每轮先记下队列当前的长度，只弹出这一层的节点。

```python
from collections import deque      # deque 的 popleft() 是 O(1)，list.pop(0) 是 O(n)

def level_order(root):
    if not root:                    # 空树没有任何一层
        return []                   # 直接给空列表，别让 None 进队列

    ans = []                        # 一层一个内层列表，按出队顺序追加
    q = deque([root])          # 队列里先放根节点，之后只从队尾进、队首出

    while q:
        level = []                  # 本层的临时容器，每轮重新建
        # 关键：先记下当前层的节点数，循环中 q 的长度会变
        for _ in range(len(q)):
            node = q.popleft()          # 从队首弹出，这就是「按层」的来源
            level.append(node.val)
            if node.left:               # 判空必须先做，None 进队就炸了
                q.append(node.left)     # 孩子排到队尾，本层处理完才轮到
            if node.right:
                q.append(node.right)    # 左右孩子同层，谁先谁后不影响层序
        ans.append(level)               # 一整层收齐后再放进答案

    return ans
```

### 模板二：图的最短路

无权图的最短路用 BFS：队列按距离分层，第一次到达某个点时，距离就已经是最短的。

```python
from collections import deque

def shortest_path(graph, start, target):
    if start == target:        # 起点就是终点：0 步，不写这句会落到最后返回 -1
        return 0

    dist = {start: 0}          # 距离字典兼当 visited：键出现过就说明访问过
    q = deque([start])

    while q:
        u = q.popleft()             # 队首的距离一定最小，先处理它
        for v in graph[u]:             # graph[u] 是 u 的邻居列表（邻接表）
            if v in dist:          # 入队时就记距离，同时也当 visited 用
                continue
            dist[v] = dist[u] + 1   # 记距离的同时也完成了「已访问」标记
            if v == target:        # 可以在入队时提前返回
                return dist[v]
            q.append(v)              # 距离写好才入队，出队后不必重算

    return -1        # 队列空了还没碰到目标：不连通
```

### 模板三：网格 BFS

网格 BFS 把距离直接存在 `dist` 里，`-1` 同时表示「没访问过」；从起点向四个方向扩散，第一次到达目标就是最短路。

```python
from collections import deque

def bfs_grid(grid, start, target):
    rows, cols = len(grid), len(grid[0])        # 行列数先算好，判越界要用
    dist = [[-1] * cols for _ in range(rows)]   # -1 表示没访问过，同时当 visited
    sr, sc = start                              # 元组解包：把坐标拆成两个变量
    dist[sr][sc] = 0
    q = deque([(sr, sc)])                       # 队列元素是 (行, 列) 元组

    while q:
        r, c = q.popleft()          # 元组解包成行列，后面算邻居更省事
        if (r, c) == target:        # 第一次出队就是最短距离，可以收工
            return dist[r][c]       # 提前返回，不必扩完整张图

        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):   # 上下左右四个方向
            nr, nc = r + dr, c + dc
            # 三个条件同时满足才扩散：不越界、不是墙、没被访问过
            if (0 <= nr < rows and 0 <= nc < cols
                    and grid[nr][nc] != '#'
                    and dist[nr][nc] == -1):
                dist[nr][nc] = dist[r][c] + 1     # 邻居距离 = 当前距离 + 1
                q.append((nr, nc))

    return -1       # 队列空了还没碰到 target：不连通
```

### 模板四：多源 BFS

多源 BFS 先把所有源点一起入队、距离设为 0，再一起向外扩散；谁先被扩到，谁就离某个源点最近。

```python
from collections import deque

def multi_source(grid):
    rows, cols = len(grid), len(grid[0])     # 行列上界，判越界要用
    dist = [[-1] * cols for _ in range(rows)]   # 每个格子到最近源点的距离
    q = deque()                                # 空队列，下面把所有源点都加进来

    # 所有源点一起入队，距离都是 0
    for r in range(rows):
        for c in range(cols):           # 源点位置不固定，得扫全图
            if grid[r][c] == 'S':       # 源点本身距离为 0
                dist[r][c] = 0          # 同时充当 visited，-1 即「没访问过」
                q.append((r, c))        # 所有源点一起入队，才是「同时扩散」

    while q:
        r, c = q.popleft()              # 弹出的永远是当前距离最小的一圈
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):   # 上下左右四邻域
            nr, nc = r + dr, c + dc     # 邻居坐标，三关都过了才扩散
            # 三个条件同时成立才算可达：不越界、不是墙、没被访问过
            if (0 <= nr < rows and 0 <= nc < cols
                    and grid[nr][nc] != '#'
                    and dist[nr][nc] == -1):
                dist[nr][nc] = dist[r][c] + 1    # 第一次到达就是到最近源点的距离
                q.append((nr, nc))

    return dist     # 每格存的是到最近源点的步数
```

多源 BFS 可以理解成：**建一个虚拟超级源点，到所有真实源点的边权为 0**。
这样「到最近源点的距离」就变成了普通 BFS 的最短路。

### 模板五：拓扑排序（Kahn 算法）

拓扑排序统计每个点的入度，先把入度为 0 的点入队；每弹出一个点，就把它指向的点的入度减一，减到 0 再入队。

```python
from collections import deque

def topo_sort(num_nodes, edges):
    graph = [[] for _ in range(num_nodes)]      # 邻接表：graph[u] 存 u 指向的点
    indeg = [0] * num_nodes                     # 入度：还有几条边指向它

    for u, v in edges:          # u -> v
        graph[u].append(v)
        indeg[v] += 1                           # 被指向的点入度加一

    q = deque(i for i in range(num_nodes) if indeg[i] == 0)   # 没有先修的点先入队
    order = []

    while q:
        u = q.popleft()         # 弹出的点入度已是 0，说明前置都修完了
        order.append(u)         # 出队顺序就是一个合法拓扑序
        for v in graph[u]:
            indeg[v] -= 1       # 处理掉 u，v 就少了一个前驱
            if indeg[v] == 0:   # 所有前驱都处理完了，v 才能入队
                q.append(v)

    return order if len(order) == num_nodes else []   # 长度不够说明有环
```

拓扑排序是 BFS 在 DAG 上的特例：**入度为 0 = 当前可以访问**。
队列里同时可能有多门课，它们的先后顺序不影响合法性。

## 例题精讲

### 例 1：二叉树的层序遍历（LeetCode 102）

[102. 二叉树的层序遍历](../problems/leetcode/0102_binary_tree_level_order_traversal.md)

```
        3
       / \
      9   20
         /  \
        15   7
```

推演队列的变化：

| 轮次 | 出队前队列 | 本层结果 | 入队后队列 |
| --- | --- | --- | --- |
| 1 | `[3]` | `[3]` | `[9, 20]` |
| 2 | `[9, 20]` | `[9, 20]` | `[15, 7]` |
| 3 | `[15, 7]` | `[15, 7]` | `[]` |

最终 `[[3], [9, 20], [15, 7]]`。

每轮开始时 `len(q)` 正好是这一层的节点数。只要在处理下一层之前把这个数字存下来，
`for` 循环就不会被新入队的节点干扰。

### 例 2：二叉树的右视图（LeetCode 199）

[199. 二叉树的右视图](../problems/leetcode/0199_binary_tree_right_side_view.md)

右视图就是「每一层的最后一个节点」。层序遍历时记录每层的最后一个值即可：

```python
def right_side_view(root):
    if not root:                    # 空树没有层，也就没有右视图
        return []                   # 提前返回，别让空 root 进队列

    ans = []                        # 每层只留最右边一个值
    q = deque([root])               # 从根开始一层层往外推

    while q:
        size = len(q)                   # 先存下本层节点数，后面 q 的长度会变
        for i in range(size):           # 本轮新入队的孩子不参与这一轮
            node = q.popleft()
            if i == size - 1:       # 本层最后一个
                ans.append(node.val)
            if node.left:               # 左孩子先入队
                q.append(node.left)     # 同层里它排在右孩子前面
            if node.right:              # 右孩子后入队
                q.append(node.right)    # 下一层最后一个出队的就是它

    return ans                      # 每层最右侧节点的值
```

### 例 3：岛屿数量（LeetCode 200）

[200. 岛屿数量](../problems/leetcode/0200_number_of_islands.md)

把每个 `'1'` 看作图上的一个点，上下左右相邻的 `'1'` 之间有一条边。
「岛屿个数」就是**连通块个数**：每遇到一个没访问过的 `'1'`，答案加一，然后用 BFS 把整块淹掉。

```python
from collections import deque

def num_islands(grid):
    if not grid or not grid[0]:      # 空矩阵连 grid[0] 都取不到
        return 0                    # 没有格子自然没有岛

    rows, cols = len(grid), len(grid[0])     # 边界先算好，内层反复要用
    count = 0                       # 每启动一次 BFS 就多一个岛
    directions = ((1, 0), (-1, 0), (0, 1), (0, -1))   # 上下左右

    for r in range(rows):
        for c in range(cols):       # 逐格扫描，遇到没被淹的陆地就开一片
            if grid[r][c] != '1':       # 水，或者已经被淹掉的陆地
                continue

            count += 1
            grid[r][c] = '0'          # 入队前就标记，避免重复入队
            q = deque([(r, c)])

            while q:                        # 把这一整块陆地淹掉
                x, y = q.popleft()          # 元组解包：弹出队首坐标
                for dx, dy in directions:
                    nx, ny = x + dx, y + dy     # 邻居坐标
                    # 先挡越界，否则下一行的 grid[nx][ny] 会下标越界
                    if (0 <= nx < rows and 0 <= ny < cols
                            and grid[nx][ny] == '1'):   # 越界或是水就不扩散
                        grid[nx][ny] = '0'
                        q.append((nx, ny))      # 标记已在上一步做过，这里只管扩散

    return count            # 启动过几次 BFS，就有几个岛
```

这里直接把原矩阵的 `'1'` 改成 `'0'` 当作 visited，省掉一个二维数组。
如果题目不允许修改输入，就用 `visited = [[False] * cols for _ in range(rows)]`。

> 这道题用 DFS 也完全正确，而且代码更短。选 BFS 的好处是不受递归深度限制，
> 在超大网格里不会爆栈；选 DFS 的好处是不用维护队列。两者复杂度相同。

### 例 4：课程表（LeetCode 207）

[207. 课程表](../problems/leetcode/0207_course_schedule.md)

`prerequisites = [[1, 0]]` 表示「修课程 1 之前必须先修课程 0」，即一条有向边 `0 -> 1`。
能否修完所有课，等价于**这张有向图有没有环**。

Kahn 算法从入度为 0 的课开始，每修完一门就把它指向的课入度减一。**为什么入度减到 0 可以入队？** 入度表示「还有多少门先修课没修」，减到 0 说明所有前置条件都满足了，这门课现在可以修 —— 这正是 BFS 的「可以访问」。如果最终修完的课程数等于总数，说明无环；否则剩下的课互相依赖，永远修不完。

```python
from collections import deque

def can_finish(num_courses, prerequisites):
    graph = [[] for _ in range(num_courses)]     # 邻接表：下标是课程，值是它解锁的课
    indeg = [0] * num_courses                   # 每门课还有几门前置没修

    for course, pre in prerequisites:   # pre -> course
        graph[pre].append(course)
        indeg[course] += 1              # 先修课数量 +1

    q = deque(i for i in range(num_courses) if indeg[i] == 0)   # 没有先修课的课
    finished = 0                                                # 已修完的课程数

    while q:
        u = q.popleft()             # 出队即认定这门课现在可以修
        finished += 1               # 出队即「修完」
        for v in graph[u]:
            indeg[v] -= 1           # u 修完了，v 少一门先修课
            if indeg[v] == 0:
                q.append(v)         # 前置条件清零，这门课进队列

    return finished == num_courses      # 数量对得上说明无环
```

### 例 5：单词接龙（LeetCode 127）

每次只能改一个字母，求从 `beginWord` 到 `endWord` 的最少转换次数。
把每个单词看成一个点，差一个字母的两个单词之间有一条边，就是标准的无权最短路。

朴素做法是对每个单词，枚举它的所有邻居；更快的做法是把单词映射到「通配符模式」：

```python
from collections import defaultdict, deque

def ladder_length(begin_word, end_word, word_list):
    if end_word not in word_list:       # 先挡掉无解的情况，连模式表都不用建
        return 0        # 终点不在词表里，永远变不到

    # hot -> *ot, h*t, ho*
    patterns = defaultdict(list)         # 通配符模式 -> 命中这个模式的所有单词
    for word in word_list:
        for i in range(len(word)):      # 逐位挖空，每个单词建 len 个模式
            patterns[word[:i] + '*' + word[i + 1:]].append(word)   # 切片拼出挖掉第 i 位的模式

    q = deque([(begin_word, 1)])        # 元素是 (单词, 已走步数)，起点算第 1 步
    visited = {begin_word}              # 集合字面量：只放了起点一个元素

    while q:
        word, steps = q.popleft()       # 元组解包，拆成两个变量
        for i in range(len(word)):
            key = word[:i] + '*' + word[i + 1:]     # 与建表时同一套拼法，才能对上
            for nxt in patterns[key]:       # 只差这一位的单词全在这里
                if nxt == end_word:         # 邻居里有终点，直接收尾
                    return steps + 1        # 再改一个字母就到终点
                if nxt not in visited:
                    visited.add(nxt)        # 入队时就标记，同一单词只进队一次
                    q.append((nxt, steps + 1))   # 步数在入队时加一

    return 0        # 整张图搜完都没到终点
```

每个单词只入队一次，每个模式也只被扫描一次，总复杂度是 `O(单词数 × 单词长度)`。

## 常见变体

### 1. 多源 BFS

所有源点同时入队，距离都是 0。适合「腐烂的橘子」「01 矩阵」这类**到最近源点的距离**问题。

```python
q = deque()             # 先空建队列，下面把所有源点塞进去
for r in range(rows):   # 源点不止一个，扫全图找腐烂橘子
    for c in range(cols):   # 同一行逐列看
        if grid[r][c] == 2:       # 所有腐烂橘子都是源点
            q.append((r, c, 0))   # 第三项是时间，源点时间都是 0
```

### 2. 双向 BFS

从起点和终点**同时**扩展，哪一边的当前层更小就扩展哪一边，两边相遇时结束。**注意：只有当「从起点扩展」和「从终点反向扩展」的规则一致时才能双向**，有向图要额外建反图。

```python
def bidirectional(begin_word, end_word, word_list):
    words = set(word_list)                  # 转成集合，「在不在词表里」变成 O(1)
    if end_word not in words:
        return 0            # 终点不在词表，双向也扩不到

    front, back = {begin_word}, {end_word}  # 两个方向的当前层，用集合天然去重
    visited = {begin_word, end_word}        # 两边共用一个 visited，防止重复扩展
    steps = 1                               # 起点算第 1 步

    while front:
        if len(front) > len(back):     # 总是扩展更小的一边
            front, back = back, front

        nxt_level = set()               # 收集下一层，不能边遍历 front 边改它
        for word in front:
            for i in range(len(word)):      # 逐位替换，枚举所有差一位的串
                for ch in 'abcdefghijklmnopqrstuvwxyz':   # 逐个替换第 i 位
                    nxt = word[:i] + ch + word[i + 1:]
                    if nxt in back:         # 撞上另一方向：两边在中间相遇
                        return steps + 1
                    if nxt in words and nxt not in visited:     # 词表内、且两边都没走过
                        visited.add(nxt)        # 立刻登记，两个方向不会重复扩展
                        nxt_level.add(nxt)      # 集合天然去重，这一层就这些点

        front = nxt_level               # 整层替换，不是逐个前进
        steps += 1                      # 走完一整层才加一步

    return 0
```

分支因子为 `b`、路径长度为 `d` 时，普通 BFS 要扩展约 `b^d` 个点，双向 BFS 只要约 `2 × b^(d/2)`。

### 3. 0-1 BFS

边权只有 0 和 1 时，不必上 Dijkstra：用双端队列，权为 0 的边放队首，权为 1 的放队尾。
这样队列仍然保持距离单调，复杂度是 `O(V + E)`。

```python
def zero_one_bfs(graph, start):
    INF = float('inf')              # 用一个比任何真实距离都大的数表示不可达
    dist = [INF] * len(graph)
    dist[start] = 0                 # 起点距离 0，其余还是 INF
    dq = deque([start])             # 双端队列：权 0 的边插队首，权 1 的排队尾

    while dq:
        u = dq.popleft()                # 队首是当前距离最小的点
        for v, w in graph[u]:          # w 只能是 0 或 1
            if dist[u] + w < dist[v]:       # 只有更短才更新
                dist[v] = dist[u] + w
                if w == 0:              # 零权边不涨距离，应该立刻处理
                    dq.appendleft(v)        # 权 0 不涨距离，插队首优先处理
                else:
                    dq.append(v)            # 权 1 涨一格距离，排到队尾

    return dist
```

### 4. 状态空间 BFS

把「局面」编码成一个状态（元组、字符串、整数位掩码），状态之间的转移就是边。
例如密码锁、八数码、开关灯问题。关键有三点：

- 状态必须能放进 `visited`（可哈希）；
- 转移必须枚举完整；
- 如果状态空间太大，先想有没有双向 BFS 或数学性质可用。

## 复杂度分析

| 场景 | 时间复杂度 | 空间复杂度 | 说明 |
| --- | --- | --- | --- |
| 树的层序遍历 | O(n) | O(w) | n 是节点数，w 是最大层宽 |
| 图的 BFS | O(V + E) | O(V) | 邻接表存储；每个点入队一次 |
| 网格 BFS | O(m × n) | O(m × n) | 每个格子至多入队一次 |
| 多源 BFS | O(m × n) | O(m × n) | 所有源点一起入队，仍是线性 |
| 拓扑排序 | O(V + E) | O(V) | 每个点和每条边各处理一次 |
| 双向 BFS | O(b^(d/2)) | O(b^(d/2)) | b 是分支因子，d 是最短路径长度 |

## 易错点

- ❌ **出队才标记 visited**：同一层会重复入队，答案对但复杂度爆炸。正确做法是入队时立即标记。
- ❌ **层数用错**：`for _ in range(len(q))` 里的 `len(q)` 只算一次；写成 `while q` 就分不出层。
- ❌ **多源 BFS 只放一个源点**：把所有源点都入队、距离都设为 0，才是「同时扩散」。
- ❌ **在带权图上用 BFS**：边权不同时「先到」不等于「最短」，要用 Dijkstra。
- ❌ **字符串/状态没有去重**：同一个状态反复入队，队列会无限增长。
- ❌ **网格边界写成 `<= rows`**：下标范围是 `0 .. rows-1`，越界会静默读到别的行或报错。
- ❌ **把「步数」和「访问节点数」混在一起**：`dist` 存的是边数，不是队列里已经弹出的个数。

## 相关题目

**入门：**

- [102. 二叉树的层序遍历](../problems/leetcode/0102_binary_tree_level_order_traversal.md)
- [199. 二叉树的右视图](../problems/leetcode/0199_binary_tree_right_side_view.md)

**网格与连通块：**

- [200. 岛屿数量](../problems/leetcode/0200_number_of_islands.md)
- [shoppee 迷宫不可达格子计数](../problems/shoppee/shoppee_maze_unreachable_count.md)
- [shoppee 到陆地的最远距离](../problems/shoppee/shoppee_max_distance_to_land.md)

**图与拓扑：**

- [207. 课程表](../problems/leetcode/0207_course_schedule.md)

**状态空间：**

- [127. 单词接龙](https://leetcode.cn/problems/word-ladder/)
- [752. 打开转盘锁](https://leetcode.cn/problems/open-the-lock/)
- [433. 最小基因变化](https://leetcode.cn/problems/minimum-genetic-mutation/)

## 相关模式

- [DFS 模式](dfs.md)：同样遍历整张图，但用栈/递归，适合枚举路径与子树信息。
- [图](../data-structures/graph.md)：邻接表、连通分量、拓扑排序的完整背景。
- [树](../data-structures/tree.md)：层序遍历的对象。
- [动态规划](dynamic_programming.md)：当 BFS 的状态可以「按层递推」时，往往能写成 DP。

## 算法可视化

下面的播放器把网格 BFS 的**队列**画了出来：`0` 是路，`#` 是墙，从左上角走到右下角。
输入格式是用分号分隔每一行（例如 `0,0,0;#,#,0;0,0,0`）。
重点观察三件事：

1. 队列（画面下方的 frontier）里的格子按距离排成一层一层，先出队的永远离起点更近；
2. 一个格子第一次被访问后就被固定下来，不会再被改 —— 这就是「入队即最短」；
3. 把墙改多、改少，路线会绕开障碍，但仍然是步数最少的那条。

终点第一次出队时，note 会打出它的最短距离。BFS 不会「撞墙后回退」，
而是把每个可达格子按层访问一次：既得到最短距离，也保证每个格子只处理一次。
