#
# @lc app=leetcode.cn id=213 lang=python3
# @lcpr version=30204
#
# [213] 打家劫舍 II
#


# @lcpr-template-start
from typing import List

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    213. 打家劫舍 II - 动态规划（环形拆分）

    核心思想：
    首尾相邻，所以第 0 间和最后一间不能同时偷。
    按「不偷哪一端」拆成两条直线，分别用 198 题的滚动 DP 求最大值：
    - 不偷最后一间：只考虑下标 [0, n-2]；
    - 不偷第一间：只考虑下标 [1, n-1]。
    两者取最大值就覆盖了全部合法方案。

    直线区间 [left, right) 的转移：
        prev2, prev1 = prev1, max(prev1, prev2 + nums[i])
    prev2 是前两间为止的最优值，prev1 是前一间为止的最优值。

    只有一个房屋时直接返回它，避免两条区间都为空。
    时间复杂度 O(n)，空间复杂度 O(1)。
    """

    def _rob_line(self, nums: List[int], left: int, right: int) -> int:
        # prev2 表示到 i-2 为止的最高金额，prev1 表示到 i-1 为止的最高金额
        prev2 = 0
        prev1 = 0
        for i in range(left, right):
            # 偷当前房屋：prev2 + nums[i]；不偷：prev1
            prev2, prev1 = prev1, max(prev1, prev2 + nums[i])
        # 区间扫完后的最优金额
        return prev1

    def rob(self, nums: List[int]) -> int:
        n = len(nums)
        # 只有一间房时它没有邻居，直接偷
        if n == 1:
            return nums[0]

        # 方案一：不偷最后一间；方案二：不偷第一间
        skip_last = self._rob_line(nums, 0, n - 1)
        skip_first = self._rob_line(nums, 1, n)
        # 两种拆分覆盖所有合法选择，取较大值
        return max(skip_last, skip_first)


# @lc code=end


#
# @lcpr case=start
# [2,3,2]\n
# @lcpr case=end

# @lcpr case=start
# [1,2,3,1]\n
# @lcpr case=end

# @lcpr case=start
# [1,2,3]\n
# @lcpr case=end


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([2, 3, 2], 3),
        ([1, 2, 3, 1], 4),
        ([1, 2, 3], 3),
        ([1], 1),
        ([1, 2], 2),
        ([0, 0, 0], 0),
    ]

    for nums, expected in tests:
        result = sol.rob(nums)
        assert result == expected, f"rob({nums}) = {result}, expected {expected}"
        print(f"PASS rob({nums}) = {result}")
