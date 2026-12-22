"""关键帧图解的小型 draw.io 生成器（本站题解图专用）。

用法（在仓库根目录运行）：
    import sys; sys.path.insert(0, '.agents/skills/doc-writing/scripts')
    from keyframe_kit import D

    d = D('hj91-grid-paths')
    d.title('走方格：每一格 = 上面来的 + 左边来的')
    d.legend('绿 = 本帧新填 · 蓝 = 边界 1 · 橙框 = 终点')
    d.frame('f0', 16, 64, '① 边界：第一行、第一列全 1')
    d.grid('f0', 56, 100, [[1,1,1,1],[1,None,None,None],[1,None,None,None]], ...)
    d.note('f0', 16, 240, 326, '……')
    d.save()

    树 / Trie / 堆这类分叉结构用 `d.tree(prefix, root, x, y, ...)`：按子树宽度自动
    排节点、连字符边、标 `is_word`，不会退化成一行横向长链。

注意：`d.note(prefix, …)` 的 cell id 是 `<prefix>c`、`d.frame` 是 `<prefix>l`，
自己再起 `f0c` / `f0l` 这类 id 会撞名 —— 撞了 drawio 导出会直接报 Export failed
且不留产物，脚本只看到「导出失败」，很难猜到是 id 重复。自建 id 加语义前缀。

坐标系：画布 700 宽，内容左右各留 16，两列帧（左 16..342，右 358..684）。
字号沿用题解图系列：标题 17 / 图例 13 / 帧标 13 粗 / 格内 12 / 注释 12。
"""
from __future__ import annotations

import html
import os
import re

OUT = 'static/diagrams/src'  # 相对仓库根运行

# 语义色（与已有题解图一致）
BLUE = ('#dae8fc', '#cccccc', '#2f6fb0')     # 已成立 / 边界
GREEN = ('#d5e8d4', '#82b366', '#2f7d32')    # 本帧新变
ORANGE = ('#ffe6cc', '#c26a1a', '#b35c00')   # 当前操作
GREY = ('#f5f5f5', '#cccccc', '#999999')     # 已排除
WHITE = ('#ffffff', '#cccccc', '#333333')    # 未处理


