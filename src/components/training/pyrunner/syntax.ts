/**
 * Python 语法诊断与「按词着色」的纯函数。
 *
 * ## 为什么不是「再装一个 linter」
 *
 * `@lezer/python` 已经为了高亮把源码解析成一棵带错误节点的语法树
 * （`⚠`），`syntaxTree(state)` 就是它。这里只做两件事：
 *
 * 1. 把 `⚠` 节点翻译成 CM6 的 `Diagnostic`（红线 + hover 文案）；
 * 2. 找出 lezer 没有打标签、但 shiki 会着色的词（内建函数、函数参数、self），
 *    交给 CodeEditor 用 mark 装饰染色。
 *
 * 两者都不需要 DOM，也不加载 Pyodide —— 敲 `def f(:` 时就能标出来，
 * 而不是等到点「运行」拿到 traceback。
 *
 * ## 零宽错误
 *
 * lezer 的错误节点大多是 `[pos, pos]`（缺东西的位置，而不是某个 token）。
 * CM6 不会给零长度范围画波浪线，所以要映射成所在行的一个字符；行尾错误
 * 往前借一个字符，空行则借前一个字符。范围必须始终 `from < to`。
 */

import type {EditorState} from '@codemirror/state';
import {syntaxTree} from '@codemirror/language';
import type {Diagnostic} from '@codemirror/lint';

/** shiki 的 Python 语法里按 `support.function` 着青色的内建名字 */
export const BUILTIN_NAMES: ReadonlySet<string> = new Set([
  'abs',
  'aiter',
  'all',
  'anext',
  'any',
  'ascii',
  'bin',
  'bool',
  'breakpoint',
  'bytearray',
  'bytes',
  'callable',
  'chr',
  'classmethod',
  'compile',
  'complex',
  'delattr',
  'dict',
  'dir',
  'divmod',
  'enumerate',
  'eval',
  'exec',
  'exit',
  'filter',
  'float',
  'format',
  'frozenset',
  'getattr',
  'globals',
  'hasattr',
  'hash',
  'help',
  'hex',
  'id',
  'input',
  'int',
  'isinstance',
  'issubclass',
  'iter',
  'len',
  'license',
  'list',
  'locals',
  'map',
  'max',
  'memoryview',
  'min',
  'next',
  'object',
  'oct',
  'open',
  'ord',
  'pow',
  'print',
  'property',
  'quit',
  'range',
  'repr',
  'reversed',
  'round',
  'set',
  'setattr',
  'slice',
  'sorted',
  'staticmethod',
  'str',
  'sum',
  'super',
  'tuple',
  'type',
  'vars',
  'zip',
]);

/**
 * 内建异常类。shiki 把它们按「类」染成黄色，而不是内建函数的青色；
 * 混进 BUILTIN_NAMES 会让 `raise ValueError` 在编辑态突然变青。
 */
export const EXCEPTION_NAMES: ReadonlySet<string> = new Set([
  'ArithmeticError',
  'AssertionError',
  'AttributeError',
  'BaseException',
  'BaseExceptionGroup',
  'BlockingIOError',
  'BrokenPipeError',
  'BufferError',
  'BytesWarning',
  'ChildProcessError',
  'ConnectionAbortedError',
  'ConnectionError',
  'ConnectionRefusedError',
  'ConnectionResetError',
  'DeprecationWarning',
  'EOFError',
  'EncodingWarning',
  'EnvironmentError',
  'Exception',
  'ExceptionGroup',
  'FileExistsError',
  'FileNotFoundError',
  'FloatingPointError',
  'FutureWarning',
  'GeneratorExit',
  'IOError',
  'ImportError',
  'ImportWarning',
  'IndentationError',
  'IndexError',
  'InterruptedError',
  'IsADirectoryError',
  'KeyError',
  'KeyboardInterrupt',
  'LookupError',
  'MemoryError',
  'ModuleNotFoundError',
  'NameError',
  'NotADirectoryError',
  'NotImplementedError',
  'OSError',
  'OverflowError',
  'PendingDeprecationWarning',
  'PermissionError',
  'ProcessLookupError',
  'RecursionError',
  'ReferenceError',
  'ResourceWarning',
  'RuntimeError',
  'RuntimeWarning',
  'StopAsyncIteration',
  'StopIteration',
  'SyntaxError',
  'SyntaxWarning',
  'SystemError',
  'SystemExit',
  'TabError',
  'TimeoutError',
  'TypeError',
  'UnboundLocalError',
  'UnicodeDecodeError',
  'UnicodeEncodeError',
  'UnicodeError',
  'UnicodeTranslateError',
  'UnicodeWarning',
  'UserWarning',
  'ValueError',
  'Warning',
  'ZeroDivisionError',
]);

