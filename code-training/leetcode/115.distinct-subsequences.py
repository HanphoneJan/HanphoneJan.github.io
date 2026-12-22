#
# @lc app=leetcode.cn id=115 lang=python3
# @lcpr version=30204
#
# [115] 不同的子序列
#


# @lcpr-template-start
from typing import List

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    115. 不同的子序列 - 动态规划（一维递推）

    核心思想：
    逐个扫描 s 的字符，每个字符只有「跳过」和「选上」两条路。
    选上当前字符时，它必须和 t 的下一位相同。

    f[j] 表示用 s 已处理的前缀凑出 t[:j] 的方案数：
    - 跳过 s 的当前字符：f[j] 不变；
    - 选上 s 的当前字符 x：若 x == t[j]，则 f[j+1] += f[j]。

    为了不让同一个字符在同一轮被重复使用，j 要从大到小枚举。
    时间复杂度 O(n*m)，空间复杂度 O(m)。
    """

    def numDistinct(self, s: str, t: str) -> int:
        m = len(t)
        # f[j] 表示凑出 t[:j] 的方案数，空串有 1 种凑法
        f = [0] * (m + 1)
        f[0] = 1

        for x in s:
            # 倒序遍历：f[j] 此时仍是上一轮（还没用到 x）的值
            for j in range(m - 1, -1, -1):
                # x 能接在 t[:j] 后面，凑出 t[:j+1]
                if x == t[j]:
                    f[j + 1] += f[j]

        # 用整个 s 凑出整个 t 的方案数
        return f[m]


# @lc code=end


#
# @lcpr case=start
# "rabbbit"\n"rabbit"\n
# @lcpr case=end

# @lcpr case=start
# "babgbag"\n"bag"\n
# @lcpr case=end


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("rabbbit", "rabbit", 3),
        ("babgbag", "bag", 5),
        ("a", "a", 1),
        ("a", "b", 0),
        ("abc", "abc", 1),
        ("aaaaa", "aa", 10),
    ]

    for s, t, expected in tests:
        result = sol.numDistinct(s, t)
        assert result == expected, f"numDistinct({s!r}, {t!r}) = {result}, expected {expected}"
        print(f"PASS numDistinct({s!r}, {t!r}) = {result}")
