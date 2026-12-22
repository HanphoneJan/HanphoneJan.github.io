#
# @lc app=leetcode.cn id=91 lang=python3
# @lcpr version=30204
#
# [91] 解码方法
#


# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    91. 解码方法 - 动态规划

    状态：
    f[i] 表示 s 的前 i 个字符有多少种解码方法。

    转移：
    - 最后一个字符 s[i-1] 单独解码：只要它不是 '0'，就能接在 f[i-1] 后面；
    - 最后两个字符 s[i-2:i] 合并解码：要求 i >= 2、s[i-2] 不是 '0'，
      且两位数字不超过 26，能接在 f[i-2] 后面。

    边界：
    f[0] = 1，表示空串有 1 种解码方式。

    时间复杂度：O(n)
    空间复杂度：O(n)，滚动变量版本为 O(1)
    """

    def numDecodings(self, s: str) -> int:
        n = len(s)  # 字符串总长度
        # f[i] 表示前 i 个字符的解码方法数
        f = [0] * (n + 1)
        # 空串算 1 种，作为递推起点，让前两位能合并时 f[2] 可以加上它
        f[0] = 1

        # 按前缀长度从小到大填表
        for i in range(1, n + 1):
            # 最后一位单独解码；'0' 不能单独映射成字母
            if s[i - 1] != '0':
                f[i] += f[i - 1]
            # 最后两位合并解码，范围必须在 10 到 26 之间
            if i > 1 and s[i - 2] != '0' and int(s[i - 2:i]) <= 26:
                f[i] += f[i - 2]

        # 整个字符串的解码方法数
        return f[n]

    def numDecodings_rolling(self, s: str) -> int:
        # a = f[i-2]，b = f[i-1]，初始对应 f[-1] 和 f[0]
        a, b = 0, 1
        # 按前缀长度逐位推进
        for i in range(1, len(s) + 1):
            cur = 0  # 当前前缀 f[i] 的方法数
            # 当前字符单独解码
            if s[i - 1] != '0':
                cur += b
            # 当前字符与前一位合并解码
            if i > 1 and s[i - 2] != '0' and int(s[i - 2:i]) <= 26:
                cur += a
            # 滚动前进：原来的 f[i-1] 变成下一轮的 f[i-2]
            a, b = b, cur

        # b 保存 f[n]
        return b


# @lc code=end


#
# @lcpr case=start
# "12"\n
# @lcpr case=end

# @lcpr case=start
# "226"\n
# @lcpr case=end

# @lcpr case=start
# "06"\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ("12", 2),
        ("226", 3),
        ("06", 0),
        ("0", 0),
        ("10", 1),
        ("100", 0),
        ("27", 1),
        ("11106", 2),
        ("1", 1),
    ]

    for s, expected in tests:
        result = sol.numDecodings(s)
        rolling = sol.numDecodings_rolling(s)
        ok = result == expected and rolling == expected
        print(
            f"numDecodings({s!r}) = {result}, rolling = {rolling}, "
            f"expected = {expected}, {'PASS' if ok else 'FAIL'}"
        )
        assert ok