/** `self` / `cls`：one-dark-pro 给它们单独的黄色，和参数色不同 */
export const SELF_NAMES: ReadonlySet<string> = new Set(['self', 'cls']);

export type ColorKind = 'builtin' | 'param' | 'self' | 'exception';

export interface ColorToken {
  from: number;
  to: number;
  kind: ColorKind;
}

/**
 * 找出需要按词染色的标识符。
 *
 * 规则与 shiki one-light / one-dark-pro 在页面上算出来的结果对齐：
 *
 * - `ParamList` 的直接 `VariableName` 子节点是函数参数（`variable.parameter`），
 *   橙/棕色；`self`/`cls` 单独一种；
 * - 其余 `self`/`cls` 也按 self 色（`self.attr` 里的 `self`）；
 * - 内建函数/类型青色；
 * - 内建异常类按类色。
 *
 * 参数名只标记**签名里那一个**，函数体里的使用保持正文色 —— 与 TextMate
 * 的 `variable.parameter` 作用域一致，也避免把整个函数体染成一片橙。
 */
export function collectColorTokens(state: EditorState): ColorToken[] {
  const doc = state.doc;
  const tokens: ColorToken[] = [];
  const seen = new Set<string>();

  const push = (from: number, to: number, kind: ColorKind) => {
    if (to <= from) return;
    const key = `${from}:${to}`;
    if (seen.has(key)) return;
    seen.add(key);
    tokens.push({from, to, kind});
  };

  syntaxTree(state).iterate({
    enter(node) {
      if (node.name !== 'VariableName') return;
      const text = doc.sliceString(node.from, node.to);
      const parent = node.node.parent;

      if (parent?.name === 'ParamList') {
        push(
          node.from,
          node.to,
          SELF_NAMES.has(text) ? 'self' : 'param',
        );
        return;
      }

      if (SELF_NAMES.has(text)) {
        push(node.from, node.to, 'self');
        return;
      }

      if (BUILTIN_NAMES.has(text)) {
        push(node.from, node.to, 'builtin');
        return;
      }

      if (EXCEPTION_NAMES.has(text)) {
        push(node.from, node.to, 'exception');
      }
    },
  });

  return tokens;
}

/** 错误节点 -> CM6 诊断 */
export function collectSyntaxDiagnostics(state: EditorState): Diagnostic[] {
  const doc = state.doc;
  if (doc.length === 0) return [];

  const diagnostics: Diagnostic[] = [];
  const seen = new Set<string>();

  const push = (from: number, to: number, message: string) => {
    if (diagnostics.length >= 20) return;
    if (to <= from) return;
    const key = `${from}:${to}`;
    if (seen.has(key)) return;
    seen.add(key);
    diagnostics.push({from, to, severity: 'error', message});
  };

  syntaxTree(state).iterate({
    enter(node) {
      if (!node.type.isError) return;
      const range = usableRange(state, node.from, node.to);
      if (!range) return;
      push(range.from, range.to, explainError(state, node.from));
    },
  });

  // lezer 不把「行尾未闭合的单引号」当错误（`x = "abc`），但它确实是 SyntaxError，
  // 单独补一层很轻的扫描。
  for (const d of collectUnclosedStrings(state)) {
    push(d.from, d.to, d.message);
  }

  return diagnostics;
}

