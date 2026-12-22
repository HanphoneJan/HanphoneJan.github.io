#
# @lc app=leetcode.cn id=1049 lang=python3
# @lcpr version=30204
#
# [1049] 最后一块石头的重量 II
#

# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    """
    1049. 最后一块石头的重量 II - 0/1 背包

    每次把 x、y 粉碎成 y-x，相当于给每块石头最终赋一个正号或负号，
    最后剩下的重量就是两组石头重量之差。
    设总重量为 total，选出一个子集作为负号堆，其和为 s，
    则剩余重量为 total - 2 * s。要让结果最小，就要让 s 尽量接近 total / 2
    且不超过它。

    问题变成 0/1 背包：容量为 target = total // 2，
    每块石头的重量和价值都是 stones[i]，求不超过容量的最大价值。
    dp[j] 表示容量不超过 j 时能选出的最大石头重量和。

    时间复杂度：O(n * total)
    空间复杂度：O(total)
    """

    def lastStoneWeightII(self, stones: List[int]) -> int:
        total = sum(stones)   # 所有石头的总重量
        target = total // 2   # 负号堆的重量不超过总和的一半

        # dp[j]：容量不超过 j 时，能选出的最大石头重量和
        dp = [0] * (target + 1)

        # 逐块石头考虑选或不选
        for stone in stones:
            # 0/1 背包必须倒序，避免同一块石头在同一轮被重复使用
            for j in range(target, stone - 1, -1):
                dp[j] = max(dp[j], dp[j - stone] + stone)  # 选或不选取较大

        # 较大的那堆减去较小那堆，就是最后剩下的重量
        return total - 2 * dp[target]


# @lc code=end


#
# @lcpr case=start
# [2,7,4,1,8,1]
# @lcpr case=end

# @lcpr case=start
# [31,26,33,21,40]
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([2, 7, 4, 1, 8, 1], 1),
        ([31, 26, 33, 21, 40], 5),
        ([1], 1),
        ([1, 1], 0),
        ([2, 2, 2], 2),
        ([1, 2, 3, 4, 5], 1),
        ([10, 10, 10], 10),
    ]

    for stones, expected in tests:
        result = sol.lastStoneWeightII(stones)
        print(
            f"stones={stones}, result={result}, expected={expected}, "
            f"{'PASS' if result == expected else 'FAIL'}"
        )
