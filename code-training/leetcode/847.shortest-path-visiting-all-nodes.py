#
# @lc app=leetcode.cn id=847 lang=python3
# @lcpr version=30204
#
# [847] 访问所有节点的最短路径
#


# @lcpr-template-start
from collections import deque
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def shortestPathLength(self, graph: List[List[int]]) -> int:
        """
        状态压缩 + 多源 BFS。

        状态是 (mask, u)：mask 记录已经访问过的节点，u 是当前所在节点。
        每条边长度为 1，所以从所有单点起点同时做 BFS，第一次到达
        mask == (1 << n) - 1 时的距离就是最短路径长度。
        同一个 (mask, u) 只需访问一次：之后能走的路完全相同，重复到达不会更优。
        """
        n = len(graph)                          # 节点个数
        full = (1 << n) - 1                     # n 位全为 1 的 mask

        # dist[mask][u] = 到达状态 (mask, u) 的最短距离，-1 表示没访问过
        dist = [[-1] * n for _ in range(1 << n)]
        q = deque()                             # BFS 队列，元素为 (mask, u)

        # 可以从任意节点出发，所有单点状态的距离都是 0
        for i in range(n):
            mask = 1 << i                       # 只访问了节点 i 的 mask
            dist[mask][i] = 0                   # 起点距离为 0
            q.append((mask, i))                 # 起点入队

        # 按距离从小到大逐层扩展
        while q:
            mask, u = q.popleft()               # 取出队首状态
            d = dist[mask][u]                   # 当前状态的步数
            if mask == full:                    # 所有节点都访问完了
                return d

            # 枚举从 u 出发能走的边
            for v in graph[u]:
                # 走到相邻节点 v，把 v 加入已访问集合
                next_mask = mask | (1 << v)
                if dist[next_mask][v] == -1:    # 这个状态第一次到达
                    dist[next_mask][v] = d + 1  # 距离加一
                    q.append((next_mask, v))    # 入队等待扩展

        # 题目保证图连通，不会走到这里
        return -1


# @lc code=end



#
# @lcpr case=start
# [[1,2,3],[0],[0],[0]]\n
# @lcpr case=end

# @lcpr case=start
# [[1],[0,2,4],[1,3,4],[2],[1,2]]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([[1, 2, 3], [0], [0], [0]], 4),
        ([[1], [0, 2, 4], [1, 3, 4], [2], [1, 2]], 4),
        ([[0]], 0),
        ([[1], [0]], 1),
    ]

    for graph, expected in tests:
        result = sol.shortestPathLength(graph)
        status = "[OK] PASS" if result == expected else "[FAIL] FAIL"
        print(f"graph={graph}, result={result}, expected={expected}, {status}")
