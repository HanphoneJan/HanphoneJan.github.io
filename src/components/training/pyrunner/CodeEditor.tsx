/**
 * Python 代码编辑器（CodeMirror 6）—— 主代码块的唯一渲染器。
 *
 * ## 它不再是「静态块上盖一层」
 *
 * 早先是「点改代码 → 把 CodeMirror 绝对定位盖在 shiki 静态块上」，两套渲染器
 * 要手工对齐字号、行高、行号列、配色；`dict` 从青色变蓝色、复制按钮消失，
 * 读者会觉得「像换了份文件」。
 *
 * 现在「完整代码实现」这个主代码块从加载起就是 CodeMirror：静态 `<pre>` 只做
 * SSR / 无 JS / 加载中的兜底，挂载后就被隐藏。显示和编辑是同一个 view，没有
 * 切换渲染器这回事。
 *
 * ## 只读与编辑
 *
 * 桌面（hover + fine pointer）加载即 `editable`：点进代码就能改，没有「编辑 /
 * 完成」这一层。触屏设备仍是只读 —— 代码块长在正文里，手机滑过就弹键盘很烦；
 * 双击代码（见下面的 pointerup 判定）才通过 Compartment 打开输入。只读和可编辑
 * 是同一个 CM，不换渲染器。
 *
 * 挂载时**不抢焦点**：`editable` 变化只重配，聚焦由父组件的 `focusRequest` 发；
 * 否则桌面端一进页面，页面就会被滚到代码块。
 *
 * ## 着色对齐 shiki
 *
 * `@lezer/python` 只给语法标签，不给「内建函数 / 函数参数 / self」这些 TextMate
 * 作用域。`syntax.ts` 的 `collectColorTokens` 从语法树里把它们挑出来，这里用
 * mark 装饰按 shiki 的颜色补上；否则 `dict` 在静态块是青色、编辑态是蓝色。
 *
 * ## 补全与红线
 *
 * `@codemirror/lang-python` 的 `python()` 已经把 `globalCompletion`（内建函数/
 * 异常/类型）和 `localCompletionSource`（当前作用域变量）注册进语言数据，但
 * 必须显式安装 `autocompletion()` 才会弹窗。语法红线用 `@lezer/python` 的
 * `⚠` 节点，不需要 Pyodide，敲 `def f(:` 就能标出来。
 */

import React, {useEffect, useLayoutEffect, useRef, type ReactNode} from 'react';
import {
  Compartment,
  EditorState,
  StateEffect,
  StateField,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  lineNumbers,
  drawSelection,
  rectangularSelection,
  crosshairCursor,
  highlightSpecialChars,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
  syntaxTree,
} from '@codemirror/language';
import {tags as t} from '@lezer/highlight';
import {python, pythonLanguage} from '@codemirror/lang-python';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  completeFromList,
  type Completion,
} from '@codemirror/autocomplete';
import {linter} from '@codemirror/lint';
import {needsExternalSync, normalizeCode} from './snippet';
import {
  collectColorTokens,
  collectSyntaxDiagnostics,
  type ColorKind,
} from './syntax';
import styles from './styles.module.css';

export interface CodeEditorProps {
  /** 当前代码 */
  value: string;
  /** 是否允许输入；只读时仍然可以选中/复制/搜索 */
  editable: boolean;
  /** 出错行号（1 起），会高亮 */
  errorLines: number[];
  onChange?: (value: string) => void;
  /** Cmd/Ctrl+Enter 触发的运行 */
  onRun?: () => void;
  /** 第一次量完视口后回调；父组件用它交还高度 */
  onReady?: () => void;
  /** 只读时双击 / 双击触摸：请求父组件切到可编辑 */
  onRequestEdit?: () => void;
  /**
   * 聚焦请求。带行号时选中该行并滚到视口中间；不带行号时只聚焦、
   * 保持当前光标（「进入编辑」用）。nonce 保证重复请求也会触发。
   */
  focusRequest?: {line?: number; nonce: number} | null;
}

/** 传进来的行号变化时 dispatch 这个 effect，让 StateField 重算装饰 */
const setErrorLines = StateEffect.define<number[]>();

