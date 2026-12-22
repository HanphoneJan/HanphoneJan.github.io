#
# @lc app=leetcode.cn id=968 lang=python3
# @lcpr version=30204
#
# [968] 监控二叉树
#

# @lcpr-template-start
from typing import Optional


# Definition for a binary tree node.
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


# @lcpr-template-end
# @lc code=start
class Solution:
    """
    968. 监控二叉树 - 树形动态规划（后序遍历）

    对每个节点，返回覆盖整棵子树所需的最少摄像头数，分三种状态：
      0. with_cam：当前节点装摄像头
      1. by_parent：当前节点不装摄像头，靠父亲节点的摄像头覆盖
      2. by_child：当前节点不装摄像头，靠自己的某个孩子覆盖

    自底向上处理：先拿到左右子树的三种状态，再推出当前节点的三种状态。
    空节点不能装摄像头（状态 0 记无穷大），也不需要被覆盖（状态 1、2 为 0）。

    时间复杂度：O(n)，每个节点访问一次
    空间复杂度：O(h)，递归栈深度为树高
    """

    def minCameraCover(self, root: Optional[TreeNode]) -> int:
        INF = 10 ** 9  # 表示不可能达到的状态

        def dfs(node: Optional[TreeNode]):
            # 空节点：不能放摄像头；没有节点需要被覆盖
            if node is None:
                return INF, 0, 0  # 空节点交出的三栏账

            # 后序遍历：先拿左右子树各自的三栏账
            l0, l1, l2 = dfs(node.left)   # 左子树的三栏账
            r0, r1, r2 = dfs(node.right)  # 右子树的三栏账

            # 状态 0：当前节点装摄像头，孩子已被它覆盖，可以取三种状态中代价最小的
            with_cam = 1 + min(l0, l1, l2) + min(r0, r1, r2)

            # 状态 1：当前节点靠父亲覆盖，孩子不能靠当前节点，
            # 只能自己装摄像头，或靠它们自己的孩子
            by_parent = min(l0, l2) + min(r0, r2)

            # 状态 2：当前节点靠孩子覆盖，至少一个孩子装摄像头；
            # 另一个孩子可以装摄像头，也可以靠它自己的孩子
            by_child = min(l0 + r0, l0 + r2, l2 + r0)

            return with_cam, by_parent, by_child  # 向父亲交三栏账

        # 后序遍历整棵树
        with_cam, _, by_child = dfs(root)
        # 根节点没有父亲，不能处在「靠父亲」状态
        return min(with_cam, by_child)


# @lc code=end


#
# @lcpr case=start
# [0,0,null,0,0]
# @lcpr case=end

# @lcpr case=start
# [0,0,null,0,null,0,null,null,0]
# @lcpr case=end

#


def build_tree(values):
    """按层序数组构造二叉树，None 表示空节点。"""
    if not values or values[0] is None:
        return None

    root = TreeNode(values[0])
    queue = [root]
    i = 1
    while i < len(values):
        node = queue.pop(0)

        if i < len(values):
            if values[i] is not None:
                node.left = TreeNode(values[i])
                queue.append(node.left)
            i += 1

        if i < len(values):
            if values[i] is not None:
                node.right = TreeNode(values[i])
                queue.append(node.right)
            i += 1

    return root


if __name__ == "__main__":
    sol = Solution()

    tests = [
        ([0, 0, None, 0, 0], 1),
        ([0, 0, None, 0, None, 0, None, None, 0], 2),
        ([0], 1),
        ([0, 0], 1),
        ([0, 0, 0], 1),
        ([0, 0, None, 0], 1),
        ([0, 0, None, 0, None, 0], 2),
        ([0, 0, 0, 0, 0, 0, 0], 2),
    ]

    for values, expected in tests:
        tree = build_tree(values)
        result = sol.minCameraCover(tree)
        print(
            f"tree={values}, result={result}, expected={expected}, "
            f"{'PASS' if result == expected else 'FAIL'}"
        )
