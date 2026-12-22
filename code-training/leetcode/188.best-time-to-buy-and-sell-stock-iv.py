#
# @lc app=leetcode.cn id=188 lang=python3
# @lcpr version=30204
#
# [188] 买卖股票的最佳时机 IV
#


# @lcpr-template-start
from typing import List

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    188. 买卖股票的最佳时机 IV - 动态规划（状态机）

    核心思想：
    按天推进，每天结束时只记录两个状态：
    - cash[j]：最多用 j 笔交易额度、手里不持有股票时的最大利润；
    - hold[j]：已经用掉 j 笔交易额度、手里持有股票时的最大利润。

    每笔交易 = 一次买入 + 一次卖出，买入时占用一个额度。
    对每一天的价格 p，有两条转移：
        cash[j] = max(cash[j], hold[j] + p)      # 今天卖出
        hold[j] = max(hold[j], cash[j-1] - p)    # 今天买入
    j 从大到小枚举，保证同一天不会既买入又卖出、重复占用额度。

    时间复杂度 O(n*k)，空间复杂度 O(k)。
    """

    def maxProfit(self, k: int, prices: List[int]) -> int:
        NEG = -10**18

        # cash[j]：不持股、至多完成 j 笔交易的最大利润
        cash = [0] * (k + 1)
        # hold[j]：持股、已经用掉 j 笔额度的最大利润（初始不可达）
        hold = [NEG] * (k + 1)

        for p in prices:
            # 倒序遍历，cash[j-1] 还是今天更新前的值
            for j in range(k, 0, -1):
                # 今天不操作，或把手里的股票以价格 p 卖掉
                cash[j] = max(cash[j], hold[j] + p)
                # 今天不操作，或用第 j 个额度以价格 p 买入
                hold[j] = max(hold[j], cash[j - 1] - p)

        # 最终必须空仓，最多用 k 笔额度的最大利润
        return cash[k]


# @lc code=end


#
# @lcpr case=start
# 2\n[2,4,1]\n
# @lcpr case=end

# @lcpr case=start
# 2\n[3,2,6,5,0,3]\n
# @lcpr case=end


if __name__ == "__main__":
    sol = Solution()

    tests = [
        (2, [2, 4, 1], 2),
        (2, [3, 2, 6, 5, 0, 3], 7),
        (1, [7, 6, 4, 3, 1], 0),
        (3, [1, 2, 3, 4, 5], 4),
        (2, [1], 0),
    ]

    for k, prices, expected in tests:
        result = sol.maxProfit(k, prices)
        assert result == expected, f"maxProfit({k}, {prices}) = {result}, expected {expected}"
        print(f"PASS maxProfit({k}, {prices}) = {result}")