const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    // 先把已有装饰跟着文档变化重映射
    let next = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setErrorLines)) {
        const lines: number[] = e.value;
        const marks = lines
          // 文档只有 doc.lines 行，越界的高亮要丢掉（否则 CM6 抛错）
          .filter((n) => n >= 1 && n <= tr.state.doc.lines)
          .map((n) =>
            Decoration.line({class: styles.cmErrorLine}).range(
              tr.state.doc.line(n).from,
            ),
          );
        next = Decoration.set(marks, true);
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/**
 * 语法配色：逐个对 shiki 的 one-light / one-dark-pro 在页面上算出来的颜色。
 * 颜色值走 CSS 变量，所以切换主题不用重建编辑器。
 */
const codeHighlight = HighlightStyle.define([
  {
    tag: [
      t.keyword,
      t.controlKeyword,
      t.operatorKeyword,
      t.moduleKeyword,
      t.definitionKeyword,
      t.modifier,
    ],
    color: 'var(--sx-keyword)',
  },
  {
    tag: [t.string, t.special(t.string), t.character, t.docString],
    color: 'var(--sx-string)',
  },
  {
    tag: [t.comment, t.lineComment, t.blockComment, t.docComment],
    color: 'var(--sx-comment)',
  },
  {
    // 一 light 里数字、参数名、self 共用一个颜色
    tag: [t.number, t.integer, t.float, t.bool, t.null, t.atom, t.self],
    color: 'var(--sx-number)',
  },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName)],
    color: 'var(--sx-function)',
  },
  {
    tag: [t.className, t.typeName, t.namespace, t.definition(t.className)],
    color: 'var(--sx-class)',
  },
  {
    // len / range / print / int / dict…
    tag: [t.standard(t.variableName), t.standard(t.function(t.variableName))],
    color: 'var(--sx-builtin)',
  },
  // 字符串里的 \n、\t 等转义：shiki 用内建色
  {tag: t.escape, color: 'var(--sx-builtin)'},
  // __name__ 这类 dunder
  {tag: t.special(t.variableName), color: 'var(--sx-special)'},
  {tag: [t.meta, t.annotation], color: 'var(--sx-builtin)'},
  {tag: t.invalid, color: 'var(--sx-red)'},
]);

/**
 * 按词着色：lezer 没标签、但 shiki 会染色的标识符。
 *
 * `collectColorTokens` 返回文档顺序的区间；这里换成 mark 装饰。用内联
 * `color: var(...)` 而不是 class，避免和 HighlightStyle 生成类的优先级打架
 * —— 同一个 span 上两套颜色时，内联的一定赢。
 */
const colorValues: Record<ColorKind, string> = {
  builtin: 'var(--sx-builtin)',
  param: 'var(--sx-param)',
  self: 'var(--sx-self)',
  exception: 'var(--sx-class)',
};

function buildColorDecorations(state: EditorState): DecorationSet {
  const marks = collectColorTokens(state).map(({from, to, kind}) =>
    Decoration.mark({
      attributes: {style: `color:${colorValues[kind]}`},
    }).range(from, to),
  );
  return Decoration.set(marks, true);
}

const colorPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildColorDecorations(view.state);
    }

    update(update: ViewUpdate) {
      // 语法树分块解析完时树对象会换，颜色要跟着补上
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState)
      ) {
        this.decorations = buildColorDecorations(update.state);
      }
    }
  },
  {decorations: (v) => v.decorations},
);

/**
 * 补全的额外词表：`typing` / `collections` / `heapq` 这些常出现在题解里、
 * 但不在 Python 全局内建表里的名字。
 *
 * 内建函数、异常、类型由 `@codemirror/lang-python` 的 `globalCompletion`
 * 提供；当前作用域变量由 `localCompletionSource` 提供。这里只补它们没有的，
 * 避免弹窗里出现两条一模一样的 `dict`。
 */
