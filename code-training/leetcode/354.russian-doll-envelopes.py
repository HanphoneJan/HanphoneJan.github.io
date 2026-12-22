#
# @lc app=leetcode.cn id=354 lang=python3
# @lcpr version=30204
#
# [354] 俄罗斯套娃信封问题
#


# @lcpr-template-start
from bisect import bisect_left
from typing import List


# @lcpr-template-end
# @lc code=start
class Solution:
    """
    354. 俄罗斯套娃信封问题 - 排序 + 最长递增子序列 + 二分查找

    排序：
    - 宽度 w 升序；
    - 宽度相同时，高度 h 降序。

    这样排序后，只要选出的高度严格递增，宽度就必然严格递增，
    且同宽的信封最多只会选一个。问题转化为在高度序列上求最长严格递增子序列。

    用 tails 数组维护「每种长度下最小的结尾高度」，
    对每个高度二分查找第一个 >= h 的位置，复杂度 O(n log n)。

    时间复杂度：O(n log n)
    空间复杂度：O(n)
    """

    def maxEnvelopes(self, envelopes: List[List[int]]) -> int:
        # 宽度升序、同宽高度降序，防止同宽的两个信封同时进入递增子序列
        envelopes.sort(key=lambda e: (e[0], -e[1]))

        # tails[k] 表示长度为 k+1 的严格递增子序列的最小结尾高度
        tails = []

        # 按排序后的顺序逐个读取高度
        for _, h in envelopes:
            # 找第一个 >= h 的位置；严格递增时相等也替换，不能追加
            pos = bisect_left(tails, h)
            # 比所有结尾都大，可以接出更长的子序列
            if pos == len(tails):
                # 追加新高度，最长长度加一
                tails.append(h)
            else:
                # 换成更小的结尾，给后面留出更大的接续空间
                tails[pos] = h

        # tails 的长度就是最长严格递增子序列的长度
        return len(tails)


# @lc code=end


#
# @lcpr case=start
# [[5,4],[6,4],[6,7],[2,3]]\n
# @lcpr case=end

# @lcpr case=start
# [[1,1],[1,1],[1,1]]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([[5, 4], [6, 4], [6, 7], [2, 3]], 3),
        ([[1, 1], [1, 1], [1, 1]], 1),
        ([[1, 2], [2, 3], [3, 4], [4, 5]], 4),
        ([[4, 5], [4, 6], [4, 7]], 1),
        ([[2, 100], [3, 200], [4, 300], [5, 400]], 4),
        ([[1, 1]], 1),
        ([[5, 4], [6, 5], [6, 7], [2, 3]], 3),
    ]

    for envelopes, expected in tests:
        # 传入副本，避免排序修改测试用例本身
        result = sol.maxEnvelopes([e[:] for e in envelopes])
        ok = result == expected
        print(
            f"maxEnvelopes({envelopes}) = {result}, "
            f"expected = {expected}, {'PASS' if ok else 'FAIL'}"
        )
        assert ok
