#!/usr/bin/env python3
"""检查算法文档的「讲解顺序」与「注释覆盖」。

用法：
    python3 check_doc_structure.py <md 或目录> [--comments] [--strict]

默认只做讲解顺序检查：
- 每个 H2/H3 小节的第一个 python 代码块之前，正文是否太薄；
- 代码块之后是否才出现「为什么 / 关键 / 不变量 / 因为 / 本质 / 原理 / 论证」。
命中只说明「需要人看一眼」，不自动判错；--strict 时命中即退出 1。

--comments 额外列出代码块里「没有同行/上一行注释」的候选行：
交换、赋值、循环/分支、提前 return、容器 API、位运算。纯机械推进
（i += 1、left = left.next）也会被列出，由人判断是否真的需要注释。

报告是给人看的，不是自动改写器；不要用它替代逐节阅读。
"""
import io
import re
import sys
import tokenize
from pathlib import Path

FENCE = re.compile(r"```python\n(.*?)```", re.S)
HEAD = re.compile(r"^#{2,3}\s+(.*)$")
EXPLAIN = re.compile(r"为什么|关键|不变量|因为|本质|原理|论证|等价于|核心|才能")
BOILER = ("def ", "class ", "import ", "from ", "@", "else:", "try:",
          "except", "finally:", "pass", "):", "]", "}", '"""', "'''")
KEYWORD = re.compile(r"^(if|elif|for|while|return|break|continue|del|yield|raise|with)\b")
API = (".append(", ".pop(", ".popleft(", ".appendleft(", ".add(",
       ".remove(", "heappush(", "heappop(", ".setdefault(", ".get(")
ASSIGN = re.compile(r"(?<![=!<>+\-*/%])=(?!=)")


def sections(text):
    lines = text.splitlines()
    starts = [i for i, line in enumerate(lines) if HEAD.match(line)]
    starts.append(len(lines))
    for a, b in zip(starts, starts[1:]):
        yield HEAD.match(lines[a]).group(1), "\n".join(lines[a + 1:b])


def plain(text):
    return re.sub(r"\s+", "", text)


def order_issues(path):
    issues = []
    for heading, body in sections(path.read_text(encoding="utf-8")):
        match = FENCE.search(body)
        if not match:
            continue
        pre = plain(body[: match.start()])
        after = body[match.end():]
        # 只看第一个代码块和下一个围栏之间的文字；第二个块的解释不算第一个块的
        next_fence = after.find("```")
        post = plain(after[:next_fence] if next_fence >= 0 else after)
        if len(pre) < 160 and EXPLAIN.search(post[:300]):
            issues.append((heading, len(pre), post[:120]))
    return issues


def comment_rows(src):
    rows = set()
    try:
        for tok in tokenize.generate_tokens(io.StringIO(src).readline):
            if tok.type == tokenize.COMMENT:
                rows.add(tok.start[0])
    except Exception:
        for i, line in enumerate(src.splitlines(), 1):
            if "#" in line:
                rows.add(i)
    return rows


def is_candidate(code):
    text = code.strip()
    if not text or text.startswith("#"):
        return False
    if text.startswith(BOILER) or text in (")", "]", "}"):
        return False
    if ASSIGN.search(text) or KEYWORD.match(text):
        return True
    return any(key in text for key in API)


def comment_issues(path):
    found = []
    for bi, block in enumerate(FENCE.findall(path.read_text(encoding="utf-8")), 1):
        lines = block.splitlines()
        comments = comment_rows(block)
        for i, line in enumerate(lines, 1):
            if not is_candidate(line) or i in comments:
                continue
            prev = i - 1
            while prev >= 1 and not lines[prev - 1].strip():
                prev -= 1
            if prev >= 1 and prev in comments:
                continue
            found.append((bi, i, line.rstrip()))
    return found


def main(argv):
    paths, strict, comments = [], False, False
    for arg in argv:
        if arg == "--strict":
            strict = True
        elif arg == "--comments":
            comments = True
        else:
            paths.append(arg)
    if not paths:
        paths = ["code-training/docs/patterns"]

    files = []
    for raw in paths:
        path = Path(raw)
        files.extend(sorted(path.rglob("*.md")) if path.is_dir() else [path])

    order_count = 0
    for path in files:
        issues = order_issues(path)
        if issues:
            order_count += len(issues)
            print(f"\n## {path}")
            for heading, pre_len, post in issues:
                print(f"  [{heading}] 代码前 {pre_len} 字，代码后出现解释：{post}")

    print(f"\n讲解顺序：{order_count} 处需要人工确认（代码前的正文是否足以说明这段在做什么、为什么）。")

    if comments:
        total = 0
        for path in files:
            found = comment_issues(path)
            if found:
                total += len(found)
                print(f"\n## {path}（{len(found)} 行无注释覆盖）")
                for bi, line_no, line in found:
                    print(f"  块{bi} L{line_no}: {line}")
        print(f"\n注释覆盖：{total} 行候选，逐条判断是否真的需要注释。")

    if strict and order_count:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
