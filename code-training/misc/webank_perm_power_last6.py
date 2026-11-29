"""
六位数全排列的 p 次幂 - 后六位的最大值

题目描述：
用数字 1~6 各恰好一次，可以组成 6! = 720 个六位数。
给定非负整数 p，对每个数 n 求 n^p，取它的后六位（即 n^p mod 10^6），
输出这 720 个后六位中的最大值。

输入格式：
- 一行：一个整数 p

输出格式：
- 一行：一个整数，后六位的最大值（按数值输出，不补前导零）

核心思路：
候选只有 720 个，直接枚举全排列。
关键在幂：n^p 在 p 很大时是天文数字，不能真算，要用快速幂
    pow(n, p, 10**6)
每一步乘法后都对 10^6 取模，中间结果始终压在 10^6 以内。

时间复杂度：O(6! * log p)
空间复杂度：O(1)（不含输出；itertools 是惰性生成）
"""

import sys
from itertools import permutations

MOD = 10 ** 6

# @sample-start
"""
样例输入 1:
1

样例输出 1:
654321
"""
# @sample-end

# @sample-start
"""
样例输入 2:
2

样例输出 2:
998144
"""
# @sample-end

# @sample-start
"""
样例输入 3:
10

样例输出 3:
998976
"""
# @sample-end


def max_last6(p: int) -> int:
    """返回 720 个全排列的 p 次幂后六位的最大值。"""
    best = 0
    for digits in permutations("123456"):
        n = int("".join(digits))
        # 三参数 pow 就是快速幂：每步都对 MOD 取模，p 再大也只乘 log p 次
        best = max(best, pow(n, p, MOD))
    return best


def solve() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    print(max_last6(int(data[0])))


def run_tests():
    """运行嵌入的样例测试"""
    import io

    test_cases = [
        ("1\n", "654321"),
        ("2\n", "998144"),
        ("10\n", "998976"),
        ("0\n", "1"),
        ("3\n", "999847"),
        ("100\n", "997376"),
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
