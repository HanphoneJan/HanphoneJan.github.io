---
title: 208. 实现 Trie (前缀树)
platform: LeetCode
difficulty: Medium
id: 208
url: https://leetcode.cn/problems/implement-trie-prefix-tree/
tags:
  - 设计
  - 字典树
  - 哈希表
  - 字符串
topics: []
patterns:
  - ../../patterns/hash_map.md
date_added: 2026-04-09
date_reviewed: []
---

# 208. 实现 Trie (前缀树)

## 题目描述

**Trie**（发音类似 "try"），又称**前缀树**或**字典树**，是一种有序树，用于保存关联数组，其中的键通常是字符串。

实现 Trie 类：
- `Trie()` 初始化前缀树对象
- `void insert(String word)` 向前缀树中插入字符串 `word`
- `boolean search(String word)` 如果字符串 `word` 在前缀树中，返回 `true`；否则，返回 `false`
- `boolean startsWith(String prefix)` 如果之前已经插入的字符串 `word` 的前缀之一为 `prefix`，返回 `true`；否则，返回 `false`

## 示例

```
输入
["Trie", "insert", "search", "search", "startsWith", "insert", "search"]
[[], ["apple"], ["apple"], ["app"], ["app"], ["app"], ["app"]]

输出
[null, null, true, false, true, null, true]

解释
Trie trie = new Trie();
trie.insert("apple");
trie.search("apple");   // 返回 True
trie.search("app");     // 返回 False
trie.startsWith("app"); // 返回 True
trie.insert("app");
trie.search("app");     // 返回 True
```

---

## 解题思路

### 第一步：理解问题本质

Trie 是一种**树形数据结构**，用于高效地存储和检索字符串集合。核心特点是：
- **共享前缀**：具有相同前缀的字符串共享路径
- **快速查找**：查找时间只与字符串长度有关，与集合大小无关

### 方法一：哈希集合（单词 + 前缀）

**思路**：用两个集合分别存「完整单词」和「所有前缀」，搜索退化成集合判存。

```python
# 用两个集合分别存「完整单词」和「所有前缀」，查询退化成集合判存
class Trie:
    def __init__(self):
        self.words = set()
        # 代价在这里：每个单词的每个前缀都要单独存一份
        self.prefixes = set()

    def insert(self, word: str) -> None:
        self.words.add(word)
        # 依次切出 word[:1]、word[:2] … word 本身，全部塞进前缀集合
        for i in range(len(word)):
            self.prefixes.add(word[:i+1])

    def search(self, word: str) -> bool:
        # 完整单词才在 words 里，只匹配到前缀不算
        return word in self.words

    def startsWith(self, prefix: str) -> bool:
        # insert 时已经把每个前缀存了一份，这里直接查
        return prefix in self.prefixes
```

**代价**：
- 每个单词的每个前缀都要单独存一份，空间是 O(所有单词长度之和 × 平均长度)
- 只能回答「这个前缀存不存在」，拿不到它下面挂了哪些单词（自动补全要靠遍历）

### 方法二：字典式 Trie 节点

每个节点用字典存储子节点，适用于字符集较大的情况。节点只为真正出现过的字符建分支，`insert` / `search` / `startsWith` 与下面数组式的三个方法逐行对应，只把按下标取孩子换成按字符取：

```python
# 链表式 Trie：子节点放在字典里，用到哪个字符才建哪个分支
class TrieNode:
    def __init__(self):
        self.children = {}  # 字典存储子节点
        # 只有恰好在这里结束的单词才算存在，路径中间的节点不算
        self.is_end = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        cur = self.root
        for c in word:
            # 没有这条边才新建，已有分支直接复用
            if c not in cur.children:
                cur.children[c] = TrieNode()
            cur = cur.children[c]
        cur.is_end = True

    def search(self, word: str) -> bool:
        cur = self.root
        for c in word:
            if c not in cur.children:
                return False
            cur = cur.children[c]
        # 走通路径还不够，要确认单词正好在这里结束
        return cur.is_end

    def startsWith(self, prefix: str) -> bool:
        cur = self.root
        for c in prefix:
            if c not in cur.children:
                return False
            cur = cur.children[c]
        # 前缀只要求这段路径存在，不关心是不是词尾
        return True
```

### 方法三：数组式 Trie 节点（推荐）

假设只包含小写字母，用固定大小数组存储子节点，访问更快。完整实现见「完整代码实现」的数组式 `Trie`。

---

## 完整代码实现

