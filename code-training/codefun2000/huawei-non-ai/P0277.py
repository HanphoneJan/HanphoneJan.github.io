"""
P0277. 超节点共享链路 - Dijkstra + 最短路 DAG + 配对 DP

无向带权图，v 个单元、e 条通道。两条请求 s->t 与 p->q 各选一条
延迟最低的线路，使两条线路共同经过的单元尽量多。出发和抵达的
单元也计数。任意一条请求不可达时输出 0。

输入格式：
- 第 1 行：v e；
- 随后 e 行：u z w，一条连接 u、z、延迟为 w 的通道；
- 最后一行：s t p q。

输出格式：
- 一个整数：两条最短路最多共用的单元数。

核心思路：
先用 Dijkstra 求出 ds、dt，节点 x 在某条 s->t 最短路上当且仅当
ds[x]+dt[x]=D；边 u->v 在某条最短路上当且仅当
ds[u]+w=ds[v] 且 dt[v]+w=dt[u]。这些点和边组成最短路有向无环图。
两条最短路的公共点顺序要么相同，要么完全相反。因此对第二条请求
分别跑 p->q 与 q->p 两个方向，在每个方向上做配对动态规划：
f(i,j) = [i==j] + max(f(next_i,j), f(i,next_j))。
两个方向的较大值就是答案。

时间复杂度：O(e log v + v*e)
空间复杂度：O(v^2 + e)
"""

import sys
import heapq
from functools import lru_cache


def dijkstra(n, adj, src):
    inf = float("inf")
    dist = [inf] * n
    dist[src] = 0
    pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d != dist[u]:
            continue
        for v, w in adj[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist


def shortest_dag(n, adj, s, t):
    ds = dijkstra(n, adj, s)
    dt = dijkstra(n, adj, t)
    if ds[t] == float("inf"):
        return None

    D = ds[t]
    on_path = [ds[x] + dt[x] == D for x in range(n)]
    nxt = [[] for _ in range(n)]
    for u in range(n):
        if not on_path[u]:
            continue
        for v, w in adj[u]:
            if on_path[v] and ds[u] + w == ds[v] and dt[v] + w == dt[u]:
                nxt[u].append(v)
    return nxt


def best_common(n, adj, s, t, p, q):
    dag1 = shortest_dag(n, adj, s, t)
    dag2 = shortest_dag(n, adj, p, q)
    if dag1 is None or dag2 is None:
        return -1

    @lru_cache(maxsize=None)
    def dp(i, j):
        best = 0
        if i != t:
            for ni in dag1[i]:
                cand = dp(ni, j)
                if cand > best:
                    best = cand
        if j != q:
            for nj in dag2[j]:
                cand = dp(i, nj)
                if cand > best:
                    best = cand
        return best + (1 if i == j else 0)

    return dp(s, p)


def solve():
    data = list(map(int, sys.stdin.read().split()))
    if not data:
        return

    n, m = data[0], data[1]
    adj = [[] for _ in range(n)]
    pos = 2
    for _ in range(m):
        a, b, w = data[pos], data[pos + 1], data[pos + 2]
        pos += 3
        a -= 1
        b -= 1
        adj[a].append((b, w))
        adj[b].append((a, w))

    s, t, p, q = data[pos], data[pos + 1], data[pos + 2], data[pos + 3]
    s -= 1
    t -= 1
    p -= 1
    q -= 1

    ans1 = best_common(n, adj, s, t, p, q)
    ans2 = best_common(n, adj, s, t, q, p)
    if ans1 < 0 or ans2 < 0:
        print(0)
    else:
        print(max(ans1, ans2))


# @sample-start
"""
样例输入 1:
5 5
1 2 2
2 3 2
1 4 2
4 3 2
3 5 1
1 5 3 1

样例输出 1:
3
"""
# @sample-end

# @sample-start
"""
样例输入 2:
4 3
1 2 1
2 3 1
2 4 2
1 2 3 4

样例输出 2:
1
"""
# @sample-end


def run_tests():
    import io

    cases = [
        (
            "5 5\n1 2 2\n2 3 2\n1 4 2\n4 3 2\n3 5 1\n1 5 3 1\n",
            "3",
        ),
        (
            "4 3\n1 2 1\n2 3 1\n2 4 2\n1 2 3 4\n",
            "1",
        ),
        # 起点即终点：两条请求都只经过一个单元
        ("1 0\n1 1 1 1\n", "1"),
        # 第二项请求不可达
        ("3 1\n1 2 1\n1 2 3 3\n", "0"),
    ]

    for i, (inp, expected) in enumerate(cases, 1):
        old_stdin, old_stdout = sys.stdin, sys.stdout
        sys.stdin = io.StringIO(inp)
        sys.stdout = io.StringIO()
        try:
            solve()
            output = sys.stdout.getvalue().strip()
        finally:
            sys.stdin, sys.stdout = old_stdin, old_stdout

        status = "✓" if output == expected else "✗"
        print(f"样例 {i}: 期望={expected!r}, 实际={output!r} {status}")


if __name__ == "__main__":
    sys.setrecursionlimit(10**6)
    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        run_tests()
    else:
        solve()
