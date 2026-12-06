---
title: 字符串最后一个单词的长度
platform: NowCoder
difficulty: 入门
id: HJ1
url: https://www.nowcoder.com/practice/8c949ea5f36f422594b306a2300315da
tags:
  - 字符串
  - 双指针
topics: []
patterns:
  - ../../patterns/two_pointers.md
date_added: 2026-04-27
date_reviewed: []
---

# HJ1. 字符串最后一个单词的长度

## 题目描述

计算字符串最后一个单词的长度，单词以空格隔开，字符串长度小于 5000。

## 输入格式

一行字符串，末尾可能有空格，单词之间以空格分隔。

## 输出格式

整数 N，表示最后一个单词的长度。

## 示例

### 示例 1

**输入：**
```
HelloNowcoder
```

**输出：**
```
13
```

### 示例 2

**输入：**
```
Hello World
```

**输出：**
```
5
```

### 示例 3

**输入：**
```
   fly me   to   the moon
```

**输出：**
```
4
```

---

## 解题思路

### 这题其实只有两种切法

答案就是「去掉末尾空白后，最后一个空格后面的字符数」。两条路都成立：先用 `split()` 把单词切成列表取最后一个，或者从末尾往回数。前者代码最短，后者不建列表；两种都能直接提交，按是否需要 O(1) 额外空间来选。

### 解法一：从末尾往前数

先 `strip()` 掉首尾空白，再从最后一个字符往前扫。最后一个单词一定贴着字符串末尾，所以不用找它的起点，往前数到第一个空格就停。

```python
def last_word(line):
    line = line.strip()  # 去掉末尾（以及开头）的空白
    # count 记录已经数到的字符数，最后就是答案
    count = 0
    # 从最后一个字符往前扫：先数单词，遇到空格就说明单词已经数完
    for ch in reversed(line):
        if ch == ' ':
            break
        count += 1
    return count
```

不建列表，额外空间 O(1)。这是页面「跑样例」用的入口，完整实现见「完整代码实现」的解法一。

### 解法二：切分后取最后一个单词

`str.split()` 不带参数时按任意一段空白切分，并自动丢掉首尾空白，所以 `"   fly me   to   the moon  "` 直接得到 `['fly', 'me', 'to', 'the', 'moon']`，取 `words[-1]` 的长度即可。全空格输入会得到空列表，`words[-1]` 会抛索引错误，所以要先判空。

```python
def last_word_split(line):
    # split() 不传参数，会自动按连续空白切分并丢掉首尾空格
    words = line.split()
    # 全空格输入会得到空列表，这时直接返回 0，避免 words[-1] 报错
    return len(words[-1]) if words else 0
```

代价是额外占用 O(n) 的单词列表，换来的是连续空格、首尾空格都不用自己处理。完整实现见「完整代码实现」的解法二。

---

## 完整代码实现

### 解法一：从末尾往前数

```python
import sys


def last_word(line: str) -> int:
    """先去掉首尾空白，再从末尾往前数到第一个空格"""
    if not line:
        return 0

    line = line.strip()  # 去除首尾空格
    count = 0

    # 从后向前遍历，遇到第一个空格停止
    for ch in reversed(line):
        if ch == ' ':
            break
        count += 1

    return count


if __name__ == "__main__":
    for line in sys.stdin:
        print(last_word(line))
```

### 解法二：切分后取最后一个单词

```python
import sys


def last_word_split(line: str) -> int:
    """用 split 切出所有单词，取最后一个的长度"""
    words = line.split()
    return len(words[-1]) if words else 0


if __name__ == "__main__":
    for line in sys.stdin:
        print(last_word_split(line))
```

---

## 示例推演

以输入 `"   fly me   to   the moon  "` 为例：

**步骤 1**：`strip()` 去除首尾空格 → `"fly me   to   the moon"`

**步骤 2**：从末尾开始逆向遍历：

| 步骤 | 字符 | 操作 | count |
|------|------|------|-------|
| 1    | 'n'  | 计数+1 | 1    |
| 2    | 'o'  | 计数+1 | 2    |
| 3    | 'o'  | 计数+1 | 3    |
| 4    | 'm'  | 计数+1 | 4    |
| 5    | ' '  | 遇到空格，停止 | 4    |

**结果**：最后一个单词 `"moon"` 的长度为 4。

---

## 复杂度分析

| 解法 | 时间复杂度 | 空间复杂度 | 说明 |
|------|-----------|-----------|------|
| split 法 | O(n) | O(n) | 创建单词列表，代码最简洁 |
| 逆向遍历（最优） | O(n) | O(1) | 不切分字符串，只从末尾数一遍 |

> n 为字符串长度

---

## 易错点总结

### 1. 忽略末尾空格

```python
# 错误：没有 strip，末尾空格会让循环第一次就 break
line = "abc   "
count = 0
for ch in reversed(line):
    if ch == ' ':
        break
    count += 1
# count 停在 0，答案直接错成 0
```

**解决**：先用 `strip()` 去除首尾空格。

### 2. 空字符串处理

如果输入为空字符串或全空格，`split()` 返回空列表，`words[-1]` 会报错。需要加判断：

```python
def last_word_split(line):
    words = line.split()
    # words 为空时 words[-1] 会抛 IndexError，所以必须先判空
    return len(words[-1]) if words else 0
```

---

## 扩展思考

- **如何找到倒数第二个单词的长度？** 使用 `split()` 取倒数第二个元素更简单。
- **如果单词间有多个空格怎么办？** `split()` 会自动处理多个空格；逆向遍历法不受影响。
- **如果要求不创建额外空间？** 严格 O(1) 空间只能使用逆向遍历法。

---

## 相关题目

- [HJ11. 数字颠倒](HJ11.数字颠倒.md)
- [HJ85. 最长回文子串](HJ85.最长回文子串.md)
