#
# @lc app=leetcode.cn id=664 lang=python3
# @lcpr version=30204
#
# [664] 奇怪的打印机
#


# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
class Solution:
    def strangePrinter(self, s: str) -> int:
        """
        664. 奇怪的打印机 - 区间动态规划

        dp[i][j] 表示把 s[i..j] 打印成目标串所需的最少打印次数。
        - s[i] == s[j]：打印 s[i] 时可以顺便把 s[j] 一起打印，答案继承 dp[i][j - 1]。
        - s[i] != s[j]：两端不可能被同一次打印覆盖，枚举切分点 k，把区间拆成两段。

        时间复杂度：O(n^3)
        空间复杂度：O(n^2)
        """
        n = len(s)
        # dp[i][j] 只使用 i <= j 的部分
        dp = [[0] * n for _ in range(n)]

        # 从短区间往长区间算：计算 dp[i][j] 时需要更短的 dp[i][k] 和 dp[k+1][j]
        for i in range(n - 1, -1, -1):
            dp[i][i] = 1  # 单个字符打印一次
            for j in range(i + 1, n):
                if s[i] == s[j]:
                    # 打印 s[i] 时把 s[j] 一起覆盖，右侧不用额外花次数
                    dp[i][j] = dp[i][j - 1]
                else:
                    best = n  # 上界：最多逐个字符各打印一次
                    for k in range(i, j):
                        # 在 k 与 k+1 之间切开，左右两段各自打印
                        best = min(best, dp[i][k] + dp[k + 1][j])
                    dp[i][j] = best

        return dp[0][n - 1]
# @lc code=end


#
# @lcpr case=start
# "aaabbb"\n
# @lcpr case=end

# @lcpr case=start
# "aba"\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("aaabbb", 2),
        ("aba", 2),
        ("a", 1),
        ("ab", 2),
        ("aa", 1),
        ("abab", 3),
        ("abcba", 3),
    ]

    all_passed = True
    for s, expected in tests:
        result = sol.strangePrinter(s)
        ok = result == expected
        all_passed = all_passed and ok
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} s={s!r}, result={result}, expected={expected}")

    print("All tests PASS" if all_passed else "Some tests FAIL")
