#
# @lc app=leetcode.cn id=174 lang=python3
# @lcpr version=30204
#
# [174] 地下城游戏
#


# @lcpr-template-start
from typing import List

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    174. 地下城游戏 - 动态规划（从终点倒推）

    核心思想：
    正着走需要同时记录「路径和」和「最小初始生命值」，
    两个目标会互相牵制，无法只保留一个最优值。
    倒着推只关心「从这一格继续走到终点至少还需要多少血」。

    dp[i][j] 表示进入房间 (i,j) 之前至少需要多少生命值，
    才能活着穿过这个房间并最终到达终点。

    从 (i,j) 出发，下一步只能去下方或右方，选需求更小的那一格：
        need = min(dp[i+1][j], dp[i][j+1])
    穿过当前房间后要剩 need 点血，所以进入前至少需要
        need - dungeon[i][j]
    同时进入任何房间前的生命值都不能小于 1。

    为避免边界判断，在矩阵外补一圈极大值，并把终点右侧、
    下方的两个虚拟格子设为 1。

    时间复杂度 O(m*n)，空间复杂度 O(m*n)。
    """

    def calculateMinimumHP(self, dungeon: List[List[int]]) -> int:
        n, m = len(dungeon), len(dungeon[0])
        INF = 10**9

        # 多开一行一列，边界格默认是不可达的极大值
        dp = [[INF] * (m + 1) for _ in range(n + 1)]
        # 到达终点后至少还要剩 1 点血，虚拟终点需求为 1
        dp[n][m - 1] = 1
        dp[n - 1][m] = 1

        # 从右下角往左上角填表
        for i in range(n - 1, -1, -1):
            for j in range(m - 1, -1, -1):
                # 下一步走向下方或右方中需求更小的那格
                need = min(dp[i + 1][j], dp[i][j + 1])
                # 进入当前房间前至少 1 点血，且扣完/加完后要够 need
                dp[i][j] = max(1, need - dungeon[i][j])

        # 在左上角进入第一间房前所需的最低生命值
        return dp[0][0]


# @lc code=end


#
# @lcpr case=start
# [[-2,-3,3],[-5,-10,1],[10,30,-5]]\n
# @lcpr case=end

# @lcpr case=start
# [[0]]\n
# @lcpr case=end


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([[-2, -3, 3], [-5, -10, 1], [10, 30, -5]], 7),
        ([[0]], 1),
        ([[-1]], 2),
        ([[1, -3, 3], [0, -2, 0], [-3, -3, -3]], 3),
    ]

    for dungeon, expected in tests:
        result = sol.calculateMinimumHP(dungeon)
        assert result == expected, f"calculateMinimumHP({dungeon}) = {result}, expected {expected}"
        print(f"PASS calculateMinimumHP({dungeon}) = {result}")
