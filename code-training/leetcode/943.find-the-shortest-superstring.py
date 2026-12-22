#
# @lc app=leetcode.cn id=943 lang=python3
# @lcpr version=30204
#
# [943] 最短超级串
#


# @lcpr-template-start
from typing import List
# @lcpr-template-end
# @lc code=start
class Solution:
    def shortestSuperstring(self, words: List[str]) -> str:
        """
        状态压缩 DP：把「哪些单词已经用掉」压成二进制 mask。

        overlap[i][j] 表示 words[i] 的后缀与 words[j] 的前缀的最大重合长度。
        dp[mask][i] 表示已用单词集合为 mask、最后一个单词是 i 时的最大重合总长。
        答案长度是总长减去最大重合总长，parent[mask][i] 记录转移来源。
        """
        n = len(words)                          # 单词个数
        full = (1 << n) - 1                     # 全集：n 位全为 1
        total_len = sum(len(w) for w in words)  # 所有单词的总长度

        # 预处理两两之间的最大重叠长度
        overlap = [[0] * n for _ in range(n)]
        for i in range(n):                      # 枚举前一个单词 i
            a = words[i]                        # 前一个单词
            for j in range(n):                  # 枚举后一个单词 j
                if i == j:                      # 同一个单词不与自己重叠
                    continue
                b = words[j]                    # 后一个单词
                # 从最大可能的长度开始试，找到第一个匹配的就是最大重叠
                for k in range(min(len(a), len(b)), 0, -1):
                    if a[-k:] == b[:k]:         # 后缀与前缀相等
                        overlap[i][j] = k       # 记下最大重叠长度
                        break

        # dp[mask][i] = -1 表示该状态还不可达
        dp = [[-1] * n for _ in range(1 << n)]
        parent = [[-1] * n for _ in range(1 << n)]  # 记录每个状态的前驱末尾单词

        # 任意单词都可以作为第一个单词，初始重叠为 0
        for i in range(n):                      # 枚举第一个单词
            dp[1 << i][i] = 0                   # 只选一个单词时没有重叠

        # mask 递增枚举，转移到的 next_mask 一定更大，天然满足拓扑顺序
        for mask in range(1 << n):
            for i in range(n):                  # 枚举当前最后一个单词
                if dp[mask][i] < 0:             # 该状态不可达
                    continue
                # 尝试把还没用过的 words[j] 接在 words[i] 后面
                for j in range(n):
                    if mask & (1 << j):         # j 已经用过
                        continue
                    next_mask = mask | (1 << j)  # 把 j 加入集合
                    cand = dp[mask][i] + overlap[i][j]  # 新的重合总长
                    # 相等时也更新，让多种最优顺序下得到确定的一种
                    if cand >= dp[next_mask][j]:
                        dp[next_mask][j] = cand  # 更新最大重合总长
                        parent[next_mask][j] = i  # 记录从哪个末尾单词转移来

        # 所有单词都用完时，重合总长最大的结束单词
        end = 0                                 # 先假设结束单词是 0
        for i in range(1, n):                   # 枚举其余可能的结束单词
            if dp[full][i] >= dp[full][end]:    # 找到更大值（相等时取后面的）
                end = i

        # 沿着 parent 反向找回单词顺序
        order = []
        mask, cur = full, end                   # 从最终状态开始回溯
        while cur != -1:                        # 一直回溯到第一个单词
            order.append(cur)                   # 收集当前单词
            prev = parent[mask][cur]            # 转移前的末尾单词
            # 去掉当前最后一个单词，回到转移前的 mask
            mask ^= 1 << cur
            cur = prev                          # 继续往前回溯
        order.reverse()

        # 按顺序拼接，只保留每个单词去掉重叠后的后缀
        ans = [words[order[0]]]
        for a, b in zip(order, order[1:]):      # 依次追加后一个单词
            ans.append(words[b][overlap[a][b]:])  # 只追加去掉重叠后的部分
        return "".join(ans)                     # 拼成完整字符串


# @lc code=end



#
# @lcpr case=start
# ["alex","loves","leetcode"]\n
# @lcpr case=end

# @lcpr case=start
# ["catg","ctaagt","gcta","ttca","atgcatc"]\n
# @lcpr case=end

#


if __name__ == "__main__":
    sol = Solution()

    tests = [
        (["alex", "loves", "leetcode"], "alexlovesleetcode"),
        (["catg", "ctaagt", "gcta", "ttca", "atgcatc"], "gctaagttcatgcatc"),
        (["abc"], "abc"),
        (["ab", "bc", "cd"], "abcd"),
    ]

    for words, expected in tests:
        result = sol.shortestSuperstring(words)
        status = "[OK] PASS" if result == expected else "[FAIL] FAIL"
        print(f"words={words}, result={result!r}, expected={expected!r}, {status}")
