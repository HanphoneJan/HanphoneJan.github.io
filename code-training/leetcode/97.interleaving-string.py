#
# @lc app=leetcode.cn id=97 lang=python3
# @lcpr version=30204
#
# [97] 交错字符串
#


# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    97. 交错字符串 - 二维动态规划

    把 s3 的字符依次分配给 s1 或 s2，同时保持 s1、s2 各自的字符顺序。
    状态 dp[i][j] 表示 s1 的前 i 个字符与 s2 的前 j 个字符
    能否交错组成 s3 的前 i+j 个字符。

    转移：
    - 从上方来：s3[i+j-1] 取自 s1[i-1]，要求 dp[i-1][j] 为真且字符相等；
    - 从左边来：s3[i+j-1] 取自 s2[j-1]，要求 dp[i][j-1] 为真且字符相等。

    时间复杂度：O(n*m)
    空间复杂度：O(n*m)，滚动数组版本为 O(m)
    """

    def isInterleave(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # dp[i][j]：s1 前 i 个字符与 s2 前 j 个字符能否拼成 s3 前 i+j 个字符
        dp = [[False] * (m + 1) for _ in range(n + 1)]
        dp[0][0] = True  # 两个空串拼成空串

        # 第一行：只使用 s2 的字符，逐个与 s3 对应位置比较
        for j in range(1, m + 1):
            dp[0][j] = dp[0][j - 1] and s2[j - 1] == s3[j - 1]  # 前一个前缀可行且当前字符相等

        # 逐行填写 i >= 1 的状态
        for i in range(1, n + 1):
            # 第一列：只使用 s1 的字符
            dp[i][0] = dp[i - 1][0] and s1[i - 1] == s3[i - 1]
            # 当前行的每一列，j 从小到大保证上方和左边已算好
            for j in range(1, m + 1):
                # 当前要匹配的 s3 末尾字符下标
                pos = i + j - 1
                # 来源一：最右边字符取自 s1，上方状态必须可行且字符相等
                from_s1 = dp[i - 1][j] and s1[i - 1] == s3[pos]
                # 来源二：最右边字符取自 s2，左边状态必须可行且字符相等
                from_s2 = dp[i][j - 1] and s2[j - 1] == s3[pos]
                # 两条来源任一可行即可
                dp[i][j] = from_s1 or from_s2

        # 终点状态就是答案
        return dp[n][m]

    def isInterleave_rolling(self, s1: str, s2: str, s3: str) -> bool:
        n, m = len(s1), len(s2)  # 两个源串的长度
        # 长度不匹配时不可能交错组成
        if n + m != len(s3):
            return False  # 直接判定失败

        # f[j] 保存当前行的状态；未更新前是上一行 (i-1, j)，更新后是当前行 (i, j)
        f = [False] * (m + 1)
        f[0] = True  # 两个空串拼成空串
        # 初始化第 0 行：只取 s2，逐列比较
        for j in range(1, m + 1):
            # 前一列可行且当前字符相等才为真
            f[j] = f[j - 1] and s2[j - 1] == s3[j - 1]

        # 逐行向上滚动，处理 s1 的前 i 个字符
        for i in range(1, n + 1):
            # 第 0 列只取 s1，只能从上一行的 f[0] 继承
            f[0] = f[0] and s1[i - 1] == s3[i - 1]
            # 从左到右更新当前行，保证 f[j-1] 已是当前行的值
            for j in range(1, m + 1):
                # 先读旧的 f[j]（上一行），再写回新的 f[j]
                from_s1 = f[j] and s1[i - 1] == s3[i + j - 1]
                # f[j-1] 已经更新为当前行左边一格
                from_s2 = f[j - 1] and s2[j - 1] == s3[i + j - 1]
                # 两种来源任一可行即可
                f[j] = from_s1 or from_s2

        # f[m] 保存右下角 dp[n][m]
        return f[m]

# @lc code=end


#
# @lcpr case=start
# "aabcc"\n"dbbca"\n"aadbbcbcac"\n
# @lcpr case=end

# @lcpr case=start
# "aabcc"\n"dbbca"\n"aadbbbaccc"\n
# @lcpr case=end

# @lcpr case=start
# ""\n""\n""\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("aabcc", "dbbca", "aadbbcbcac", True),
        ("aabcc", "dbbca", "aadbbbaccc", False),
        ("", "", "", True),
        ("a", "", "a", True),
        ("", "a", "a", True),
        ("a", "b", "ab", True),
        ("a", "b", "ba", True),
        ("ab", "cd", "acbd", True),
        ("ab", "cd", "abcd", True),
        ("aa", "ab", "aaba", True),
        ("a", "b", "abx", False),
        ("abc", "def", "abdecf", True),
    ]

    for s1, s2, s3, expected in tests:
        result = sol.isInterleave(s1, s2, s3)
        rolling = sol.isInterleave_rolling(s1, s2, s3)
        ok = result == expected and rolling == expected
        print(
            f"isInterleave({s1!r}, {s2!r}, {s3!r}) = {result}, rolling = {rolling}, "
            f"expected = {expected}, {'PASS' if ok else 'FAIL'}"
        )
        assert ok
