#
# @lc app=leetcode.cn id=132 lang=python3
# @lcpr version=30204
#
# [132] 分割回文串 II
#


# @lcpr-template-start
from typing import List

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    132. 分割回文串 II - 动态规划

    核心思想：
    1. 先用区间 DP 预处理出每个子串 s[l:r+1] 是否为回文串；
    2. 再用线性 DP 求前缀 s[:r+1] 的最少分割次数。

    is_pal[l][r] 依赖 is_pal[l+1][r-1]，
    所以左端点 l 从大到小枚举，右端点 r 从小到大枚举。

    f[r] 表示把 s[:r+1] 分成若干个回文串的最少刀数：
    - 若 s[:r+1] 本身就是回文串，f[r] = 0；
    - 否则枚举最后一段的左端点 l，若 s[l:r+1] 是回文串，
      就在 l-1 和 l 之间切一刀，f[r] = min(f[r], f[l-1] + 1)。

    时间复杂度 O(n^2)，空间复杂度 O(n^2)。
    """

    def minCut(self, s: str) -> int:
        n = len(s)

        # pal[l][r] = 1 表示子串 s[l:r+1] 是回文串
        pal = [bytearray(n) for _ in range(n)]

        # 左端点必须从大到小，因为 pal[l][r] 用到 pal[l+1][r-1]
        for l in range(n - 1, -1, -1):
            # 单个字符一定是回文串
            pal[l][l] = 1
            for r in range(l + 1, n):
                # 两端相等，且中间部分（或长度为 2）也是回文串
                if s[l] == s[r] and (r - l == 1 or pal[l + 1][r - 1]):
                    pal[l][r] = 1

        # f[r] 表示把前缀 s[:r+1] 分割成回文串的最少次数
        f = [0] * n
        for r in range(n):
            # 整个前缀已经是回文串，一刀都不用切
            if pal[0][r]:
                f[r] = 0
                continue

            best = n
            # 枚举最后一段回文串的左端点 l（l=0 的情况上面已处理）
            for l in range(1, r + 1):
                # 最后一段 s[l:r+1] 是回文串，可以在 l 前切一刀
                if pal[l][r]:
                    best = min(best, f[l - 1] + 1)
            f[r] = best

        # 整个字符串的最少分割次数
        return f[n - 1]


# @lc code=end


#
# @lcpr case=start
# "aab"\n
# @lcpr case=end

# @lcpr case=start
# "a"\n
# @lcpr case=end

# @lcpr case=start
# "ab"\n
# @lcpr case=end


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("aab", 1),
        ("a", 0),
        ("ab", 1),
        ("aa", 0),
        ("abab", 1),
        ("aabb", 1),
        ("abcde", 4),
    ]

    for s, expected in tests:
        result = sol.minCut(s)
        assert result == expected, f"minCut({s!r}) = {result}, expected {expected}"
        print(f"PASS minCut({s!r}) = {result}")
