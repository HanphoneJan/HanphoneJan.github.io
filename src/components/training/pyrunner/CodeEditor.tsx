/**
 * Python 代码编辑器（CodeMirror 6）。
 *
 * ## 它现在长在代码块**里面**
 *
 * 早先是「点改代码 → 代码块下方再出现一个编辑器」，于是同一段代码在页面上
 * 有两份：上面是 shiki 高亮的只读版本，下面是编辑器。两份的字号、行高、
 * 行号列、语法配色全都不一样（暗色下 docstring 甚至会变成暗红），看起来像
 * 另一个文件。
 *
 * 现在由 SnippetBar 用 portal 把它塞进上面那个 `div.language-*`，同时把
 * `<pre>` / 行号列 / 复制按钮藏起来 —— 点「改代码」就是**代码块本身变成可编辑**。
 *
 * 代价是这个组件要自己复刻代码块的几何：字号、行高、左行号列 3rem、
 * 内容留白 1rem/1.25rem —— 见下面的 editorTheme 和 styles.module.css。
 *
 * ## 配色：对齐 shiki（one-light / one-dark）
 *
 * 不再用 `defaultHighlightStyle`（那是给亮色底的，暗色下关键词是深紫、
 * docstring 是暗红）。这里用 `HighlightStyle.define` + CSS 变量，颜色逐个
 * 对着 shiki 在页面上算出来的值取，明暗跟着 `[data-theme]` 换 ——
 * 切进编辑态除了多一个光标，颜色一个都不变。
 *
 * ## 为什么单独拆文件 + 动态 import
 *
 * CodeMirror 6 全家桶（view/state/commands/language/lang-python）加起来
 * 几百 KB。绝大多数读者不会点「改代码」，所以：
 *
 * - 用 `React.lazy(() => import('./CodeEditor'))` 在 SnippetBar 里按需加载，
 *   不点的人一个字节都不下载。
 * - 在这个文件**内部**才 import `@codemirror/*`；SnippetBar 本身不碰它们。
 *
 * （CodeMirror 全部是纯 ESM、无 install 脚本，所以 pnpm 的 build 白名单、
 * CI 的 frozen-lockfile 都不受影响 —— 这也是选它而不是 Monaco 的原因之一。）
 *
 * ## 高度：不封顶
 *
 * 之前给 `.cm-editor` 22rem 上限，于是 60 行的代码切进编辑态会从 1248px
 * 缩成 374px，页面往上跳一截。现在按内容长：静态块多高，编辑器就多高。
 *
 * ## 错误行高亮
 *
 * Pyodide 的 `filename` + 我们登记的 linecache 让 traceback 里带出
 * 「第几行」和那行源码。把行号喂给 CM6，用 Decoration 把出错行标红 ——
 * 这是把「运行」变成「学习」的关键一环：一眼看到自己错在哪一行。
 */

import React, {useEffect, useRef, type ReactNode} from 'react';
import {
  EditorState,
  StateEffect,
  StateField,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  keymap,
  lineNumbers,
  drawSelection,
  rectangularSelection,
  crosshairCursor,
  highlightSpecialChars,
  type DecorationSet,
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
} from '@codemirror/language';
import {tags as t} from '@lezer/highlight';
import {python} from '@codemirror/lang-python';
import {closeBrackets} from '@codemirror/autocomplete';
import styles from './styles.module.css';

interface Props {
  /** 初始代码 */
  value: string;
  /** 出错行号（1 起），会高亮 */
  errorLines: number[];
  onChange?: (value: string) => void;
  /** Cmd/Ctrl+Enter 触发的运行 */
  onRun?: () => void;
  /** Esc：收起编辑器（由外面判断「改过没有」） */
  onClose?: () => void;
  /** 长在代码块里（而不是条子里）—— 挂载后自动聚焦 */
  inPlace?: boolean;
  /**
   * 挂载时的初始高度（px）。给 CM 一个真实高度的盒子，它才量得准行高；
   * 量完（下一帧）就放开成 auto，之后由内容撑开。
   */
  startHeight?: number | null;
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
 * 语法配色：逐个对 shiki 的 one-light / one-dark 在页面上算出来的颜色。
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
  // __name__ 这类 dunder
  {tag: t.special(t.variableName), color: 'var(--sx-special)'},
  {tag: [t.meta, t.annotation], color: 'var(--sx-builtin)'},
  {tag: t.invalid, color: 'var(--sx-red)'},
]);