```python
class TrieNode:
    """Trie 节点类"""
    __slots__ = ['son', 'end']

    def __init__(self):
        self.son = [None] * 26  # 子节点数组
        self.end = False        # 标记单词结束

class Trie:
    """
    实现 Trie (前缀树)

    核心思想：
    利用字符串的公共前缀来减少查询时间。

    时间复杂度：
    - insert: O(m) - m 为单词长度
    - search: O(m)
    - startsWith: O(m)
    """

    def __init__(self):
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        cur = self.root
        for c in word:
            idx = ord(c) - ord('a')
            if cur.son[idx] is None:
                cur.son[idx] = TrieNode()
            cur = cur.son[idx]
        cur.end = True

    def _find(self, word: str):
        # 把「顺着字符走」抽出来，search 和 startsWith 只差最后看什么
        cur = self.root
        for c in word:
            idx = ord(c) - ord('a')
            if cur.son[idx] is None:
                return None
            cur = cur.son[idx]
        return cur

    def search(self, word: str) -> bool:
        node = self._find(word)
        # 路径通还不够，要确认单词正好在这里结束，否则 "app" 会匹配上 "apple"
        return node is not None and node.end

    def startsWith(self, prefix: str) -> bool:
        # 前缀只要求这段路径存在，不关心它是不是词尾
        return self._find(prefix) is not None
```

---

## 示例推演

题面样例只有 `"apple"` 和 `"app"`，前缀完全重合，画出来只有一条链，看不出 Trie 的分叉。下面按题面操作顺序推演；额外插入一个 `"apt"` 用来看分叉（不改变题面样例的结论）。

插入 `"app"`、`"apple"`、`"apt"` 后的结构（节点名写前缀方便看，代码里节点本身不存字符串）：

```
root
└─ a
   └─ ap
      ├─ app  (is_word)         ← "app" 的终点
      │  └─ appl
      │     └─ apple (is_word)  ← "apple" 的终点
      └─ apt  (is_word)         ← "apt"（额外插入，用来看分叉）
```

下面四帧里的节点位置保持不变（`apt` 到最后一帧才补上）：边上的字母是走的字符，`is_word` 标在单词终点；绿色是本帧新建或新置的 `is_word`，蓝色是查询走过的路径，橙框是路径通了但 `is_word=False`：

![Trie 四帧：insert 建出链，search("app") 停在 is_word=False 的节点，最后从 ap 分叉出 apt](/diagrams/208-trie.png)

`is_word` 只在「单词正好在这里结束」时为真，所以同一个节点可以既是 `app` 的词尾，又在 `apple` 的中途——两者从不冲突。树页用 `is_word` 记这个标记；本篇完整代码里字段名是 `end`（字典式写法里叫 `is_end`），三者是同一个东西。

| 操作 | 走到哪 | 判定 |
|------|--------|------|
| `insert("apple")` | 新建 `a → p → p → l → e`，在 `e` 标 `is_word` | — |
| `search("apple")` | 一路走到 `e` | `is_word=True` → True |
| `search("app")` | 停在第二个 `p` | 路径通，但 `is_word=False` → False |
| `startsWith("app")` | 同上 | 只查路径通不通 → True |
| `insert("app")` | 在原有路径的第二个 `p` 补标 `is_word`，不新建节点 | 之后 `search("app")` → True |
| `insert("apt")`（额外） | 共享 `a → p`，从 `ap` 分叉出 `t` 并标 `is_word` | `app` 与 `apt` 在第三个字符分道 |

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| 每层用长度为 26 的数组存孩子（最优） | insert / search / startsWith 均 O(m) | O(总字符数) | 下标直接定位，`m` 为单词长度；每个节点固定 26 个指针，常数较大 |
| 每层用字典存孩子 | 均 O(m) | O(总字符数) | 只存真正出现的边，省空间，但哈希开销更大 |

**空间复杂度分析**：
- 节点数不超过「所有插入单词的字符总数 + 1」，所以最坏也是 O(总字符数)
- 共享前缀只会减少节点数，不会超过这个上界；数组式多花的只是每个节点那 26 个指针的常数

---

## 扩展思考

### 1. 支持删除操作

需要引用计数或父指针，删除时清理无用节点。

### 2. 统计前缀出现次数

每个节点增加 `count` 字段，insert 时递增。

### 3. 自动补全功能

找到前缀节点后，DFS（Depth-First Search，深度优先搜索）遍历所有子节点收集单词。

### 4. 相关题目

- [208. 实现 Trie](https://leetcode.cn/problems/implement-trie-prefix-tree/)
- [211. 添加与搜索单词](https://leetcode.cn/problems/design-add-and-search-words-data-structure/) - 支持通配符
- [212. 单词搜索 II](https://leetcode.cn/problems/word-search-ii/) - Trie + DFS
- [421. 数组中两个数的最大异或值](https://leetcode.cn/problems/maximum-xor-of-two-numbers-in-an-array/) - 二进制 Trie
- [648. 单词替换](https://leetcode.cn/problems/replace-words/)

---

## 相关题目

- [211. 添加与搜索单词 - 数据结构设计](https://leetcode.cn/problems/design-add-and-search-words-data-structure/)
- [212. 单词搜索 II](https://leetcode.cn/problems/word-search-ii/)
- [421. 数组中两个数的最大异或值](https://leetcode.cn/problems/maximum-xor-of-two-numbers-in-an-array/)
- [648. 单词替换](https://leetcode.cn/problems/replace-words/)
- [677. 键值映射](https://leetcode.cn/problems/map-sum-pairs/)
