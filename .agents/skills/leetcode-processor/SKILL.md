---
name: leetcode-processor
description: Use when processing LeetCode problem files to add comments, test cases, and create documentation
---
# LeetCode Processor

## Overview

A workflow for processing LeetCode Python solution files to add comprehensive comments, runnable test cases, and generate structured markdown documentation following consistent patterns.

## When to Use

- After solving a LeetCode problem and wanting to document it properly
- When preparing algorithm solutions for code training/review
- Before adding a new problem to a documentation repository
- When standardizing existing LeetCode solutions with consistent formatting

## Core Workflow

```dot
digraph workflow {
    "Read Python file" [shape=box];
    "Analyze problem structure" [shape=box];
    "Add detailed comments" [shape=box];
    "Add runnable test cases" [shape=box];
    "Create markdown document" [shape=box];
    "Follow template structure" [shape=ellipse];

    "Read Python file" -> "Analyze problem structure";
    "Analyze problem structure" -> "Add detailed comments";
    "Add detailed comments" -> "Add runnable test cases";
    "Add runnable test cases" -> "Create markdown document";
    "Follow template structure" -> "Create markdown document" [style=dashed];
}
```

## Bundled scripts

本 skill 自带一个脚本（不要往仓库根 `scripts/` 里放 skill 专用工具）：

| 脚本 | 用途 |
|---|---|
| `scripts/fetch-solutions.js` | 按赞数抓某题的前 N 篇高赞题解；`pnpm solutions:fetch` 是它的别名 |
| `scripts/check_doc_structure.py` | 检查「代码前正文太薄、代码后才解释」与注释覆盖；见 2.5 |

```bash
pnpm solutions:fetch 1456                    # 题号 / slug / 完整 URL 都行
node .agents/skills/leetcode-processor/scripts/fetch-solutions.js two-sum --limit 3 --out /tmp/x.md
```

## Step-by-Step Process

### 0. 力扣题：先抓三篇高赞题解（写之前）

**力扣的每一道题都有人写过讲法。** 自己闭门造车，最容易写出「逻辑自洽但不连贯」的文档：判定标准、关键观察、代码细节各写各的，读者读到的是一堆并列的结论。所以动笔前先看同类题公认的讲法。

```bash
pnpm solutions:fetch 1456                 # 题号 / slug / 完整 URL 都行
pnpm solutions:fetch number-of-islands --limit 3 --out /tmp/islands.md
```

脚本按**赞数**取前三篇（一页最多 30 条，本地排序；赞数 < 20 的会标「只当线索」）。读完先写三行，再动笔：

1. **共识**：三篇都在用的那个手法/锚（例如都把它讲成「窗口的进与出」）→ 这就是主线。
2. **分歧**：同一解法的写法差异（开区间 vs 闭区间二分；标记放在递归前还是后）→ 选能跑过官方样例的讲透。**真正不同的正确解法**（Floyd vs Dijkstra、另一种 DP）→ 平级成节，各自给思路、代价与完整代码，不要硬选一个当主线；只有会出错的启发式才放「为什么不够」。
3. **它们都没讲的那个点**：往往就是你这篇的增量（也可能是这题的坑）。

**不照抄。** 读三篇是为了确认这类题的标准讲法和边界在哪一句里交代，代码要自己写、自己跑样例。票数低的（< 20）只当线索，不当范文。

> 结构长什么样、哪些话该在哪一节说，见 `exemplars/README.md`。三篇范文按题型分：
> 滑窗看 `1456-定长滑窗.md`、二分答案看 `3281-二分答案最大化最小值.md`、
> DFS/网格看 `0200-岛屿数量.md`。**先读同一类题的那一篇，再动笔。**

### 1. Read and Analyze

First, read the Python file to understand:

- Problem ID and title (from comments)
- Current implementation state
- Existing comments or docstrings
- Whether test cases already exist

### 2. Add Comprehensive Comments

**For the solution class/method, add:**

- Problem description summary
- Core algorithm/approach explanation
- Time and space complexity
- Key insights or tricks used

