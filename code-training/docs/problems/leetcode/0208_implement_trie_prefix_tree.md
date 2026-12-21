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

## 思路概要

把每个字符当作树的一层，用节点存子节点，并记录「是否有单词在这个节点结束」。插入沿字符逐层建节点；查询和前缀查询走同样的路径，区别只是最后检查的是完整单词结束标记还是路径存在。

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

插入 `"apple"` 和 `"app"` 后的 Trie 结构：

```
        root
         |
         a
         |
         p
         |
         p (end=True)  <-- "app" 结束
         |
         l
         |
         e (end=True)  <-- "apple" 结束
```

下面按示例里的操作顺序看五个关键帧，绿色是本帧新建的节点或刚置上的 `end`，蓝色是 `search` 走过的路径：

![Trie 五帧：insert 建出 a-p-p-l-e，search("app") 停在 end=False 的第二个 p](/diagrams/208-trie.png)

`end` 只在「单词正好在这里结束」时为真，所以同一个节点可以既是 `app` 的词尾，又是 `apple` 的中途。

**insert("apple") 过程**：

| 步骤 | 字符 | 操作 | 当前节点 |
|------|------|------|----------|
| 1 | 'a' | 创建节点 | root -> a |
| 2 | 'p' | 创建节点 | a -> p |
| 3 | 'p' | 创建节点 | p -> p |
| 4 | 'l' | 创建节点 | p -> l |
| 5 | 'e' | 创建节点，标记 end | l -> e (end) |

**search("app") 过程**：

| 步骤 | 字符 | 操作 | 结果 |
|------|------|------|------|
| 1 | 'a' | 找到子节点 | 继续 |
| 2 | 'p' | 找到子节点 | 继续 |
| 3 | 'p' | 找到子节点，检查 end | end=False，返回 False |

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

## 易错点总结

### 1. 忘记标记 end

**错误**：插入后没有设置 `cur.end = True`

**正确**：
```python
def insert(self, word: str) -> None:
    cur = self.root
    for c in word:
        # ... 遍历
        cur = cur.son[idx]
    # 停在最后一个字符的节点上标记结束，search 才能分清「前缀」和「完整单词」
    cur.end = True  # 必须标记！
```

### 2. search 和 startsWith 的区别

```python
def search(self, word: str) -> bool:
    node = self._find(word)
    # 路径通还不够，要确认单词正好在这里结束，否则 "app" 会匹配上 "apple"
    return node is not None and node.end  # 必须检查 end

def startsWith(self, prefix: str) -> bool:
    # 前缀只要求这段路径存在，不关心它是不是词尾
    return self._find(prefix) is not None  # 不需要检查 end
```

### 3. 字符索引计算

```python
# 正确：小写字母转索引
# 26 个字母按 'a'..'z' 依次映射到 0..25，正好是 son 数组的下标
idx = ord(c) - ord('a')  # 'a' -> 0, 'b' -> 1, ...

# 遇到大写字母或数字，这个差值会变成负数，映射就错了，那种情况要改用字典存子节点
```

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
