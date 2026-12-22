#
# @lc app=leetcode.cn id=516 lang=python3
# @lcpr version=30204
#
# [516] 最长回文子序列
#


# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    516. 最长回文子序列 - 区间动态规划

    f[i][j] 表示子串 s[i..j] 中最长回文子序列的长度。

    两端字符相同时，可以把它们一起放进回文两端：
        f[i][j] = f[i + 1][j - 1] + 2
    两端不同时，至少有一端不在回文里：
        f[i][j] = max(f[i + 1][j], f[i][j - 1])

    时间复杂度：O(n^2)
    空间复杂度：O(n^2)，可用一维数组压到 O(n)
    """

    def longestPalindromeSubseq(self, s: str) -> int:
        n = len(s)
        # f[i][j]：s[i..j] 的最长回文子序列长度
        f = [[0] * n for _ in range(n)]

        # i 从大到小，保证 f[i + 1][j] 与 f[i + 1][j - 1] 已算好
        for i in range(n - 1, -1, -1):
            # 单个字符本身就是长度为 1 的回文
            f[i][i] = 1
            # j 从小到大，保证 f[i][j - 1] 已算好
            for j in range(i + 1, n):
                if s[i] == s[j]:
                    # 两端相同：套在中间 [i + 1, j - 1] 的最长回文两侧
                    f[i][j] = f[i + 1][j - 1] + 2
                else:
                    # 两端不同：至少舍去一端，取舍左或舍右的较大值
                    f[i][j] = max(f[i + 1][j], f[i][j - 1])

        return f[0][n - 1]

    def longestPalindromeSubseq_1d(self, s: str) -> int:
        """空间优化版：f[j] 表示当前 i 下的 f[i][j]，pre 保存 f[i + 1][j - 1]。"""
        n = len(s)
        f = [0] * n

        for i in range(n - 1, -1, -1):
            # 单字符区间的长度
            f[i] = 1
            # 本轮开始前 f[i] 对应空区间 [i + 1, i]，值为 0
            pre = 0
            for j in range(i + 1, n):
                # 覆盖前先记下 f[i + 1][j]，它将成为下一格的左上角
                old = f[j]
                if s[i] == s[j]:
                    f[j] = pre + 2
                else:
                    # f[j] 仍是 f[i + 1][j]，f[j - 1] 已是 f[i][j - 1]
                    f[j] = max(f[j], f[j - 1])
                pre = old

        return f[n - 1]


# @lc code=end


#
# @lcpr case=start
# "bbbab"\n
# @lcpr case=end

# @lcpr case=start
# "cbbd"\n
# @lcpr case=end

#

if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("bbbab", 4),
        ("cbbd", 2),
        ("a", 1),
        ("aaaa", 4),
        ("abcde", 1),
        ("racecar", 7),
        ("abacdfgdcaba", 11),
    ]

    for s, expected in tests:
        r1 = sol.longestPalindromeSubseq(s)
        r2 = sol.longestPalindromeSubseq_1d(s)
        status = "PASS" if r1 == expected and r2 == expected else "FAIL"
        print(f"longestPalindromeSubseq({s!r}) = {r1} (1D: {r2}), expected = {expected} [{status}]")
