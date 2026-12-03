#
# @lc app=leetcode.cn id=56 lang=python3
# @lcpr version=30204
#
# [56] 合并区间
#


# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
from typing import List


class Solution:
    def merge(self, intervals: List[List[int]]) -> List[List[int]]:
        """
        合并区间 - 贪心算法

        核心思想：按左端点排序，维护当前合并区间
        """
        # 按左端点排序（关键步骤）
        intervals.sort(key=lambda x: x[0])
        n = len(intervals)

        if n <= 1:
            return intervals

        merged = [intervals[0]]  # 初始化 merged 为第一个区间

        for curr in intervals[1:]:
            prev = merged[-1]  # 上一个合并后的区间

            # 检查是否重叠：当前区间的左端点 <= 上一个区间的右端点
            if curr[0] <= prev[1]:
                # 重叠，合并区间：更新右端点为两者的最大值
                prev[1] = max(prev[1], curr[1])
            else:
                # 不重叠，添加新区间
                merged.append(curr)

        return merged

# @lc code=end