class D:
    def __init__(self, slug: str, width: int = 700):
        self.slug = slug
        self.width = width
        self._cells: list[str] = []
        self.bottom = 0.0

    # ---------- 基础图元 ----------
    def _add(self, xml: str, bottom: float) -> None:
        self._cells.append(xml)
        self.bottom = max(self.bottom, bottom)

    def text(self, cid, value, x, y, w, h, size=12, color='#666666',
             bold=False, align='left', valign='middle', wrap=False):
        style = (f'text;html=1;strokeColor=none;fillColor=none;align={align};'
                 f'verticalAlign={valign};fontColor={color};fontFamily=Helvetica;'
                 f'fontSize={size};' + ('fontStyle=1;' if bold else '')
                 + ('whiteSpace=wrap;' if wrap else ''))
        self._add(
            f'<mxCell id="{cid}" value="{html.escape(str(value), quote=True)}" style="{style}" '
            f'vertex="1" parent="1"><mxGeometry x="{x:g}" y="{y:g}" width="{w:g}" '
            f'height="{h:g}" as="geometry"/></mxCell>', y + h)

    def box(self, cid, value, x, y, w, h, fill='#ffffff', stroke='#cccccc',
            sw=1, size=12, color='#333333', bold=False, align='center'):
        style = (f'whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};'
                 f'strokeWidth={sw};fontColor={color};fontFamily=Helvetica;'
                 f'fontSize={size};rounded=0;align={align};verticalAlign=middle;'
                 + ('fontStyle=1;' if bold else ''))
        self._add(
            f'<mxCell id="{cid}" value="{html.escape(str(value), quote=True)}" style="{style}" '
            f'vertex="1" parent="1"><mxGeometry x="{x:g}" y="{y:g}" width="{w:g}" '
            f'height="{h:g}" as="geometry"/></mxCell>', y + h)

    def line(self, cid, x1, y1, x2, y2, color='#999999', sw=1, dashed=False,
             arrow=False, width=50, height=50):
        style = (f'endArrow={"classic" if arrow else "none"};html=1;'
                 f'strokeColor={color};strokeWidth={sw};'
                 + ('dashed=1;' if dashed else ''))
        self._add(
            f'<mxCell id="{cid}" style="{style}" edge="1" parent="1">'
            f'<mxGeometry width="{width}" height="{height}" relative="1" as="geometry">'
            f'<mxPoint x="{x1:g}" y="{y1:g}" as="sourcePoint"/>'
            f'<mxPoint x="{x2:g}" y="{y2:g}" as="targetPoint"/></mxGeometry></mxCell>',
            max(y1, y2))

    # ---------- 常用组合 ----------
    def title(self, text):
        self.text('title', text, 16, 8, 668, 24, size=17, color='#333333', bold=True)

    def legend(self, text):
        self.text('legend', text, 16, 34, 668, 20, size=13)

    def frame(self, prefix, x, y, label):
        """帧标题（13px 粗），返回表格可用的起始 y。"""
        self.text(f'{prefix}l', label, x, y, 326, 18, size=13, color='#333333', bold=True)
        return y + 24

    def note(self, prefix, x, y, w, text, h=None):
        lines = max(1, len(text) // 24 + 1)
        h = h or 15 * lines + 6
        self.text(f'{prefix}c', text, x, y, w, h, size=12, color='#666666',
                  align='left', valign='top', wrap=True)
        return y + h

    def cells(self, prefix, x, y, values, cw=34, ch=26, size=12,
              index_labels=True, label_size=12, highlights=None, gap=0,
              stroke_color='#cccccc'):
        """一行格子，可在上方标下标。highlights: {i: (fill,stroke,color,bold)}。"""
        highlights = highlights or {}
        for i, v in enumerate(values):
            cx = x + i * (cw + gap)
            if index_labels:
                self.text(f'{prefix}i{i}', str(i), cx, y - 15, cw, 13,
                          size=label_size, color='#666666', align='center')
            if v is None:
                continue
            fill, stroke, color = WHITE
            bold = False
            if i in highlights:
                h = highlights[i]
                fill, stroke, color = h[0], h[1], h[2]
                bold = len(h) > 3 and bool(h[3])
            if v != '':
                self.box(f'{prefix}{i}', v, cx, y, cw, ch, fill=fill, stroke=stroke,
                         size=size, color=color, bold=bold)
        return y + ch

    def grid(self, prefix, x, y, rows, cw=34, ch=26, size=12,
             row_labels=True, col_labels=True, label_size=12,
             highlights=None, stroke_color='#cccccc', gap=0):
        """二维表格。rows 里 None 表示空位（画虚线框）。highlights: {(r,c): 4 元组}。"""
        highlights = highlights or {}
        if col_labels:
            for c in range(len(rows[0])):
                self.text(f'{prefix}j{c}', str(c), x + c * (cw + gap), y - 15,
                          cw, 13, size=label_size, color='#666666', align='center')
        for r, row in enumerate(rows):
            cy = y + r * (ch + gap)
            if row_labels:
                self.text(f'{prefix}r{r}', str(r), x - 26, cy, 22, ch,
                          size=label_size, color='#666666', align='center')
            for c, v in enumerate(row):
                cx = x + c * (cw + gap)
                fill, stroke, color = WHITE
                bold = False
                if (r, c) in highlights:
                    h = highlights[(r, c)]
                    fill, stroke, color = h[0], h[1], h[2]
                    bold = len(h) > 3 and bool(h[3])
                if v is None:
                    self.box(f'{prefix}{r}_{c}', '', cx, cy, cw, ch,
                             fill=fill, stroke=stroke, size=size, color=color,
                             bold=bold)
                    continue
                self.box(f'{prefix}{r}_{c}', v, cx, cy, cw, ch, fill=fill,
                         stroke=stroke, size=size, color=color, bold=bold)
        return y + len(rows) * (ch + gap)

    def tree(self, prefix, root, x, y, width=668, orientation='vertical',
             node_w=40, node_h=26, level_gap=38, row_gap=34,
             size=12, edge_size=12, highlight=None, edge_color='#999999',
             mark_color='#b35c00'):
        """画一棵真实的树（节点框 + 字符边 + 节点标记），返回 node_id -> 坐标。

        root 是嵌套 dict：
            {'id': 'root', 'label': 'root', 'mark': 'is_word',
             'children': [{'char': 'a', 'to': {…}}]}
        子项也接受 ('a', node) 二元组。`hidden: True` 的节点仍占布局位置但不画
        —— 多帧图靠它让同一节点在帧间坐标不动。highlight 与 cells 同格式：
        {node_id: (fill, stroke, color[, bold])}。

        vertical: 根在上、孩子向下，叶子按顺序在 width 内均分横坐标；
        horizontal: 根在左、按层向右，叶子按顺序在纵向上排开。
        """
        highlight = highlight or {}

        def kids_of(node):
            out = []
            for item in node.get('children', []):
                if isinstance(item, tuple):
                    ch, to = item
                else:
                    ch, to = item.get('char', ''), item['to']
                out.append((ch, to))
            return out

        def count_leaves(node):
            ks = kids_of(node)
            return 1 if not ks else sum(count_leaves(k) for _, k in ks)

        leaf_count = max(1, count_leaves(root))
        positions = {}
        leaf_i = [0]

        def place(node, depth):
            ks = kids_of(node)
            if orientation == 'vertical':
                if not ks:
                    i = leaf_i[0]; leaf_i[0] += 1
                    cx = x + width * (i + 0.5) / leaf_count
                else:
                    cxs = []
                    for _, k in ks:
                        place(k, depth + 1)
                        cxs.append(positions[k['id']]['cx'])
                    cx = sum(cxs) / len(cxs)
                cy = y + node_h / 2 + depth * (node_h + level_gap)
            else:
                cx = x + node_w / 2 + depth * (node_w + level_gap)
                if not ks:
                    i = leaf_i[0]; leaf_i[0] += 1
                    cy = y + node_h / 2 + i * (node_h + row_gap)
                else:
                    cys = []
                    for _, k in ks:
                        place(k, depth + 1)
                        cys.append(positions[k['id']]['cy'])
                    cy = sum(cys) / len(cys)
            positions[node['id']] = {'cx': cx, 'cy': cy, 'node': node}

        place(root, 0)

        def sid(v):
            return re.sub(r'[^0-9A-Za-z_]', '_', str(v))

        def border(cx, cy, tx, ty):
            """从节点中心朝 (tx, ty) 方向走到框边，箭头才不会被节点框盖住。"""
            dx, dy = tx - cx, ty - cy
            if dx == 0 and dy == 0:
                return cx, cy
            sx = abs(dx) and (node_w / 2) / abs(dx)
            sy = abs(dy) and (node_h / 2) / abs(dy)
            t = min(v for v in (sx, sy) if v)
            return cx + dx * t, cy + dy * t

        # 先连边，再盖节点框，线就不会穿出框外
        walk = []

        def collect(node):
            walk.append(node)
            for _, k in kids_of(node):
                collect(k)

        collect(root)
        for node in walk:
            if node.get('hidden'):
                continue
            p = positions[node['id']]
            for ch, kid in kids_of(node):
                if kid.get('hidden'):
                    continue
                c = positions[kid['id']]
                x1, y1 = border(p['cx'], p['cy'], c['cx'], c['cy'])
                x2, y2 = border(c['cx'], c['cy'], p['cx'], p['cy'])
                self.line(f'{prefix}e{sid(node["id"])}_{sid(kid["id"])}',
                          x1, y1, x2, y2, color=edge_color, arrow=True)
                if not ch:
                    continue
                mx, my = (x1 + x2) / 2, (y1 + y2) / 2
                if orientation == 'vertical':
                    if abs(c['cx'] - p['cx']) < 1:
                        lx, ly = mx + 6, my - 8
                    else:
                        lx = mx + (6 if c['cx'] > p['cx'] else -18)
                        ly = my - 8
                else:
                    ly = my + (4 if c['cy'] > p['cy'] else -16)
                    lx = mx - 10
                self.text(f'{prefix}g{sid(node["id"])}_{sid(kid["id"])}', ch,
                          lx, ly, 20, 12, size=edge_size, color='#666666',
                          align='center')

        for node in walk:
            if node.get('hidden'):
                continue
            p = positions[node['id']]
            fill, stroke, color = WHITE
            bold = False
            if node['id'] in highlight:
                h = highlight[node['id']]
                fill, stroke, color = h[0], h[1], h[2]
                bold = len(h) > 3 and bool(h[3])
            self.box(f'{prefix}n{sid(node["id"])}', node.get('label', ''),
                     p['cx'] - node_w / 2, p['cy'] - node_h / 2,
                     node_w, node_h, fill=fill, stroke=stroke, size=size,
                     color=color, bold=bold)
            mark = node.get('mark')
            if mark:
                if orientation == 'vertical':
                    self.text(f'{prefix}m{sid(node["id"])}', mark,
                              p['cx'] + node_w / 2 + 4, p['cy'] - 7, 54, 14,
                              size=size, color=mark_color,
                              bold=True, align='left')
                else:
                    self.text(f'{prefix}m{sid(node["id"])}', mark,
                              p['cx'] - 32, p['cy'] + node_h / 2 + 2, 64, 14,
                              size=max(12, size), color=mark_color,
                              bold=True, align='center')
        return positions

    # ---------- 输出 ----------
    def save(self, out_dir=OUT, height=None):
        os.makedirs(out_dir, exist_ok=True)
        h = int(height or (self.bottom + 24))
        body = ''.join(self._cells)
        xml = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            f'<mxfile host="drawio" agent="doc-writing" version="24.7.17">'
            f'<diagram id="{self.slug}" name="{self.slug}">'
            f'<mxGraphModel dx="700" dy="404" grid="0" gridSize="10" guides="1" '
            f'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
            f'pageWidth="{self.width}" pageHeight="{h}" math="0" shadow="0">'
            f'<root><mxCell id="0"/><mxCell id="1" parent="0"/>{body}</root>'
            f'</mxGraphModel></diagram></mxfile>'
        )
        path = os.path.join(out_dir, f'{self.slug}.drawio')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(xml)
        print(f'wrote {path}  height={h}  cells={len(self._cells)}')
        return path
