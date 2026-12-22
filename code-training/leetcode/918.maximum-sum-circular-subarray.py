#
# @lc app=leetcode.cn id=918 lang=python3
# @lcpr version=30204
#
# [918] 环形子数组的最大和
#

# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    """
    918. 环形子数组的最大和 - 动态规划

    环形子数组分两种情况：
    1. 不跨越数组末尾：就是普通的最大子数组和；
    2. 跨越数组末尾：由一段前缀和一段后缀拼成，等价于
       总和 - 中间被挖掉的那一段的最小子数组和。

    一次遍历同时维护：
      max_end = 以当前位置结尾的最大子数组和
      max_sum = 全局最大子数组和
      min_end = 以当前位置结尾的最小子数组和
      min_sum = 全局最小子数组和

    如果 max_sum < 0，说明所有数都是负数，此时空子数组的代价 0
    不能参与比较，直接返回 max_sum。

    时间复杂度：O(n)
    空间复杂度：O(1)
    """

    def maxSubarraySumCircular(self, nums: List[int]) -> int:
        total = sum(nums)  # 数组总和

        # 以第一个元素结尾时的最大、最小子数组和，也是当前全局最优
        max_end = max_sum = nums[0]
        min_end = min_sum = nums[0]  # 最小子数组的初始值

        # 从第二个元素开始向后递推
        for x in nums[1:]:
            # 以 x 结尾的最大子数组：接在前一段后面，或从 x 重新开始
            max_end = max(x, max_end + x)
            max_sum = max(max_sum, max_end)  # 更新全局最大和

            # 以 x 结尾的最小子数组：接在前一段后面，或从 x 重新开始
            min_end = min(x, min_end + x)
            min_sum = min(min_sum, min_end)  # 更新全局最小和

        # 全为负数时 total - min_sum 会等于 0（对应空子数组），不能拿来比较
        if max_sum < 0:
            return max_sum  # 最大子数组和就是负数里最大的那个

        # 不跨末尾的最大和，或跨末尾时总和减去最小子数组和
        return max(max_sum, total - min_sum)


# @lc code=end


#
# @lcpr case=start
# [1,-2,3,-2]
# @lcpr case=end

# @lcpr case=start
# [5,-3,5]
# @lcpr case=end

# @lcpr case=start
# [3,-2,2,-3]
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([1, -2, 3, -2], 3),
        ([5, -3, 5], 10),
        ([3, -2, 2, -3], 3),
        ([-3, -2, -3], -2),
        ([5], 5),
        ([-5], -5),
        ([1, 2, 3], 6),
        ([2, -2, 2, -2], 2),
    ]

    for nums, expected in tests:
        result = sol.maxSubarraySumCircular(nums)
        print(
            f"nums={nums}, result={result}, expected={expected}, "
            f"{'PASS' if result == expected else 'FAIL'}"
        )
