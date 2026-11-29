"""
前缀等差数列累加 - m 次操作后的序列

题目描述：
有一个长度为 n 的全零序列 a[1..n]。做 m 次操作，每次给定 p、x，
对 j = 1, 2, ..., p 执行
    a[j] = a[j] + j * x
求 m 次操作后的整个序列。

输入格式：
- 第一行：两个整数 n、m
- 接下来 m 行：每行两个整数 p、x

输出格式：
- 一行：n 个整数，表示最终序列

核心思路：
把一次操作对每个位置的贡献写出来：位置 j 被加上的量是
    j * x   (j <= p)
    0       (j > p)
所有操作叠加时 j 是公因子：
    a[j] = j * S[j],   S[j] = 「所有满足 p >= j 的操作的 x 之和」
于是不需要逐个位置模拟，只要算 S：每次操作 (p, x) 让 S[1..p] 整体加 x，
用差分数组做到 O(1) 一次操作，最后一遍前缀和，再乘下标输出。

时间复杂度：O(n + m)
空间复杂度：O(n)
"""

import sys

# @sample-start
"""
样例输入 1:
5 3
3 2
1 5
5 1

样例输出 1:
8 6 9 4 5
"""
# @sample-end

# @sample-start
"""
样例输入 2:
1 2
1 3
1 4

样例输出 2:
7
"""
# @sample-end

# @sample-start
"""
样例输入 3:
4 2
4 1
2 10

样例输出 3:
11 22 3 4
"""
# @sample-end


def apply_ops(n: int, ops) -> list:
    """返回 m 次操作后的序列。"""
    # diff 要开 n + 2：p = n 时写入的下标是 n + 1
    diff = [0] * (n + 2)
    for p, x in ops:
        diff[1] += x          # S[1..p] 整体加 x
        diff[p + 1] -= x      # 到 p + 1 处结束

    a = [0] * n
    cover = 0                 # cover = S[j]，覆盖位置 j 的所有 x 之和
    for i in range(1, n + 1):
        cover += diff[i]
        a[i - 1] = i * cover  # 位置 j = i（1-based），贡献是 j * S[j]
    return a


def solve() -> None:
    data = list(map(int, sys.stdin.read().split()))
    if not data:
        return
    n, m = data[0], data[1]
    ops = [(data[2 + 2 * k], data[3 + 2 * k]) for k in range(m)]
    print(*apply_ops(n, ops))


def run_tests():
    """运行嵌入的样例测试"""
    import io

    test_cases = [
        ("5 3\n3 2\n1 5\n5 1\n", "8 6 9 4 5"),
        ("1 2\n1 3\n1 4\n", "7"),
        ("4 2\n4 1\n2 10\n", "11 22 3 4"),
        ("1 1\n1 5\n", "5"),
        ("3 1\n3 1\n", "1 2 3"),
        ("3 2\n2 1\n2 1\n", "2 4 0"),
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
