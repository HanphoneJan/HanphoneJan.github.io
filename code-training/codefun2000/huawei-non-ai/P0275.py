"""
P0275. 训练负载均衡 - 分支限界 + 贪心上界

p 台处理能力相同的服务器，q 项作业，第 i 项作业时长为 a_i。
每项作业必须完整地交给一台服务器，同一服务器上的作业依次执行，
允许服务器空闲。求整批作业的最短完成时间。

输入格式：
- 第 1 行：p q，服务器数与作业数；
- 第 2 行：q 个整数 a_1..a_q。

输出格式：
- 一个整数：最短完成时间。

核心思路：
把作业按从大到小排序，先按「最长处理时间优先」把每项作业放到当前
负载最小的服务器上，得到一个合法上界 best。之后用深度优先搜索把
作业依次分给服务器，只搜索比 best 更优的方案：
- 相同当前负载的服务器只试一次；
- 若某台服务器剩余容量连最小的未分配作业都放不下，这部分容量
  永远用不上，累计成 waste；waste 超过 p*(best-1)-total 就剪枝。
答案一定落在 [max(a), sum(a)] 内，best 到达下界时直接结束。

原始草稿里的题意：
n 个任务分配到 m 台机器，每个任务有执行时间 times[i]，
求服务器工作时间中最小化的最大值。
官方输入顺序是先 p（服务器数）再 q（作业数）。

时间复杂度：最坏 O(p^q)，q <= 20，配合上界与剪枝实际远小于此
空间复杂度：O(q + p)
"""

import sys


def solve():
    data = list(map(int, sys.stdin.read().split()))
    if not data:
        return

    p, q = data[0], data[1]
    jobs = data[2:2 + q]
    if not jobs:
        print(0)
        return

    jobs.sort(reverse=True)
    total = sum(jobs)

    # 最长处理时间优先（Longest Processing Time，LPT）上界：
    # 每次把当前作业放到负载最小的服务器上。
    loads = [0] * p
    for w in jobs:
        k = min(range(p), key=lambda i: loads[i])
        loads[k] += w
    best = max(loads)

    lower = max(jobs[0], (total + p - 1) // p)
    if best == lower:
        print(best)
        return

    loads = [0] * p
    smallest = jobs[-1]

    def dfs(i, cur_max):
        nonlocal best

        if cur_max >= best:
            return
        if i == q:
            best = cur_max
            return

        # 目标：找一个最大负载 <= best-1 的方案。
        # 容量为 T 时，某些服务器的剩余空间连最小的剩余作业都放不下，
        # 这部分空间是必然浪费的；浪费总量不能超过总空闲容量。
        T = best - 1
        waste = 0
        for x in loads:
            if x > T:
                return
            free = T - x
            if free < smallest:
                waste += free
        if waste > p * T - total:
            return

        w = jobs[i]
        seen = set()
        for k in sorted(range(p), key=lambda x: loads[x]):
            if loads[k] + w >= best:
                continue
            if loads[k] in seen:
                continue
            seen.add(loads[k])

            loads[k] += w
            dfs(i + 1, max(cur_max, loads[k]))
            loads[k] -= w

            if best == lower:
                return

    dfs(0, 0)
    print(best)


# @sample-start
"""
样例输入 1:
2 5
8 7 6 5 4

样例输出 1:
15
"""
# @sample-end

# @sample-start
"""
样例输入 2:
3 4
9 7 7 6

样例输出 2:
13
"""
# @sample-end


def run_tests():
    import io

    cases = [
        ("2 5\n8 7 6 5 4\n", "15"),
        ("3 4\n9 7 7 6\n", "13"),
        # p = q：每项作业独占一台服务器
        ("3 3\n9 5 7\n", "9"),
        # p = 1：所有作业串行
        ("1 4\n3 1 2 4\n", "10"),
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
