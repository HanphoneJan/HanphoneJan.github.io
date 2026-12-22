#
# @lc app=leetcode.cn id=1143 lang=python3
# @lcpr version=30204
#
# [1143] 最长公共子序列
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def longestCommonSubsequence(self, text1: str, text2: str) -> int:
        """
        滚动数组动态规划，空间 O(m)。

        dp[i][j] 表示 text1 前 i 个字符与 text2 前 j 个字符的最长公共子序列长度。
        f[j] 在覆盖前保存 dp[i-1][j]，覆盖后保存 dp[i][j]；
        pre 保存被覆盖前的 f[j]，也就是下一列要用的 dp[i-1][j-1]。
        """
        m = len(text2)  # 只按第二个字符串的长度开滚动数组
        # f[0] 始终是 0：空串与任何串的公共子序列长度为 0
        f = [0] * (m + 1)

        # 逐行处理：每个字符 x 对应二维表的一行
        for x in text1:
            # pre 表示 dp[i-1][j-1]，新的一行开始时 j=1 的左上角是 0
            pre = 0
            # 列 j 从 1 到 m 正序推进，保证 f[j-1] 已是当前行的值
            for j, y in enumerate(text2, 1):
                # 先存下旧的 f[j]（即 dp[i-1][j]），覆盖后它就消失了
                above = f[j]
                if x == y:  # 比较两个前缀的末尾字符
                    # 末尾字符相同，可以同时接在公共部分后面
                    f[j] = pre + 1
                else:
                    # 至少丢掉一个末尾字符：取丢掉 text1 末尾或丢掉 text2 末尾的较大值
                    f[j] = max(f[j], f[j - 1])
                # 供下一列作为对角线使用
                pre = above

        # 两个完整字符串的最长公共子序列长度
        return f[m]


# @lc code=end



#
# @lcpr case=start
# "abcde"\n"ace"\n
# @lcpr case=end

# @lcpr case=start
# "abc"\n"abc"\n
# @lcpr case=end

# @lcpr case=start
# "abc"\n"def"\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("abcde", "ace", 3),
        ("abc", "abc", 3),
        ("abc", "def", 0),
        ("a", "a", 1),
        ("bsbininm", "jmjkbkjkv", 1),
    ]

    for text1, text2, expected in tests:
        result = sol.longestCommonSubsequence(text1, text2)
        status = "[OK] PASS" if result == expected else "[FAIL] FAIL"
        print(f"text1={text1!r}, text2={text2!r}, result={result}, expected={expected}, {status}")
