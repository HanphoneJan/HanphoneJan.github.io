"""
二的幂加五的幂 - 区间内有多少个这样的数

题目描述：
给定正整数区间 [L, R]，统计区间内有多少个整数可以写成
    2^a + 5^b        (a >= 0, b >= 0)
同一个数只算一次。

输入格式：
- 一行：两个整数 L、R

输出格式：
- 一行：一个整数，区间内满足条件的数的个数

核心思路：
R 到 10^18，不可能逐个验证。但 a、b 的对子很少：
2 的幂不超过 60 个，5 的幂不超过 26 个，组合不到 2000 个。
把 2^a + 5^b 不超过 R 的值全部生成出来放进 set 去重，排序后
用两次二分得到 [L, R] 内的个数。

为什么要去重：有些数有两种写法，例如
    9 = 2^2 + 5^1 = 2^3 + 5^0
不去重的话 [1, 10] 会被数成 7 个而不是 6 个。

时间复杂度：O(log^2 R + k log k)，k 为不同取值的个数（R = 10^18 时约 1500）
空间复杂度：O(k)
"""

import sys
from bisect import bisect_left, bisect_right

# @sample-start
"""
样例输入 1:
1 10

样例输出 1:
6
"""
# @sample-end

# @sample-start
"""
样例输入 2:
9 9

样例输出 2:
1
"""
# @sample-end

# @sample-start
"""
样例输入 3:
10 100

样例输出 3:
13
"""
# @sample-end


def _all_sums(limit: int) -> list:
    """返回所有不超过 limit 的 2^a + 5^b（去重后升序）。"""
    vals = set()
    p2 = 1
    while p2 + 1 <= limit:          # 5^b 至少是 1，所以 2^a 最多到 limit - 1
        p5 = 1
        while p2 + p5 <= limit:
            vals.add(p2 + p5)
            p5 *= 5
        p2 *= 2
    return sorted(vals)


def count_in_range(lo: int, hi: int) -> int:
    """返回 [lo, hi] 内 2^a + 5^b 的个数。"""
    vals = _all_sums(hi)
    # 第一个 >= lo 的位置到第一个 > hi 的位置，中间就是区间内的数
    return bisect_right(vals, hi) - bisect_left(vals, lo)


def solve() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    lo, hi = int(data[0]), int(data[1])
    print(count_in_range(lo, hi))


def run_tests():
    """运行嵌入的样例测试"""
    import io

    test_cases = [
        ("1 10\n", "6"),
        ("9 9\n", "1"),
        ("10 100\n", "13"),
        ("1 1\n", "0"),
        ("2 2\n", "1"),
        ("1 100\n", "19"),
        ("33 33\n", "1"),
    ]

    for i, (inp, expected) in enumerate(test_cases, 1):
        sys.stdin = io.StringIO(inp)
        old_stdout = sys.stdout
        sys.stdout = io.StringIO()
        try:
            solve()
            output = sys.stdout.getvalue().strip()
        finally:
            sys.stdout = old_stdout

        status = "[PASS]" if output == expected else "[FAIL]"
        print(f"样例 {i}: {status} (期望={expected}, 实际={output})")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        run_tests()
    else:
        solve()