const EXTRA_COMPLETIONS: Completion[] = [
  {label: 'List', type: 'class', detail: 'typing', info: 'List[int]'},
  {label: 'Dict', type: 'class', detail: 'typing', info: 'Dict[K, V]'},
  {label: 'Set', type: 'class', detail: 'typing', info: 'Set[T]'},
  {label: 'Tuple', type: 'class', detail: 'typing', info: 'Tuple[A, B]'},
  {label: 'Optional', type: 'class', detail: 'typing', info: 'Optional[T] = T | None'},
  {label: 'Any', type: 'class', detail: 'typing'},
  {label: 'Union', type: 'class', detail: 'typing'},
  {label: 'Callable', type: 'class', detail: 'typing'},
  {label: 'Iterable', type: 'class', detail: 'typing'},
  {label: 'Iterator', type: 'class', detail: 'typing'},
  {label: 'Sequence', type: 'class', detail: 'typing'},
  {label: 'Deque', type: 'class', detail: 'typing'},
  {label: 'deque', type: 'class', detail: 'collections', info: '双端队列'},
  {label: 'defaultdict', type: 'class', detail: 'collections'},
  {label: 'Counter', type: 'class', detail: 'collections'},
  {label: 'OrderedDict', type: 'class', detail: 'collections'},
  {label: 'namedtuple', type: 'function', detail: 'collections'},
  {label: 'heapq', type: 'variable', detail: 'import heapq'},
  {label: 'heappush', type: 'function', detail: 'heapq'},
  {label: 'heappop', type: 'function', detail: 'heapq'},
  {label: 'heapify', type: 'function', detail: 'heapq'},
  {label: 'nlargest', type: 'function', detail: 'heapq'},
  {label: 'nsmallest', type: 'function', detail: 'heapq'},
  {label: 'bisect_left', type: 'function', detail: 'bisect'},
  {label: 'bisect_right', type: 'function', detail: 'bisect'},
  {label: 'insort', type: 'function', detail: 'bisect'},
  {label: 'lru_cache', type: 'function', detail: 'functools'},
  {label: 'cache', type: 'function', detail: 'functools'},
  {label: 'reduce', type: 'function', detail: 'functools'},
  {label: 'inf', type: 'variable', detail: 'math'},
  {label: 'sqrt', type: 'function', detail: 'math'},
  {label: 'ceil', type: 'function', detail: 'math'},
  {label: 'floor', type: 'function', detail: 'math'},
  {label: 'gcd', type: 'function', detail: 'math'},
  {label: 'comb', type: 'function', detail: 'math'},
  {label: 'perm', type: 'function', detail: 'math'},
  {label: 'log', type: 'function', detail: 'math'},
  {label: 'accumulate', type: 'function', detail: 'itertools'},
  {label: 'combinations', type: 'function', detail: 'itertools'},
  {label: 'permutations', type: 'function', detail: 'itertools'},
  {label: 'product', type: 'function', detail: 'itertools'},
  {label: 'groupby', type: 'function', detail: 'itertools'},
  {label: 'chain', type: 'function', detail: 'itertools'},
];

const pythonExtras = pythonLanguage.data.of({
  autocomplete: completeFromList(EXTRA_COMPLETIONS),
});

/**
 * 语法红线。延迟 600ms，避免每敲一个字符就闪一下；输入法组合期间直接跳过。
 * 不加 `lintGutter()`：它会在行号左边再插一列，代码整体右移，正好制造
 * 「像换了份文件」的观感。
 */
const syntaxLinter = linter(
  (view) => (view.composing ? [] : collectSyntaxDiagnostics(view.state)),
  {delay: 600},
);

/**
 * 几何：复刻代码块。
 *
 * 静态块是 `pre { margin-left: 2.25rem }` + `code { padding: 1rem 1.25rem 1rem 0.5rem }`
 * + `line-height: 1.6`（字号 14.875px）。这里让 CM 的行号列正好 2.25rem、
 * 内容留白 8px/1.25rem/1rem/0.5rem、行高 1.6 —— 静态块和编辑器的内容高度一致。
 */
