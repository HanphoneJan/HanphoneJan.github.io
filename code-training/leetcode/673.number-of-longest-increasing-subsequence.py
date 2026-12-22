#
# @lc app=leetcode.cn id=673 lang=python3
# @lcpr version=30204
#
# [673] 最长递增子序列的个数
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def findNumberOfLIS(self, nums: List[int]) -> int:
        """
        673. 最长递增子序列的个数 - 序列 DP

        length[i]：以 nums[i] 结尾的最长严格递增子序列的长度。
        count[i]：以 nums[i] 结尾的最长严格递增子序列的个数。

        对每个 j < i 且 nums[j] < nums[i]：
        - length[j] + 1 > length[i]：找到更长的序列，长度更新，个数重置为 count[j]。
        - length[j] + 1 == length[i]：同样长，把 count[j] 累加进来。

        时间复杂度：O(n^2)
        空间复杂度：O(n)
        """
        n = len(nums)
        # 每个元素单独构成长度 1 的子序列，初始个数为 1
        length = [1] * n
        count = [1] * n

        for i in range(n):
            for j in range(i):
                if nums[j] < nums[i]:
                    candidate = length[j] + 1
                    if candidate > length[i]:
                        # 更长的序列出现了，之前的方案都不再是最长，个数直接重置
                        length[i] = candidate
                        count[i] = count[j]
                    elif candidate == length[i]:
                        # 长度相同的前驱，各自贡献 count[j] 条不同下标的子序列
                        count[i] += count[j]

        max_len = max(length)
        # 全局最长长度可能在多个结尾出现，把这些结尾的方案数相加
        return sum(count[i] for i in range(n) if length[i] == max_len)
# @lc code=end


#
# @lcpr case=start
# [1,3,5,4,7]\n
# @lcpr case=end

# @lcpr case=start
# [2,2,2,2,2]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([1, 3, 5, 4, 7], 2),
        ([2, 2, 2, 2, 2], 5),
        ([1, 2, 3], 1),
        ([1, 2, 2, 3], 2),
        ([1, 1, 1], 3),
    ]

    all_passed = True
    for nums, expected in tests:
        result = sol.findNumberOfLIS(nums)
        ok = result == expected
        all_passed = all_passed and ok
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} nums={nums}, result={result}, expected={expected}")

    print("All tests PASS" if all_passed else "Some tests FAIL")
