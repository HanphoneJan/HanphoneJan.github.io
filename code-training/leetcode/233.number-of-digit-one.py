#
# @lc app=leetcode.cn id=233 lang=python3
# @lcpr version=30204
#
# [233] 数字 1 的个数
#

# @lcpr-template-start

# @lcpr-template-end
# @lc code=start
class Solution:
    """
    233. 数字 1 的个数 - 按位统计

    核心思路：
    0 到 n 中，每个十进制位上的数字都在循环出现 1。
    固定一个数位（个位、十位、百位……），设它的权值是 factor（1、10、100……），
    把 n 拆成三段：
        high = n // (factor * 10)   当前位左边的高位
        cur  = n // factor % 10     当前位上的数字
        low  = n % factor           当前位右边的低位

    每个长度为 factor * 10 的完整循环里，当前位为 1 的次数是 factor，
    所以答案分为：
      - 完整循环贡献 high * factor
      - 余下部分由 cur 决定：
          cur == 0 -> 0
          cur == 1 -> low + 1
          cur >= 2 -> factor

    时间复杂度：O(log n)（枚举 n 的每一位）
    空间复杂度：O(1)
    """

    def countDigitOne(self, n: int) -> int:
        ans = 0        # 累计所有数位上 1 的总个数
        factor = 1     # 当前数位的权值：1、10、100……

        # 依次统计个位、十位、百位……直到超过 n
        while factor <= n:
            # 把 n 拆成高位、当前位、低位三段
            high = n // (factor * 10)   # 当前位左边的高位
            cur = n // factor % 10      # 当前位上的数字
            low = n % factor            # 当前位右边的低位

            # 完整循环中，这一位为 1 的次数
            ans += high * factor

            # 余下不足一个循环的部分，看当前位数字决定补多少
            if cur == 1:
                ans += low + 1
            elif cur > 1:  # 当前位大于 1，整段 factor 个都算
                ans += factor

            factor *= 10

        return ans


# @lc code=end


#
# @lcpr case=start
# 13
# @lcpr case=end

# @lcpr case=start
# 0
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        (13, 6),
        (0, 0),
        (1, 1),
        (10, 2),
        (99, 20),
        (100, 21),
        (1000000000, 900000001),
    ]

    for n, expected in tests:
        result = sol.countDigitOne(n)
        print(
            f"n={n}, result={result}, expected={expected}, "
            f"{'PASS' if result == expected else 'FAIL'}"
        )