const editorTheme = EditorView.theme({
  '&': {
    color: 'var(--code-c-text)',
    backgroundColor: 'transparent',
    outline: 'none',
  },
  '.cm-content': {
    // 首行离工具栏/块顶近一点：1rem 的上下留白在编辑器里显得空。
    // 用 8px 而不是 0.5rem：CM 给首行 gutter 的 marginTop 会取整到 8px，
    // 两边都用整数才不会差半像素。
    // 左侧 0.5rem 与静态块的 `line-numbers-mode code` 对齐。
    padding: '8px 1.25rem 1rem 0.5rem',
    fontFamily: 'var(--code-font-family, monospace)',
    lineHeight: '1.6',
    caretColor: 'var(--code-c-text)',
  },
  '.cm-gutters': {
    // 顶部不要再垫 1rem：CM 已经给第一行 gutter element 加了
    // `content padding-top` 的 marginTop，再垫一层会让所有行号整体下移
    // 17px，和代码行错位。
    padding: '0',
    // 与正文同一行高：CM 基础样式给 gutter 的是 1.4，元素盒子虽然被撑到
    // 23.8px，里面的文字却按 20.825px 排在顶部，字形会高约 1.5px。
    lineHeight: '1.6',
    color: 'var(--code-c-line-number)',
    // 必须不透明：横向滚动时正文会从行号下面滑过去
    backgroundColor: 'var(--code-c-bg, transparent)',
    // 与静态块 `.line-numbers-mode:after` 那条竖线对齐
    borderRight:
      '1px solid var(--code-c-highlight-bg, var(--code-c-text))',
    minWidth: '2.25rem',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    // 行号在列内居中，与静态块 `.line-numbers` 一致。gutterElement 是
    // border-box，左右对称的 0.25rem 不会把视觉中心推偏。
    padding: '0 0.25rem',
    minWidth: '2.25rem',
    textAlign: 'center',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'rgba(127,127,127,0.25)',
  },
  '.cm-cursor': {borderLeftColor: 'var(--code-c-text)'},
  // touch-action: manipulation 只去掉双击缩放，保留平移与双指缩放：
  // 触屏上的「双击进入编辑」不能被浏览器的双击放大抢走。
  '.cm-scroller': {overflow: 'auto', touchAction: 'manipulation'},

  // ── 补全弹窗 ────────────────────────────────────────────────
  '.cm-tooltip': {
    color: 'var(--code-c-text)',
    backgroundColor: 'var(--code-c-bg)',
    border: '1px solid color-mix(in srgb, currentColor 18%, transparent)',
    borderRadius: '6px',
    boxShadow: '0 6px 18px rgb(0 0 0 / 18%)',
    fontFamily: 'var(--vp-font)',
    fontSize: '0.9rem',
  },
  '.cm-tooltip-autocomplete > ul': {
    maxHeight: '15rem',
    fontFamily: 'var(--vp-font)',
  },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    color: 'var(--code-c-text)',
    backgroundColor:
      'color-mix(in srgb, var(--vp-c-accent) 20%, transparent)',
  },
  '.cm-completionIcon': {opacity: '0.75'},
  '.cm-completionDetail': {
    color: 'var(--code-c-line-number)',
    fontStyle: 'normal',
    marginLeft: '0.5em',
  },

  // ── 语法红线 ────────────────────────────────────────────────
  '.cm-tooltip-lint': {
    maxWidth: '24rem',
    fontFamily: 'var(--vp-font)',
    fontSize: '0.85rem',
  },
  '.cm-diagnostic-error': {borderLeftColor: 'var(--sx-red)'},
  '.cm-lintRange-error': {textDecorationColor: 'var(--sx-red)'},
});