/**
 * 几何：复刻代码块。
 *
 * 静态块是 `pre { margin-left: 3rem }` + `code { padding: 17px 21.25px 17px 17px }`
 * + `line-height: 1.6`（字号 14.875px）。这里让 CM 的行号列正好 3rem、
 * 内容留白 1rem/1.25rem、行高 1.6 —— 换成编辑态时盒子不会动。
 */
const editorTheme = EditorView.theme({
  '&': {
    color: 'var(--code-c-text)',
    backgroundColor: 'transparent',
  },
  '.cm-content': {
    padding: '1rem 1.25rem 1rem 1rem',
    fontFamily: 'var(--code-font-family, monospace)',
    lineHeight: '1.6',
    caretColor: 'var(--code-c-text)',
  },
  '.cm-gutters': {
    // 底部不留白：内容自己有 1rem，行号列再垫一份会让整块比静态版本高 17px
    padding: '1rem 0 0',
    color: 'var(--code-c-line-number)',
    backgroundColor: 'transparent',
    border: 'none',
    minWidth: '3rem',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 0.6rem 0 0',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'rgba(127,127,127,0.25)',
  },
  '.cm-cursor': {borderLeftColor: 'var(--code-c-text)'},
  '.cm-scroller': {overflow: 'auto'},
});

export default function CodeEditor({
  value,
  errorLines,
  onChange,
  onRun,
  onClose,
  inPlace = false,
  startHeight = null,
}: Props): ReactNode {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onCloseRef = useRef(onClose);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onCloseRef.current = onClose;

  // 只建一次视图；内容/回调的后续变化走 update 监听与外部 dispatch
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
      editorTheme,
      errorLineField,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current?.(update.state.doc.toString());
        }
      }),
      keymap.of([
        {
          key: 'Escape',
          preventDefault: false,
          run: () => {
            const close = onCloseRef.current;
            if (!close) return false;
            close();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          preventDefault: true,
          run: () => {
            onRunRef.current?.();
            return true;
          },
        },
        // 放在 historyKeymap 之后，让 undo/redo 仍走默认栈
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
    ];

    const view = new EditorView({
      state: EditorState.create({doc: value, extensions}),
      parent: hostRef.current,
    });
    viewRef.current = view;

    /*
     * 编辑器是挂进「刚刚被清空的代码块」里的，父级高度在挂载瞬间还是 0，
     * CM 会量到一个过小的视口 —— 表现是只渲染头尾几行、中间留一大块空白
     * （.cm-gap），而且 gap 是按**默认行高 14px** 估的，整块高度也跟着短。
     * 样式表挂上之后（下一帧）再量一次，尺寸变化时也补量。
     */
    const observer = new ResizeObserver(() => view.requestMeasure());
    observer.observe(hostRef.current);
    const host = hostRef.current;
    const raf = requestAnimationFrame(() => {
      /*
       * 补一次「从头到尾铺一遍」。
       *
       * CM 第一次量的时候还没拿到真实行高（它按 14px 估，真实 23.8），
       * 于是只铺前 36 行、剩下的塞进 .cm-gap —— 盒子比静态版本矮、
       * 中间空一段。`requestMeasure()` 不会重算这个估计值；等价于按一次
       * Ctrl+End 再 Ctrl+Home，视口按真实行高重铺，光标仍回到开头。
       * 两个 dispatch 在同一帧里，读者看不到中间那一下。
       */
      const end = view.state.doc.length;
      view.dispatch({selection: {anchor: end}, scrollIntoView: true});
      view.dispatch({selection: {anchor: 0}, scrollIntoView: true});
      // 初始高度只用来让第一次测量有个真实盒子，铺完就交还给内容
      if (host && host.style.height) {
        host.style.height = '';
      }
      view.requestMeasure();
    });

    // 长在代码块里时，点进来就能直接打字
    if (inPlace) {
      view.focus();
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部（如「还原」）改了 value —— 用 replace 覆盖，但不动光标以外的
  useEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }
    const cur = view.state.doc.toString();
    if (cur === value) {
      return;
    }
    view.dispatch({
      changes: {from: 0, to: cur.length, insert: value},
    });
  }, [value]);

  // 行号变化 -> 高亮
  useEffect(() => {
    viewRef.current?.dispatch({effects: setErrorLines.of(errorLines)});
  }, [errorLines]);

  return (
    <div
      ref={hostRef}
      className={inPlace ? styles.editorInPlace : styles.editorHost}
      style={startHeight ? {height: `${startHeight}px`} : undefined}
    />
  );
}