**For complex logic, add inline comments:**

- Why this approach was chosen
- What each variable represents
- Edge cases being handled
- Optimization techniques

**Example structure:**

```python
class Solution:
    """
    [Problem Name] - [Algorithm Type]

    Core idea:
    - Key insight 1
    - Key insight 2

    Why this works:
    [Explanation of correctness]

    Time Complexity: O(...)
    Space Complexity: O(...)
    """
```

### 2.5 讲解顺序与注释覆盖

两条硬要求，写完逐节自查。

**先讲思路，再放代码。** 每个 python 代码块之前，读者必须已经知道这段代码在做什么、为什么这么做。`为什么 / 关键 / 不变量 / 因为` 不能只写在代码块后面。

- 模板类小节也一样：先给一句「进—更新—出」或「窗口怎么扩、怎么缩」，再放模板。
- 反例：`## 快速排序` 只写「选一个基准值，把数组分成两部分」就贴代码，把分区细节放在代码后的 `### 分区这一步到底发生了什么`。读者从上往下读，先看到的是代码，不是思路。
- 自查：遮住代码块之后的文字，只看前面的段落，能说出这段代码的目的和关键选择吗？说不出就是位置错了。

**关键行必须有注释。** 交换、`pivot`/哨兵/累加器/状态赋值、下标边界、递归调用、提前 `return`、容器 API（`del` / `heappop` / `popleft`）、位运算，都要有注释；注释写「为什么 / 这一行在完成什么」，不是 `i += 1` 的复述。纯机械推进可以一组一条；单独的 `return True/False`、`def`、import 不写。

- 不能靠代码块后的小节替代注释：代码块要能脱离上下文单独读懂。
- 注释里不要出现 `def `、`class `、`**`（会被入口识别和加粗规则误判）。

机械复查：

```bash
# 算法模式页（整个目录）
python3 .agents/skills/leetcode-processor/scripts/check_doc_structure.py code-training/docs/patterns --comments
# 单篇题解（同样要跑；题解的完整代码块常被漏掉）
python3 .agents/skills/leetcode-processor/scripts/check_doc_structure.py code-training/docs/problems/leetcode/0200_岛屿数量.md --comments
```

第一条命令报「代码前正文太薄、代码后才出现解释」的小节；带 `--comments` 的那条额外列出没有注释覆盖的候选行。报告是给人看的，逐条确认，不要机械照改；判据是「交换、状态赋值、边界、递归、容器 API、位运算不再裸」，不是候选行清零。

### 3. Add Runnable Test Cases

**Standard test structure:**

```python
if __name__ == "__main__":
    sol = Solution()

    tests = [
        # (input1, input2, ..., expected_output),
        (param1, param2, expected),
        # Add more test cases including edge cases
    ]

    for args in tests:
        result = sol.method(*args[:-1])
        expected = args[-1]
        print(f"method({args[:-1]}) = {result}, expected = {expected}")
```

**Include test cases for:**

- Basic examples from problem statement
- Edge cases (empty input, single element, etc.)
- Boundary conditions
- Large input cases (if relevant)

