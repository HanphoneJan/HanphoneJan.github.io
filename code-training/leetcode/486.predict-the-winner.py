#
# @lc app=leetcode.cn id=486 lang=python3
# @lcpr version=30204
#
# [486] 预测赢家
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    """
    486. 预测赢家 - 区间动态规划（博弈）

    总得分固定为 nums 之和，所以只需比较两人的得分差。
    f[i][j] 表示只考虑子数组 nums[i..j] 时，当前先手
    「自己的得分 - 对方的得分」的最大值。

    递推：
        f[i][j] = max(nums[i] - f[i + 1][j], nums[j] - f[i][j - 1])

    时间复杂度：O(n^2)
    空间复杂度：O(n^2)，可用一维数组压到 O(n)
    """

    def predictTheWinner(self, nums: List[int]) -> bool:
        n = len(nums)
        # f[i][j]：区间 [i, j] 上先手得分减后手得分的最大值
        f = [[0] * n for _ in range(n)]

        # i 从大到小，保证 f[i + 1][j] 已算好；j 从小到大，保证 f[i][j - 1] 已算好
        for i in range(n - 1, -1, -1):
            # 区间只剩一个数时，先手拿走它，净胜分为 nums[i]
            f[i][i] = nums[i]
            for j in range(i + 1, n):
                # 拿左端：得到 nums[i]，对手在 [i + 1, j] 上成为先手
                pick_left = nums[i] - f[i + 1][j]
                # 拿右端：得到 nums[j]，对手在 [i, j - 1] 上成为先手
                pick_right = nums[j] - f[i][j - 1]
                f[i][j] = max(pick_left, pick_right)

        # 平局也算玩家 1 赢，所以是 >= 0
        return f[0][n - 1] >= 0

    def predictTheWinner_1d(self, nums: List[int]) -> bool:
        """空间优化版：f[j] 在覆盖前是上一行的 f[i + 1][j]，覆盖后是 f[i][j]。"""
        n = len(nums)
        f = [0] * n

        for i in range(n - 1, -1, -1):
            # 覆盖前 f[i] 存的是无效区间 f[i + 1][i]，直接写入对角线基值
            f[i] = nums[i]
            for j in range(i + 1, n):
                # 此时 f[j] 还是 f[i + 1][j]，f[j - 1] 已经是当前行的 f[i][j - 1]
                f[j] = max(nums[i] - f[j], nums[j] - f[j - 1])

        return f[n - 1] >= 0


# @lc code=end


#
# @lcpr case=start
# [1,5,2]\n
# @lcpr case=end

# @lcpr case=start
# [1,5,233,7]\n
# @lcpr case=end

#

if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([1, 5, 2], False),
        ([1, 5, 233, 7], True),
        ([7], True),
        ([1, 2], True),
        ([0, 0], True),
        ([2, 3, 1], True),
    ]

    for nums, expected in tests:
        r1 = sol.predictTheWinner(nums)
        r2 = sol.predictTheWinner_1d(nums)
        status = "PASS" if r1 == expected and r2 == expected else "FAIL"
        print(f"predictTheWinner({nums}) = {r1} (1D: {r2}), expected = {expected} [{status}]")
