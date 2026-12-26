#!/usr/bin/env python3
"""检查小节结构：散文墙、以及「只讲功能、没讲它是什么」的节。

这个脚本**只报告**，退出码恒为 0。它量的是形状，不是声音：命中不等于要改，
回原文看一眼——有的节本来就是一串并列的不一致，用四个自然段写读起来正好。

为什么有这两条：

- **散文墙**：一节四个以上自然段，却没有三级标题、列表、表格、代码或图，
  也没有加粗小标题。读者没法扫读，只能从头读到尾；一节里塞了三件事也看不出来。
- **首段没定性**：标题是「Nacos：……」这种「名词：作用」的形态，正文第一段
  却直接讲它提供什么功能，没有一句「它是一个独立进程 / 一个库 / 一个驱动 /
  一张表加两个任务」。读者读完不知道把它摆到架构图的哪里。
- **长段落**：单个自然段超过 320 字，扫读困难；拆段或改成列表/表格。
- **标题全问句**：整篇二级标题 ≥3 个且全部以问号结尾，说明把范文的句式当成了模板，
  应该混合名词短语标题与必要的问句。

用法：

    python3 check_structure.py <文件或目录> [...]

默认扫 docs/项目。题解、教程类页面的「输入格式」「示例推演」这类节常常就是几段散文，
命中属正常；它是给项目文档用的。
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

FENCE_RE = re.compile(r"^\s*(```|~~~)")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
#: 段落里的结构信号：三级及以下标题、列表、表格、图、代码、加粗小标题。
STRUCT_RE = re.compile(
    r"(?m)^###|^\s*[-*+]\s|^\s*\d+[.、]\s|^\|\s|^!\[|^\*\*[^*]+\*\*|^>\s"
)
#: 只有「名词：作用」这种标题才值得问「名词是什么」。
TITLE_TERM_RE = re.compile(r"^(?:\d+\.\s*)?([^：:\s]{2,24})[：:]")
#: 定性句：`X 是`、`X 不是`、`X 指的是`、`X 属于`。
DEFINE_TAIL = r"\s*(?:不|也|就|本身)?\s*(?:是|指的|属于|分为)"


def split_sections(text: str) -> list[tuple[int, str, str]]:
    """返回 [(行号, 标题, 正文)]，只取二级标题。"""
    lines = text.splitlines()
    start = 0
    if lines and lines[0].strip() == "---":
        for i in range(1, len(lines)):
            if lines[i].strip() == "---":
                start = i + 1
                break
    sections: list[tuple[int, str, str]] = []
    current: tuple[int, str] | None = None
    body: list[str] = []
    in_fence = False
    for number, raw in enumerate(lines[start:], start + 1):
        if FENCE_RE.match(raw):
            in_fence = not in_fence
            body.append(raw)
            continue
        heading = HEADING_RE.match(raw)
        if heading and not in_fence:
            level = len(heading.group(1))
            if level <= 2 and current is not None:
                sections.append((current[0], current[1], "\n".join(body)))
                body = []
            if level == 2:
                current = (number, heading.group(2).strip())
                body = []
                continue
            if level == 1:
                current = None
                body = []
                continue
        body.append(raw)
    if current is not None:
        sections.append((current[0], current[1], "\n".join(body)))
    return sections


def paragraphs(body: str) -> list[str]:
    kept: list[str] = []
    in_fence = False
    buf: list[str] = []
    for raw in body.splitlines():
        if FENCE_RE.match(raw):
            in_fence = not in_fence
            if buf:
                kept.append("\n".join(buf))
                buf = []
            continue
        if in_fence:
            continue
        if not raw.strip() or HEADING_RE.match(raw) or raw.lstrip().startswith(("|", "-", "*", "!")):
            if buf:
                kept.append("\n".join(buf))
                buf = []
            continue
        buf.append(raw)
    if buf:
        kept.append("\n".join(buf))
    return [p.strip() for p in kept if p.strip()]


LONG_PARA_CHARS = 320


def check_file(path: Path) -> list[str]:
    text = path.read_text("utf-8")
    finds: list[str] = []
    h2_titles: list[str] = []
    for number, title, body in split_sections(text):
        h2_titles.append(title)
        paras = paragraphs(body)
        for para in paras:
            compact = re.sub(r"\s+", "", para)
            if len(compact) > LONG_PARA_CHARS:
                finds.append(
                    f"{path}:{number}  长段落  {title}（{len(compact)} 字，超过 {LONG_PARA_CHARS} 字）"
                )
        if len(paras) >= 4 and not STRUCT_RE.search(body):
            finds.append(
                f"{path}:{number}  散文墙  {title}（{len(paras)} 段，无小标题/列表/表格/图）"
            )

        # 首段有没有定性句：先看整段，再看标题里的名词有没有更短的前缀能对上。
        term_match = TITLE_TERM_RE.match(title)
        if not term_match or not paras:
            continue
        term = term_match.group(1)
        head = paras[0][:400].replace("\n", "")
        if term not in head:
            continue
        defined = any(
            re.search(re.escape(term[:size]) + DEFINE_TAIL, head)
            for size in range(len(term), 1, -1)
        )
        if not defined:
            finds.append(
                f"{path}:{number}  首段没定性  {title}（第一段没出现「{term} 是……」）"
            )
    if len(h2_titles) >= 3 and all(t.rstrip().endswith(("？", "?")) for t in h2_titles):
        finds.append(
            f"{path}:1  标题全问句  {len(h2_titles)} 个二级标题全部以问号结尾；问句只在确需提问时用"
        )
    return finds


def collect(targets: list[str]) -> list[Path]:
    files: list[Path] = []
    for target in targets:
        path = Path(target)
        if path.is_dir():
            files.extend(sorted(path.rglob("*.md")))
        elif path.is_file():
            files.append(path)
        else:
            print(f"跳过不存在的路径：{target}", file=sys.stderr)
    return files


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("targets", nargs="*", default=["docs/项目"])
    args = parser.parse_args()

    files = collect(args.targets)
    if not files:
        print("没有找到 .md 文件", file=sys.stderr)
        return 1

    total = 0
    for path in files:
        finds = check_file(path)
        total += len(finds)
        for line in finds:
            print(line)

    print(f"\n扫描 {len(files)} 篇：{total} 处候选（只报告，不改判）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