/**
 * 行内未闭合字符串。
 *
 * lezer 的 Python 语法允许字符串在行尾结束（它不报 `x = "abc`），但真实
 * Python 会抛 SyntaxError。这里只做「引号有没有成对」的扫描：跳过注释、
 * 处理反斜杠转义与三引号跨行；宁可漏报，不误报合法代码（比如多行 docstring）。
 */
function collectUnclosedStrings(state: EditorState): Diagnostic[] {
  const doc = state.doc;
  const diagnostics: Diagnostic[] = [];
  let triple: string | null = null;
  let tripleFrom = 0;

  for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
    const line = doc.line(lineNo);
    const text = line.text;
    let i = 0;

    if (triple) {
      const close = text.indexOf(triple);
      if (close === -1) continue;
      triple = null;
      i = close + 3;
    }

    while (i < text.length) {
      const ch = text[i];

      if (ch === '#') break;
      if (ch === '\\') {
        i += 2;
        continue;
      }

      if (ch !== '"' && ch !== "'") {
        i += 1;
        continue;
      }

      const three = ch.repeat(3);
      if (text.startsWith(three, i)) {
        const close = text.indexOf(three, i + 3);
        if (close === -1) {
          triple = three;
          tripleFrom = line.from + i;
          break;
        }
        i = close + 3;
        continue;
      }

      let j = i + 1;
      let closed = false;
      while (j < text.length) {
        if (text[j] === '\\') {
          j += 2;
          continue;
        }
        if (text[j] === ch) {
          closed = true;
          break;
        }
        j += 1;
      }
      if (!closed) {
        diagnostics.push({
          from: line.from + i,
          to: Math.min(line.from + i + 1, doc.length),
          severity: 'error',
          message: '字符串没有闭合',
        });
        break;
      }
      i = j + 1;
    }
  }

  if (triple) {
    const from = Math.max(0, Math.min(tripleFrom, doc.length - 1));
    diagnostics.push({
      from,
      to: Math.min(from + 1, doc.length),
      severity: 'error',
      message: '三引号字符串没有闭合',
    });
  }

  return diagnostics;
}

/**
 * 把错误位置映射成能画波浪线的非空范围。
 *
 * 行尾的错误（`x =`）往前借一个字符，让 `=` 被标出来；空行则借前一个字符。
 * 文档开头没有可借的字符时，标第一个字符。
 */
function usableRange(
  state: EditorState,
  from: number,
  to: number,
): {from: number; to: number} | null {
  const doc = state.doc;
  const length = doc.length;
  if (length === 0) return null;

  if (to > from) {
    return {from: Math.max(0, from), to: Math.min(to, length)};
  }

  const pos = Math.max(0, Math.min(from, length));
  const line = doc.lineAt(pos);

  if (line.from < line.to) {
    const start = Math.min(pos, line.to - 1);
    return {from: start, to: start + 1};
  }

  if (pos > 0) {
    return {from: pos - 1, to: pos};
  }

  return {from: 0, to: Math.min(1, length)};
}

/** 给红线下的一句话说明。lezer 的 `⚠` 没有 message，只能按上下文猜。 */
function explainError(state: EditorState, pos: number): string {
  const doc = state.doc;
  const safe = Math.max(0, Math.min(pos, doc.length));
  const line = doc.lineAt(safe);
  const before = doc.sliceString(Math.max(0, safe - 30), safe);

  if (/[[({]\s*$/.test(before)) return '括号里还缺内容';
  if (/\b(?:def|class)\b[^:]*$/.test(line.text)) {
    return '函数/类定义还缺冒号';
  }
  if (/:\s*$/.test(before)) return '冒号后还缺缩进的代码块';
  if (/["'][^"']*$/.test(before) && /["']/.test(line.text)) {
    return '字符串没有闭合';
  }

  return '语法不完整';
}
