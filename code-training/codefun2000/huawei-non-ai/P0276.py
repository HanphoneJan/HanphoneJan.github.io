"""
P0276. 多核轮调收尾 - 解法一：二分答案 + 装箱判定（大数据）

p 个处理器，每 q 秒派发一次。每轮每个处理器最多领一个任务，
一个任务本轮最多占一个处理器；任务本轮做不完就保存进度，下一轮
继续；处理器提前做完也要等下一轮派发。求全部任务最早完成时刻。

输入格式：
- 一行：p q，随后若干个「数量:时长」规格，最后以 0:0 收尾。
- 相同长度会重复出现，数量相加。

输出格式：
- 一个整数：最早完成时刻；没有任务输出 0。

核心思路：
时长为 u 的任务需要 c = ceil(u/q) 轮，最后一轮只跑 rem = u-(c-1)q 秒。
若最后一轮是第 d 轮，完成时刻是 d*q+rem。给定答案 T，任务必须把
c 个轮次安排在 0..d 中，其中 d = floor((T-rem)/q)。
二分 T，判定时把轮次按不同的 d 切成块：截止轮为 d 的任务可以使用
前 d+1 轮。按截止轮从小到大处理，同一截止轮内 c 大的先处理；每个
任务组从最晚的块往前填，块长度 L 提供 p*L 个位置，同一组在该块
最多占 cnt*L 个位置（每轮每个任务最多一次）。填不完则 T 不可行。

原始草稿里的题意：
给定 n 个并行任务，m 个 CPU 上调度执行，系统每 k 秒调度一轮，
每轮调度完毕后，如果当前轮中任务未完成则暂停作为未完成任务在后续
调度；如果 k 秒前所有任务执行完毕，执行可以立即结束。

时间复杂度：O(log(q*sum(c)) * K^2)，K 为不同时长的种类数（<=99）
空间复杂度：O(K)
"""

import sys


def solve():
    data = sys.stdin.read().split()
    if not data:
        return

    # 第一行前两个整数是处理器数与派发周期（秒）。
    p = int(data[0])
    q = int(data[1])

    cnt = {}
    for token in data[2:]:
        if ":" not in token:
            continue
        a, b = token.split(":")
        a = int(a)
        b = int(b)
        if a == 0 and b == 0:
            break
        # 时长相同的任务合并计数。
        cnt[b] = cnt.get(b, 0) + a

    if not cnt:
        print(0)
        return

    def feasible(T):
        types = []  # (截止轮, 每任务需要的轮数, 任务数)
        for u, c in cnt.items():
            slots = (u + q - 1) // q          # 任务至少占满的完整轮数
            rem = u - (slots - 1) * q         # 最后一轮实际要跑的秒数
            d = (T - rem) // q                # 最后一轮最晚排在第 d 轮
            if d < slots - 1:
                # 最后一轮之前至少还要 slots-1 轮，排不下就不可行。
                return False
            types.append((d, slots, c))

        # 同一截止轮内，需要的轮数越多越不灵活，先处理。
        types.sort(key=lambda t: (t[0], -t[1]))

        deadlines = []
        for d, _, _ in types:
            if not deadlines or deadlines[-1] != d:
                # 只保留出现过的截止轮，相邻截止轮之间算一块。
                deadlines.append(d)

        # 第 b 块覆盖 (prev, d] 这些轮，长度 lengths[b]。
        lengths = []
        prev = -1
        for d in deadlines:
            lengths.append(d - prev)
            prev = d

        # 每轮每个处理器一个位置，块 b 共有 p*L 个位置。
        capacity = [p * L for L in lengths]
        # 截止轮到块号的映射，方便从最晚的块往前填。
        index = {d: i for i, d in enumerate(deadlines)}

        for d, slots, c in types:
            need = c * slots  # 这一组任务总共占用的处理器轮次
            for b in range(index[d], -1, -1):
                if need == 0:
                    break
                # 三个上限：还需要的、块剩余的、同组在该块内的上限。
                take = min(need, capacity[b], c * lengths[b])
                capacity[b] -= take
                need -= take
            if need > 0:
                # 所有可用块填完还差，T 不可行。
                return False
        return True

    # 全部任务串行时占用的总轮次，用来定二分上界。
    total_slots = 0
    for u, c in cnt.items():
        total_slots += c * ((u + q - 1) // q)

    lo = max(cnt)          # 下界：最长任务自己的时长
    hi = q * total_slots   # 全部任务串行也能完成的上界

    while lo < hi:
        mid = (lo + hi) // 2
        if feasible(mid):
            # 可行就把上界压到 mid，继续找更早的时刻。
            hi = mid
        else:
            lo = mid + 1

    print(lo)


# @sample-start
"""
样例输入 1:
4 7 0:0

样例输出 1:
0
"""
# @sample-end

# @sample-start
"""
样例输入 2:
2 4 1:5 1:3 1:5 0:0

样例输出 2:
9
"""
# @sample-end

# @sample-start
"""
样例输入 3:
3 4 1:10 0:0

样例输出 3:
10
"""
# @sample-end

# @sample-start
"""
样例输入 4:
2 5 2:4 1:2 0:0

样例输出 4:
7
"""
# @sample-end


def run_tests():
    import io

    cases = [
        ("4 7 0:0\n", "0"),
        ("2 4 1:5 1:3 1:5 0:0\n", "9"),
        ("3 4 1:10 0:0\n", "10"),
        ("2 5 2:4 1:2 0:0\n", "7"),
        # p = 1：任务只能串行
        ("1 5 1:3 1:8 0:0\n", "13"),
        # 两个相同任务刚好并行
        ("2 3 2:5 0:0\n", "5"),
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
    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        run_tests()
    else:
        solve()