export default function CodeEditor({
  value,
  editable,
  errorLines,
  onChange,
  onRun,
  onReady,
  onRequestEdit,
  focusRequest,
}: CodeEditorProps): ReactNode {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onReadyRef = useRef(onReady);
  const onRequestEditRef = useRef(onRequestEdit);
  const editableRef = useRef(editable);
  const applyingExternalRef = useRef(false);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onReadyRef.current = onReady;
  onRequestEditRef.current = onRequestEdit;
  editableRef.current = editable;

  const compartmentRef = useRef<Compartment | null>(null);
  if (!compartmentRef.current) {
    compartmentRef.current = new Compartment();
  }
  const editableCompartment = compartmentRef.current;

  const editableExtensions = (on: boolean): Extension[] => [
    EditorView.editable.of(on),
    EditorState.readOnly.of(!on),
  ];

  // 只建一次视图；内容/回调/只读状态的后续变化走 update、effect 与 Compartment
  useEffect(() => {
    if (!hostRef.current) {
      return;
    }

    const extensions: Extension[] = [
      lineNumbers(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      rectangularSelection(),
      crosshairCursor(),
      indentUnit.of('    '),
      syntaxHighlighting(codeHighlight),
      python(),
      pythonExtras,
      autocompletion({
        activateOnTyping: true,
        maxRenderedOptions: 30,
      }),
      syntaxLinter,
      colorPlugin,
      editorTheme,
      errorLineField,
      editableCompartment.of(editableExtensions(editableRef.current)),
      EditorView.contentAttributes.of({
        'aria-label': 'Python 代码编辑器',
        autocapitalize: 'off',
        autocomplete: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !applyingExternalRef.current) {
          onChangeRef.current?.(update.state.doc.toString());
        }
      }),
      keymap.of([
        {
          key: 'Mod-Enter',
          preventDefault: true,
          run: () => {
            onRunRef.current?.();
            return true;
          },
        },
        // 放在 defaultKeymap 之前：弹窗打开时 Enter 选词、Esc 先关弹窗
        ...completionKeymap,
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
    ];

    const view = new EditorView({
      state: EditorState.create({doc: normalizeCode(value), extensions}),
      parent: hostRef.current,
    });
    viewRef.current = view;

    // 盒子尺寸变化（窗口缩放、字体变化）时重新量一次
    const observer = new ResizeObserver(() => view.requestMeasure());
    observer.observe(hostRef.current);

    let announced = false;
    const announceReady = () => {
      if (announced) return;
      announced = true;
      onReadyRef.current?.();
    };
    const raf = requestAnimationFrame(() => {
      if (viewRef.current !== view) return;
      view.requestMeasure();
      announceReady();
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 只读 <-> 可编辑：同一个 view 重新配置，不重建、不换渲染器。
  // 这里**不 focus**：桌面端加载即 `editable`，挂载时抢焦点会把页面滚到代码块；
  // 需要光标时由父组件发 focusRequest（进入编辑 / 跳到出错行）。
  //
  // 用 layout effect：触屏双击进入编辑时，重配与聚焦要在同一个用户手势里完成，
  // iOS 才会把键盘打开；放到 passive effect 里已经出了手势窗口。
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }
    view.dispatch({
      effects: editableCompartment.reconfigure(editableExtensions(editable)),
    });
  }, [editable, editableCompartment]);

  /**
   * 触屏双击进入编辑。
   *
   * 不用 `dblclick`：iOS Safari 对触摸的双击事件并不可靠，而且双击缩放会抢在
   * 前面。这里自己数 `pointerup`（触屏指针、320ms 内、位移 <12px），编辑器又设了
   * `touch-action: manipulation`，所以双击既不会放大，也能稳定触发。
   */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let lastTap = 0;
    let lastX = 0;
    let lastY = 0;
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') {
        return;
      }
      const now = Date.now();
      const sameSpot =
        Math.hypot(event.clientX - lastX, event.clientY - lastY) < 12;
      if (now - lastTap < 320 && sameSpot) {
        lastTap = 0;
        onRequestEditRef.current?.();
        return;
      }
      lastTap = now;
      lastX = event.clientX;
      lastY = event.clientY;
    };
    host.addEventListener('pointerup', onPointerUp);
    return () => host.removeEventListener('pointerup', onPointerUp);
  }, []);

  // 外部（还原）改了 value —— 用 replace 覆盖。
  // 只差文末换行不算改动：否则在末尾回车 / 删掉最后一行会整篇替换，
  // 光标和滚动条一起跳回块顶（见 snippet.ts 的 needsExternalSync）。
  useEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }
    const cur = view.state.doc.toString();
    if (!needsExternalSync(cur, value)) {
      return;
    }
    const next = normalizeCode(value);
    applyingExternalRef.current = true;
    try {
      view.dispatch({
        changes: {from: 0, to: cur.length, insert: next},
        // 还原后回到文首；否则光标留在上一版的长行上，横向滚动会停在最右边
        selection: {anchor: 0},
        effects: EditorView.scrollIntoView(0, {x: 'start', y: 'nearest'}),
      });
    } finally {
      applyingExternalRef.current = false;
    }
  }, [value]);

  // 行号变化 -> 高亮
  useEffect(() => {
    viewRef.current?.dispatch({effects: setErrorLines.of(errorLines)});
  }, [errorLines]);

  // 聚焦请求：带行号时选中该行并滚到视口中间；不带行号时只聚焦，
  // 保持当前光标（「进入编辑」用）。
  // 同样用 layout effect：与上面的重配在同一个手势里完成，触屏才会弹键盘。
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view || !focusRequest) {
      return;
    }
    if (focusRequest.line == null) {
      view.focus();
      return;
    }
    const lineNo = Math.max(
      1,
      Math.min(focusRequest.line, view.state.doc.lines),
    );
    const from = view.state.doc.line(lineNo).from;
    view.dispatch({selection: {anchor: from}});

    const coords = view.coordsAtPos(from);
    if (coords) {
      const reduce = window.matchMedia?.(
        '(prefers-reduced-motion: reduce)',
      )?.matches;
      window.scrollTo({
        top: Math.max(0, coords.top + window.scrollY - 140),
        behavior: reduce ? 'auto' : 'smooth',
      });
    } else {
      view.dispatch({
        effects: EditorView.scrollIntoView(from, {y: 'center'}),
      });
    }
    view.focus();
  }, [focusRequest]);

  return <div ref={hostRef} className={styles.editorRoot} />;
}