### 4. Create Markdown Documentation
一般的leetcode题解文档位于项目根目录/docs/problems/leetcode/*.md，建议参考已有文档

> **`## 示例` 小节必须用 `输入：` / `输出：` 前缀**，这是**硬要求**，不是风格偏好。
> 页面上那个「▶ 跑样例」按钮靠它抽样例（`plugins/py-samples` 按这两个前缀
> 正则匹配）。写成散文、表格或
> `Input:`/`Output:` 英文前缀，样例**一条都抽不出来** ——
> 而页面**不会报错**，只会静默退化成「手动填参数」，功能悄悄消失。
> 多个样例就重复这两行；牛客题同理（`输入格式`/`输出格式` 讲的是题意，
> `## 示例` 里仍要写 `输入：`/`输出：`）。
>
> ```
> ## 示例
>
> ### 示例 1
>
> **输入：** nums = [2,7,11,15], target = 9
> **输出：** [0,1]
> **解释：** nums[0] + nums[1] == target
> ```

**Document structure (follow exactly):**

> 每个代码块之前先用 1~3 句交代「这段在做什么、关键选择/不变量是什么」；代码块之后只放复杂度、边界、易错点、推演。不要把「为什么 / 关键」写在代码后面——那等于让读者先读代码再补前提。

```markdown
---
title: [Problem Title]
platform: LeetCode
difficulty: [Easy/Medium/Hard]
id: [Problem Number]
url: https://leetcode.cn/problems/[problem-slug]/
tags:
  - [归一化后的 Tag1]
  - [归一化后的 Tag2]
patterns:
  - ../../patterns/[pattern-slug].md
topics: []
date_added: [YYYY-MM-DD]
date_reviewed: []
---

# [Problem Number]. [Problem Title]

## 题目描述

[Problem description in Chinese]

## 示例

[Example inputs and outputs]

---

## 解题思路

### 这题要走哪条路

[2~4 句：判定标准是什么 / 关键观察是哪一条 / 为什么是这个算法。
这里是路线交底，读者读完就知道后面依次看什么；不要写「本文将从三个方面展开」。]

### [手法一：名字按内容起]（配最小代码）

[观察 → 它为什么成立 → 对应代码里的哪一行。代码可以短，但要能独立看懂。
一种方法写完就紧跟它自己的代码；几种方法并列时也是逐段交替，
不要「思路全是文字、代码全堆到最后一章」。]

### [手法二：判定 / 转移 / 递归怎么写]（配代码）

[这一节的结尾顺手把「失败时往哪边走」说掉：二分返回 false 对应收哪一侧、
DP 的不可达格对应哪个下标、递归在哪一行停。不要留给「易错点」回收。]

### [推演：拿示例走一遍]

[只走一遍，编号与命名跟上面两节一致：手法里说「入—更新—出」，这里就写
「进 X → 答案 → 出 Y」，不要换第二套词。表格型推演（DP 表、二分轮次表）
放这里最合适。]

---

## 完整代码实现

```python
[可直接提交的版本，允许多个方法/版本；第一个 python 块是页面运行入口]
```

---

## 示例推演

[可选：只有需要一整张表（DP 表、二分轮次、逐帧状态）时才单开这一节。
行文式推演已经并进「解题思路」的最后一小节，不要在这里再走一遍。]

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
| ---- | ---------- | ---------- | ---- |
| [方法一] | O(...) | O(...) | ... |
| [方法二] | O(...) | O(...) | ... |
| [最优方法]（最优） | O(...) | O(...) | ... |

> 只有真实存在的不同解法才列多行；最优行用「（最优）」标一次，
> 其余行不要出现「最优」。

---

## 易错点总结

- 1~3 条，每条写成「**怎么写法 → 出什么现象**」，不是知识点复述：
  指得出代码位置（哪一行/哪个下标/哪个方向），也指得出失败的样子
  （答案偏大/偏小、越界、死循环、某组样例过不了）。
- 最好的形式是答疑：把读者会问的那一句原样写出来，再给答案。
  页面上的「答疑」和「易错点」是同一件事，只是问答体不用读者自己翻译。
- 算法原理、复杂度说明、「这样写也可以」「不需要特判」都不算易错点。
- 写不出可指认的条目就省略本节，不要凑数。

---

## 扩展思考

[可选。只在真有增量时写：换个约束会退化（或变成另一道题）、与相邻题型的差别在哪。
没有就整节删掉，不要留占位。]

---

## 相关题目

- [Problem Name](URL)

```

**连贯性自查（写完逐条过）**

1. 代码里每一行关键语句，都能在上文找到一句话对应？（找不到 = 有一句该说的没说，或那段代码是多余的）
2. 手法里的步骤编号、代码注释的编号、推演里的步骤，是同一套？（三处各起一套名字 = 读者要翻译三遍）
3. 全文只有一个比喻/具象锚（窗口的进与出、插旗子、一路往前推的数），中途没换？
4. 有没有整段可以原样搬到另一篇题解而不改一个字？有就删 —— 那是套话。
5. 遮住每个代码块之后的文字，只看前面的段落：能说出这段代码做什么、为什么这么做吗？说不出就是「思路」放错了位置。
6. 交换、pivot/哨兵/状态赋值、边界、递归、提前 return、容器 API、位运算，是否都有注释？有没有只剩 `i += 1` / `left = left.next` 这种裸行？

**不要用的连接词**：「首先/其次/最后」「综上所述」「需要注意的是」「接下来我们来看」。
段落靠**因果和代价**衔接（因为 S 会骤降，所以装到装不下这一步没有落脚点），
不靠序号词缝起来。

> 结构长什么样、每节该说什么话，见 `exemplars/README.md` 与那三篇拆解；
> 事实来源仍是 `code-training/AGENTS.md` 的原则 5、6，本技能负责流程、模板与范文。

## Frontmatter 规范

### tags：必须使用归一化词表

`tags` 会被复习系统的「薄弱标签」面板统计，**同义分裂会让同一个知识点被拆成多行，导致统计失效**。写入前先按下表归一化（**事实来源是 `scripts/tag-vocabulary.js` 的 `SYNONYMS`**，改一处要同步另一处；跑 `node scripts/normalize-tags.js --write` 可批量修历史题解）：

| 禁止使用 | 必须写成 | 说明 |
|---|---|---|
| `BFS` | `广度优先搜索` | |
| `DFS` | `深度优先搜索` | |
| `堆（优先队列）` / `优先队列` | `堆` | 全角/半角括号、写法不统一 |
| `哈希查找` / `HashMap` / `哈希计数` | `哈希表` | |
| `dp` / `DP` | `动态规划` | |
| `双指针法` | `双指针` | |
| `滑动窗` | `滑动窗口` | |
| `记忆化` | `记忆化搜索` | |
| `0-1 背包` / `0-1背包` | `0/1背包` | 连字符/空格不统一 |
| `树形 DP` / `区间 DP` | `树形DP` / `区间DP` | 中间的空格去掉 |
| `状压` / `状压DP` / `状态压缩DP` | `状态压缩 DP` | 补空格，「状压」是口语缩写 |
| `摩尔投票算法` | `Boyer-Moore 投票算法` | |
| `Brute-Force Search` | `暴力搜索` | |
| `Binary Lifting` | `倍增` | |
| `Floyd判圈` | `Floyd 判圈算法` | 补空格与「算法」 |
| `Manacher` | `Manacher 算法` | |
| `正则` | `正则表达式` | |
| `最长递增子序列` | `最长上升子序列` | |

**标签词表（完整、闭合，优先复用而非新造）**

```
数组 字符串 链表 双向链表 栈 队列 双端队列 堆 哈希表 集合 映射
树 二叉树 二叉搜索树 图 矩阵 数据结构 数据流
双指针 滑动窗口 前缀和 单调栈 单调队列 并查集 字典树 树状数组 线段树
动态规划 记忆化搜索 0/1背包 完全背包 分组背包 背包问题 区间DP 树形DP 状态压缩 DP 子集枚举
递推 最长上升子序列 最长公共子串
二分查找 快速选择 排序 归并排序 冒泡排序 快速排序 桶排序 锦标赛排序
回溯 分治 递归 迭代 暴力搜索 枚举 找规律
广度优先搜索 深度优先搜索 多源 BFS 拓扑排序 有向无环图 图论
Flood Fill 最短路 Floyd 算法 Bellman–Ford 算法
贪心 Boyer-Moore 投票算法 数学 组合数学 抽屉原理 卡特兰数 几何 计数
位运算 设计 模拟 原地算法 原地哈希 去重 回文 中心扩展 倍增
最近公共祖先 二分图最大匹配 匈牙利算法 组合 排列 组合数
字符串处理 字符串解析 字符串匹配 KMP 算法 扩展 KMP Manacher 算法
Boyer–Moore 算法 表达式求值 递归下降 进制 进制转换
Floyd 判圈算法 区间最值查询 最长路径 优化算法
```

> SQL 题（`JOIN` / `GROUP BY` / 子查询…）与机器学习题（`机器学习` / `梯度下降` /
> `聚类算法` / `numpy`…）各有自己的标签体系，见 `sql-processor` / `acm-processor`
> skill，不强行并进上面这张算法词表。

无法归入上表的新标签，允许新增，但**必须同时确认现有标签里没有同义项**。

### patterns：指向真实存在的文件

`patterns` 的每个值必须是 `../../patterns/<slug>.md`，且该文件**必须真实存在**。

> ⚠️ 历史坑：旧模板写的是 `topics: ../../topics/xxx.md`，但 `code-training/docs/topics/` 目录**不存在**，导致该字段长期为空。不要再使用 `topics` 填路径，语义上它应指「知识点主题」，目前留空 `[]`。

**tag → patterns 映射表**（`code-training/docs/patterns/` 下共 11 个文件）。
**这张表的事实来源是 `scripts/gen-patterns.js` 里的 `TAG_TO_PATTERNS`** ——
改了一处要同步另一处。

| patterns slug | 对应 tag |
|---|---|
| `two_pointers` | 双指针 |
| `sliding_window` | 滑动窗口 |
| `hash_map` | 哈希表 原地哈希 哈希计数 |
| `dynamic_programming` | 动态规划 0/1背包 完全背包 分组背包 背包问题 区间DP 树形DP 递推 状态压缩 DP |
| `backtracking` | 回溯 组合 |
| `bfs` | 广度优先搜索 BFS 多源 BFS 拓扑排序 |
| `dfs` | 深度优先搜索 DFS Flood Fill |
| `greedy` | 贪心 Boyer-Moore 投票算法 |
| `search` | 二分查找 快速选择 |
| `sorting` | 排序 归并 归并排序 桶排序 |
| `recursion` | 递归 分治 迭代 记忆化搜索 |

> 旧表里把 `链表` 映到 `sorting`、把 `矩阵`/`图` 映到 `bfs` —— 那几条会把人
> 带到不相干的题目，已去掉。**宁少一条边，不要一条错的边。**

**无对应 pattern 文件的 tag**（字典树、单调栈、单调队列、前缀和、位运算、数学、设计、模拟、并查集、回文等）**不要硬塞**，`patterns` 留空即可，或只填真正匹配的项。一题可以映射到多个 pattern。

**批量补全 `patterns` 的流程**（用于历史题解）

1. 按上表从 `tags` 推断候选 pattern
2. **打开题解正文确认**：主体解法才是 pattern，`tags` 里顺带提到的标签不算
3. 无法确定的**留空，不要猜**——空数组是合法状态，错误的映射会污染知识图谱
4. 写回后跑校验：`node -e` 遍历所有 md，确认每个 `patterns` 路径 `fs.existsSync` 为真

## Key Principles

### Preserve Original Code (CRITICAL)
**绝对禁止删除用户原有的代码和注释。**
- 用户亲手写的代码是宝贵的学习记录，必须完整保留
- 可以添加新注释、改进表达、补充说明，但不能删除原有内容
- 可以重构代码结构（如提取函数），但要保留原代码作为注释或备用实现
- 已有的测试用例要保留并补充，不能替换

**正确的做法：**
- 在原有代码基础上添加文档字符串和注释
- 在代码上方或旁边补充更详细的说明
- 为已有的实现添加复杂度分析注释
- 保留所有原有注释，即使表达不够完美

### Progressive Teaching
Always present solutions in order:
1. **Naive/Brute force** - establishes baseline understanding
2. **Optimized approach** - shows how to improve using problem constraints
3. **Optimal solution** - achieves best complexity with detailed explanation

### No Thinking Traces
- Never include phrases like "让我重新推演", "等等", "实际上这个判断有误"
- Present only correct, verified content
- If explanation needs correction, rewrite completely without showing errors

### Beginner-Friendly
- Explain WHY before HOW
- Use analogies and clear explanations
- Show complete step-by-step examples without skipping
- Include boundary conditions and edge cases

### Clean Code
- Use tricks like `±inf` for boundary handling
- Avoid verbose if-else chains for edge cases
- Include type hints where helpful
- Keep code runnable and complete

## LeetCode Submission Requirements

### Class Definition Placement (CRITICAL)
**除 Solution 以外的类（如 TreeNode、ListNode 等）绝对不能放在 `@lc code=start` 和 `@lc code=end` 之间。**

LeetCode 平台会自动提供这些数据结构类的定义，如果在提交代码区域重复定义会导致提交错误。

**正确的文件结构：**
```python
#
# @lc app=leetcode.cn id=xxx lang=python3
# ...

# @lcpr-template-start
from typing import List, Optional


# Definition for a binary tree node.
# TreeNode 定义在这里（模板区域，不会提交到 LeetCode）
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


# @lcpr-template-end
# @lc code=start
# Solution 类必须在这里（提交区域）
class Solution:
    def method(self, root: Optional[TreeNode]) -> ...:
        ...


# @lc code=end

#
# @lcpr case=start
# ...
# @lcpr case=end


# main 代码段必须位于文件最后面
if __name__ == "__main__":
    sol = Solution()
    # 测试代码
```

**常见错误：**
- ❌ 将 `TreeNode`、`ListNode` 等类定义在 `@lc code=start` 和 `@lc code=end` 之间
- ❌ 将 `import` 语句放在 `@lc code=start` 之后（应该放在模板区域）

### Test Code Placement
**`if __name__ == "__main__":` 测试代码段必须位于文件最后面。**

- 测试代码放在所有 LeetCode 注释标记之后
- 确保测试代码不会影响 LeetCode 的提交和执行
- 测试代码可以包含辅助函数（如 build_tree、链表转换等）

## Common Patterns by Problem Type

### Array/Two Pointers
- Explain pointer movement logic
- Show why O(n) is possible vs O(n²)

### Dynamic Programming
- Define dp[i] state clearly
- Show state transition with examples
- Include space optimization techniques

### Backtracking
- Provide backtracking template
- Explain pruning conditions
- Show decision tree visualization

### Graph/BFS/DFS
- Explain traversal order
- Show visited marking strategy
- Include path reconstruction if applicable

### Binary Search
- Explain why monotonicity matters
- Show boundary handling
- Include common variants

### Linked List
- Use dummy node pattern
- Explain pointer manipulation
- Show before/after state

## File Naming Conventions

- Python file: `[id].[problem-name].py` (e.g., `72.edit-distance.py`)
- Markdown file: `[id]_[snake_case_name].md` (e.g., `0072_edit_distance.md`)

## Red Flags - Check Before Finishing

- [ ] **力扣题：动笔前跑过 `pnpm solutions:fetch <题号>`，读了三篇高赞** —— 没读就写，等于放弃这类题公认的讲法
- [ ] **开头有路线声明**（这题分几步、先解决什么），不是直接进第一段推导
- [ ] **手法 / 代码注释 / 推演用的是同一套编号和同一个具象锚**
- [ ] **边界与失败方式就地讲**：二分 false 对应收哪侧、递归在哪一行停、标记在递归前还是后
- [ ] **没有可以整段搬到别篇题解的段落**（套话）
- [ ] **`## 示例` 每组样例都有 `输入：` / `输出：` 前缀** - 页面「跑样例」靠它抽样例；写不成这两个前缀，功能会**静默消失**（不报错）
- [ ] **新题跑过 `pnpm quiz:gen && pnpm quiz:merge`** - 自测题库只认 `bank.json` 里有的 `docId`
- [ ] **Original code is preserved** - user's handwritten code/comments are not deleted
- [ ] **TreeNode/ListNode 不在提交区域** - 辅助类定义在 `@lcpr-template-start` 和 `@lcpr-template-end` 之间，不在 `@lc code=start` 和 `@lc code=end` 之间
- [ ] **main 测试代码在文件最后** - `if __name__ == "__main__":` 位于文件末尾，在所有 LeetCode 注释之后
- [ ] Comments explain WHY, not just WHAT
- [ ] Test cases include edge cases (original tests preserved + new ones added)
- [ ] Every real method's code follows its explanation — no "all prose, code at the end" layout
- [ ] Only real ladders — a 暴力→优化→最优 ladder appears only when those methods genuinely exist
- [ ] If editing an existing doc, the first python block under `## 完整代码实现` is unchanged
- [ ] `pnpm check:runbar <题号>` passes when the samples are usable
- [ ] Markdown follows the current template (methods interleaved with code, not the old 第一步/第二步/最优 structure)
- [ ] Complexity analysis uses a real comparison table; the best row is marked 「（最优）」 exactly once
- [ ] No "thinking traces" in final content
- [ ] Code is runnable with `python filename.py`

### Frontmatter 完整性

- [ ] `tags` 已按上方**归一化词表**处理（无 `BFS`/`DFS`/`堆（优先队列）`等同义分裂）
- [ ] `patterns` 每一项都是 `../../patterns/<真实存在>.md`
- [ ] `patterns` 与正文主体解法一致（不是 tags 里顺带提到的）
- [ ] 无法确定的 pattern **留空**，没有猜测
- [ ] `topics: []`（该字段目前无语义，不要填路径）

### 新增题解的收尾命令（**新题必跑，改既有题不必**）

写完一篇**新**题解，页面上有两个功能是从文档里**派生**出来的，
它们不会自己出现 —— 必须各跑一条命令，否则那一节就是空的：

```bash
pnpm quiz:gen && pnpm quiz:merge   # 自测题：从「## 复杂度分析」的表格抽单选题
node scripts/check-docs.ts  # 体检：运行条样例数 / 自测题 / frontmatter
```

两条都**不报错**地静默生效，所以「以为做完了」是这里最容易犯的错：

- **自测题**：`quiz:gen` 从 `## 复杂度分析` 的表格机械抽题，产出候选到
  `bank.generated.json`；`quiz:merge` 合进 `bank.json`（人工题保留）。
  `plugins/self-test` 只认 `bank.json` 里有的 `docId`，所以新题不进 bank 就没自测小节。
- **运行条**：`plugins/py-samples` 自动扫 `problems/**/*.md`，没有额外命令 ——
  但它抽不出样例时同样**不报错**，所以要以 `check-docs.ts` 的报告为准。

> `patterns` / `data-structures` 那两页的图解不归这道流程管：图在
> `static/diagrams/src/`，正文按 `/diagrams/<slug>.png` 引用 —— 那是文档
> 加静图，`check-docs.ts` 管不到。

### 题库同步

写完或改动题解后，若该题在 `static/quiz/bank.json` 里已有题目：

- [ ] 复杂度变了 → 同步改 `static/quiz/bank.generated.json`（或直接改 bank.json 的人工题）并跑 `pnpm quiz:merge`
- [ ] 易错点变了 → 同步更新对应的 judge/single 题
- [ ] 跑了 `pnpm quiz:validate` 且 0 error

详见 `.agents/skills/quiz-bank-processor/SKILL.md`。

### 增量维护既有题解

**要「重写」一篇时，先删再写**：`rm` 掉原文件，事实只从题面原文、官方样例和跑通的代码重建；写完用 `git show HEAD:<path>` 只查漏（题面约束有没有漏），不抄句子。理由见 `code-training/AGENTS.md` 的「重写 = 先删掉，再从头写」。

批量补 `patterns` 时：

- [ ] 跑 `node scripts/gen-patterns.js --write`（按 tag 机械推导，幂等）
- [ ] 它推不出来的（tag 里没有对应模式）**留空即可**，不要硬塞
- [ ] 若要更准，按下面的映射表**打开正文确认主体解法**后再手工微调 ——
      机械推导只看 `tags`，题解「顺带提到」的标签也会连上一条边
