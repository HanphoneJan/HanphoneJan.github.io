#
# @lc app=leetcode.cn id=377 lang=python3
# @lcpr version=30204
#
# [377] 组合总和 Ⅳ
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def combinationSum4(self, nums: List[int], target: int) -> int:
        """
        排列数动态规划（本质是步长可任选的爬楼梯）。

        f[i] 表示和为 i 的有序序列个数。
        枚举 i 的最后一个数 x，去掉它之后剩下一个和为 i-x 的有序序列，
        所以 f[i] 等于所有可用的 f[i-x] 之和。
        """
        # f[0] = 1：空序列的和为 0，作为递推的起点
        f = [0] * (target + 1)
        f[0] = 1  # 空序列的方案数为 1

        # 按目标和从小到大计算，保证 f[i-x] 已经算好
        for i in range(1, target + 1):
            # 外层是目标和，内层是最后一个数，因此顺序不同会被算成不同方案
            for x in nums:
                if x <= i:  # 只有不超过 i 的数才能作为最后一个
                    f[i] += f[i - x]

        # 返回 target 对应的方案数
        return f[target]


# @lc code=end



#
# @lcpr case=start
# [1, 2, 3]\n4\n
# @lcpr case=end

# @lcpr case=start
# [9]\n3\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([1, 2, 3], 4, 7),
        ([9], 3, 0),
        ([1, 2], 3, 3),
        ([1], 5, 1),
        ([2, 3], 5, 2),
    ]

    for nums, target, expected in tests:
        result = sol.combinationSum4(nums, target)
        status = "[OK] PASS" if result == expected else "[FAIL] FAIL"
        print(f"nums={nums}, target={target}, result={result}, expected={expected}, {status}")
