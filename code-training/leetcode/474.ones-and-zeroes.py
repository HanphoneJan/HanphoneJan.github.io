#
# @lc app=leetcode.cn id=474 lang=python3
# @lcpr version=30204
#
# [474] 一和零
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    """
    474. 一和零 - 二维 0/1 背包

    每个字符串是一件物品，体积是 (0 的个数, 1 的个数)，价值是 1。
    背包容量是 (m, n)，问最多能装几件。

    f[j][k]：最多用 j 个 0 和 k 个 1 时能选出的最多字符串数量。
    对每个字符串倒序更新两维：不选保持 f[j][k]，选则从
    f[j - cnt0][k - cnt1] 转移过来并加 1。

    时间复杂度：O(len(strs) * m * n + 所有字符串长度之和)
    空间复杂度：O(m * n)
    """

    def findMaxForm(self, strs: List[str], m: int, n: int) -> int:
        # f[j][k] 表示至多用 j 个 '0' 和 k 个 '1' 能选出的最大子集长度
        f = [[0] * (n + 1) for _ in range(m + 1)]

        for s in strs:
            cnt0 = s.count('0')
            cnt1 = len(s) - cnt0
            # 两维都倒序：保证 f[j - cnt0][k - cnt1] 来自处理当前字符串之前
            for j in range(m, cnt0 - 1, -1):
                for k in range(n, cnt1 - 1, -1):
                    # 选当前字符串：花掉 cnt0 个 0、cnt1 个 1，数量加 1
                    take = f[j - cnt0][k - cnt1] + 1
                    if take > f[j][k]:
                        f[j][k] = take

        return f[m][n]


# @lc code=end


#
# @lcpr case=start
# ["10","0001","111001","1","0"]\n5\n3\n
# @lcpr case=end

# @lcpr case=start
# ["10","0","1"]\n1\n1\n
# @lcpr case=end

#

if __name__ == "__main__":
    sol = Solution()

    tests = [
        (["10", "0001", "111001", "1", "0"], 5, 3, 4),
        (["10", "0", "1"], 1, 1, 2),
        (["0", "1"], 1, 1, 2),
        (["00", "000"], 1, 1, 0),
        (["10", "0001", "111001", "1", "0"], 4, 3, 3),
    ]

    for strs, m, n, expected in tests:
        result = sol.findMaxForm(strs, m, n)
        status = "PASS" if result == expected else "FAIL"
        print(f"findMaxForm({strs}, {m}, {n}) = {result}, expected = {expected} [{status}]")
