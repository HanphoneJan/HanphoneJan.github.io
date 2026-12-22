#
# @lc app=leetcode.cn id=746 lang=python3
# @lcpr version=30204
#
# [746] 使用最小花费爬楼梯
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def minCostClimbingStairs(self, cost: List[int]) -> int:
        """
        746. 使用最小花费爬楼梯 - 线性递推 + 滚动变量

        f[i] 表示爬到第 i 级台阶的最小花费，楼顶是第 n 级（n = len(cost)）。
        f[0] = f[1] = 0，因为可以从第 0 或第 1 级免费出发。
        最后一步要么从 i-1 爬 1 级（花 cost[i-1]），要么从 i-2 爬 2 级（花 cost[i-2]）。

        时间复杂度：O(n)
        空间复杂度：O(1)
        """
        n = len(cost)
        # f0 对应 f[i-2]，f1 对应 f[i-1]，两者初始都是 f[0] = f[1] = 0
        f0 = 0
        f1 = 0
        for i in range(2, n + 1):
            # 从 i-1 付 cost[i-1] 上 1 级，或从 i-2 付 cost[i-2] 上 2 级
            f2 = min(f1 + cost[i - 1], f0 + cost[i - 2])
            # 滚动向前：下一轮的 f[i-2] 是当前的 f[i-1]
            f0, f1 = f1, f2
        return f1
# @lc code=end


#
# @lcpr case=start
# [10,15,20]\n
# @lcpr case=end

# @lcpr case=start
# [1,100,1,1,1,100,1,1,100,1]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([10, 15, 20], 15),
        ([1, 100, 1, 1, 1, 100, 1, 1, 100, 1], 6),
        ([0, 0], 0),
        ([1, 2], 1),
    ]

    all_passed = True
    for cost, expected in tests:
        result = sol.minCostClimbingStairs(cost)
        ok = result == expected
        all_passed = all_passed and ok
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} cost={cost}, result={result}, expected={expected}")

    print("All tests PASS" if all_passed else "Some tests FAIL")
