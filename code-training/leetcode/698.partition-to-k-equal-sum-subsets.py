#
# @lc app=leetcode.cn id=698 lang=python3
# @lcpr version=30204
#
# [698] 划分为k个相等的子集
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def canPartitionKSubsets(self, nums: List[int], k: int) -> bool:
        """
        698. 划分为k个相等的子集 - 状态压缩 DP

        n <= 16，用 mask 表示已经放进子集的元素。若 mask 可达，它对应的元素和
        对 target 取余就是当前正在拼的那一组已经凑出的和。
        dp[mask] 记录这个余数，-1 表示该 mask 不可达。

        时间复杂度：O(n * 2^n)
        空间复杂度：O(2^n)
        """
        total = sum(nums)
        if total % k != 0:
            # 总和不能均分成 k 份，直接不可能
            return False
        target = total // k
        if max(nums) > target:
            # 单个元素比目标还大，放不进任何一组
            return False

        n = len(nums)
        dp = [-1] * (1 << n)
        dp[0] = 0  # 一个元素都没选时，当前组进度为 0

        for mask in range(1 << n):
            remainder = dp[mask]
            if remainder == -1:
                # 这个子集凑不出来，跳过
                continue
            for i in range(n):
                if (mask >> i) & 1:
                    # 第 i 个数已经选过
                    continue
                nxt = remainder + nums[i]
                if nxt > target:
                    # 当前组放不下，不能选
                    continue
                new_mask = mask | (1 << i)
                if dp[new_mask] != -1:
                    # 同一个 new_mask 的余数只由元素和决定，已标记过就不必再写
                    continue
                # 刚好凑满一组就归零开启下一组，否则保留当前进度
                dp[new_mask] = 0 if nxt == target else nxt

        # 全部元素都选完时，若可达则总和是 target 的整数倍，余数必为 0
        return dp[(1 << n) - 1] == 0
# @lc code=end


#
# @lcpr case=start
# [4,3,2,3,5,2,1]\n4\n
# @lcpr case=end

# @lcpr case=start
# [1,2,3,4]\n3\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([4, 3, 2, 3, 5, 2, 1], 4, True),
        ([1, 2, 3, 4], 3, False),
        ([2, 2, 2, 2], 4, True),
        ([1, 1, 1, 1], 2, True),
        ([2, 2, 2, 2, 2, 2], 3, True),
    ]

    all_passed = True
    for nums, k, expected in tests:
        result = sol.canPartitionKSubsets(nums, k)
        ok = result == expected
        all_passed = all_passed and ok
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} nums={nums}, k={k}, result={result}, expected={expected}")

    print("All tests PASS" if all_passed else "Some tests FAIL")
