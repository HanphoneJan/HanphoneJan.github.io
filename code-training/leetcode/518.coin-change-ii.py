#
# @lc app=leetcode.cn id=518 lang=python3
# @lcpr version=30204
#
# [518] 零钱兑换 II
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def change(self, amount: int, coins: List[int]) -> int:
        """
        完全背包求组合数。

        f[c] 表示凑出金额 c 的组合数。
        外层枚举硬币、内层正序枚举金额：
        - 外层固定硬币，保证 1+2 和 2+1 只会按硬币顺序被算一次；
        - 内层正序，f[c-x] 已经包含当前硬币，所以同一种硬币可以使用多次。
        """
        # f[0] = 1：凑出 0 只有「一枚都不用」这一种方案
        f = [0] * (amount + 1)
        f[0] = 1  # 凑出金额 0 的空方案

        # 一种硬币一种硬币地考虑，固定组合里的硬币顺序
        for x in coins:
            # 金额小于 x 时用不上这枚硬币，从 x 开始正序枚举
            for c in range(x, amount + 1):
                # 使用至少一枚 x 后，剩余金额 c-x 的方案数为 f[c-x]
                f[c] += f[c - x]

        # 返回凑出 amount 的组合数
        return f[amount]


# @lc code=end



#
# @lcpr case=start
# 5\n[1, 2, 5]\n
# @lcpr case=end

# @lcpr case=start
# 3\n[2]\n
# @lcpr case=end

# @lcpr case=start
# 10\n[10]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        (5, [1, 2, 5], 4),
        (3, [2], 0),
        (10, [10], 1),
        (0, [1, 2, 5], 1),
        (5, [1, 2], 3),
    ]

    for amount, coins, expected in tests:
        result = sol.change(amount, coins)
        status = "[OK] PASS" if result == expected else "[FAIL] FAIL"
        print(f"amount={amount}, coins={coins}, result={result}, expected={expected}, {status}")
