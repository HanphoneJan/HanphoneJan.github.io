#
# @lc app=leetcode.cn id=718 lang=python3
# @lcpr version=30204
#
# [718] 最长重复子数组
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def findLength(self, nums1: List[int], nums2: List[int]) -> int:
        """
        718. 最长重复子数组 - 二维动态规划

        dp[i][j] 表示以 nums1[i - 1] 和 nums2[j - 1] 结尾的最长公共子数组长度。
        两个末尾元素相等时接在左上角后面，dp[i][j] = dp[i - 1][j - 1] + 1；
        不相等时长度为 0（子数组必须连续，不能跳过当前元素）。

        时间复杂度：O(n * m)
        空间复杂度：O(n * m)
        """
        n, m = len(nums1), len(nums2)
        # 多开一行一列作为哨兵，dp[0][*] 和 dp[*][0] 默认为 0
        dp = [[0] * (m + 1) for _ in range(n + 1)]
        ans = 0

        for i in range(n):
            for j in range(m):
                if nums1[i] == nums2[j]:
                    # 当前元素相同，接在各自前一位的公共子数组后面
                    dp[i + 1][j + 1] = dp[i][j] + 1
                    ans = max(ans, dp[i + 1][j + 1])
                # 不相同则保持 0，表示以这两个位置结尾没有公共子数组

        return ans
# @lc code=end


#
# @lcpr case=start
# [1,2,3,2,1]\n[3,2,1,4,7]\n
# @lcpr case=end

# @lcpr case=start
# [0,0,0,0,0]\n[0,0,0,0,0]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([1, 2, 3, 2, 1], [3, 2, 1, 4, 7], 3),
        ([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 5),
        ([1, 2, 3], [4, 5, 6], 0),
        ([5], [5], 1),
    ]

    all_passed = True
    for nums1, nums2, expected in tests:
        result = sol.findLength(nums1, nums2)
        ok = result == expected
        all_passed = all_passed and ok
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} nums1={nums1}, nums2={nums2}, result={result}, expected={expected}")

    print("All tests PASS" if all_passed else "Some tests FAIL")
