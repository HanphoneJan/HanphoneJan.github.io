/**
 * 「跑一下」的编排层：把纯函数的驱动生成、Pyodide 执行、结果判定串起来。
 *
 * ## 为什么运行必须串行
 *
 * `py.setStdout({batched})` 是**整个解释器级别**的回调，不是每次调用独立的。
 * 两个代码块同时点运行，输出会互相串台 —— A 的结果里混进 B 的 print。
 * 这里用一条 promise 链把所有运行排队，代价是「点第二个按钮要等第一个跑完」，
 * 而 Python 单线程本来也只能这样。
 */

import {compare, isUsableExpected} from './compare';
import {buildCallDriver, buildDesignDriver} from './driver';
import {
  callTarget,
  nodeParams,
  splitTopLevel,
  splitTopLevelWhitespace,
  type SnippetEntry,
} from './snippet';
import {loadPyodideRuntime, type PyodideRuntime} from './runtime';
import {execPython} from './exec';

/**
 * 与 plugins/py-samples 的 PySample 同构。
 *
 * 重复定义而不是 import：runner 会被动态 import 进单独 chunk，
 * 从这里 import 构建期插件的类型会把整个插件拖进依赖图。
 * 字段必须与那边保持一致。
 */
export interface PySample {
  /** 位置参数，按入口签名顺序 */
  args: string[];
  /** 期望输出（原始文本，可能含省略号等） */
  expected: string;
  /** 期望值是「程序打印的文本」而非返回值 JSON，见插件侧同名注释 */
  textCompare?: boolean;
  /** 题面明说「可以按任意顺序返回」，比较时按多重集，见插件侧同名注释 */
  orderAgnostic?: boolean;
  /** 题面承认「答案不唯一」，比较时只看节点值集合，见插件侧同名注释 */
  multiAnswer?: boolean;
}

export interface StdinSample {
  stdin: string;
  expected: string;
}

/**
 * 与 plugins/py-samples 的 DesignSample 同构。
 *
 * 重复定义的原因同上：runner 是动态 import 的独立 chunk，
 * 不能把构建期插件拖进依赖图。字段必须与插件侧保持一致。
 */
export interface DesignSample {
  /** 操作序列，第一个元素是类名 */
  ops: string[];
  /** 与 ops 一一对应的位置实参（Python 字面量源码） */
  args: string[][];
  /** 期望返回值序列（原始 JSON 文本） */
  expected: string;
}

export type RunMode =
  /** textCompare 的样例按「程序打印的文本」比较，见 PySample.textCompare */
  | {type: 'samples'; samples: PySample[]; textCompare?: boolean}
  | {type: 'manual'; argsText: string}
  | {type: 'stdin'; stdin: string; expected: string}
  /** 设计题：构造一次 + 按顺序调方法（0295 / 0208） */
  | {type: 'design'; samples: DesignSample[]}
  | {type: 'plain'};

export interface SampleRow {
  /** 展示用的调用文本，如 `twoSum([2,7,11,15], 9)` */
  call: string;
  expected: string;
  actual: string;
  verdict: 'pass' | 'fail' | 'error';
  reason?: string;
  /**
   * 判定依据不是返回值，而是**被原地改过的入参**。
   *
   * 力扣有一批题要求原地修改、函数返回 None（0283 moveZeroes 等），
   * 题面的「输出」说的就是改完之后的数组。这种判定要讲清楚，
   * 否则读者会以为我们读错了返回值。
   */
  note?: string;
}

export interface RunOutcome {
  rows: SampleRow[];
  passCount: number;
  total: number;
  stdout: string;
  stderr: string;
  /** 代码本身（定义阶段）就炸了 */
  error: string;
  /** 出错行号，1 起。给编辑器高亮用。 */
  errorLines: number[];
  /** 驱动炸了（极少发生，多半是抽取的样例本身不合法） */
  driverError: string;
  /** stdin / plain 模式的输出 */
  output: string;
}

/** 每次运行用不同的文件名，行号归属才判得准 */
let fileSeq = 0;

let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function emptyOutcome(): RunOutcome {
  return {
    rows: [],
    passCount: 0,
    total: 0,
    stdout: '',
    stderr: '',
    error: '',
    errorLines: [],
    driverError: '',
    output: '',
  };
}

/**
 * 把输入框里那一行变成一组实参。
 *
 * 顺序有讲究：**先补引号，再翻译 JS 记法**。
 *
 * ## 为什么先补引号
 *
 * 入口签名写着 `num_str: str`，读者却在输入框里敲 `1516000`，
 * `literal_eval` 把它变成整数，`num_str[::-1]` 当场 TypeError。报错还指向
 * 读者没改过的那一行，看起来像是「我的解法写错了」—— 其实代码没错，
 * 是输入框没标住类型。
 *
 * 补引号用 `asCallArgument` 而不是 `quoteIfStr`：前者是它的加强版（标注没
 * 写 str、但这段文本根本不是字面量时也补），并且和同一块代码的 stdin 派生
 * 样例用的是同一套判断 —— 读者在框里敲和样例里写同样的话，不该得到不一样的
 * 解释。
 *
 * ## 为什么后翻译
 *
 * 读者是照着题面敲的，而力扣题面写的就是 `[3,9,20,null,null,15,7]`。
 * `literal_eval` 不认 `null`，直接 ValueError。
 *
 * 反过来先翻译的话，str 参数上的 `null` 会变成 `None` 而不是字符串
 * `"null"` —— 标注说了算，不猜长相。
 */
export function manualCase(argsText: string, entry: SnippetEntry): string[] {
  return splitManualArgs(argsText, entry).map((a, i) =>
    toPythonLiteral(asCallArgument(a, entry.annotations[i])),
  );
}

/**
 * 手动输入的实参切分。
 *
 * 常规写法是逗号分隔（`1, 1`），但读者常直接抄题面的 stdin 样例（`1 1`）。
 * 按逗号切只有一段时，再按顶层空白切一次；**只有段数与入口参数个数正好相等
 * 才采用**，否则退回逗号切法（`1 2 3` 仍是单数组实参，不是三个参数）。
 *
 * 这条规则只在手动输入这条路上：样例走 `asCallArgument` 的数组解释不变
 * （ACM 样例 `7 2 1 10` 喂给单参数函数时仍然是数组）。
 */
function splitManualArgs(argsText: string, entry: SnippetEntry): string[] {
  const byComma = splitTopLevel(argsText);
  if (byComma.length > 1 || entry.paramNames.length <= 1) {
    return byComma;
  }
  const bySpace = splitTopLevelWhitespace(argsText);
  return bySpace.length === entry.paramNames.length ? bySpace : byComma;
}

/**
 * 样例实参 -> Python 字面量。**「跑样例」那条路专用**，与 `manualCase` 同一个函数。
 *
 * ## 为什么不能只 `toPythonLiteral`
 *
 * `toPythonLiteral` 只认字面量，而样例里有一批不是字面量的写法：
 *
 * - `HelloNowcoder`（裸单词）—— 牛客题的围栏样例，HJ1/HJ11/HJ85 三篇
 * - `5 -> 3 -> 1`（箭头串）—— shoppee 链表题
 * - `1516000` + `num_str: str` —— 直接翻会变成整数，于是
 *   `'int' object is not subscriptable`
 *
 * 早先 samples 分支只调 `toPythonLiteral`，于是这些样例在**页面上**全部报
 * `ValueError: malformed node or string`（读者看到的是「你的解法写错了」），
 * 而录制器那边走 `asCallArgument` 跑得好好的 —— 两边口径不一致。
 *
 * 现在两边同一个函数，`scripts/check-run-bar.ts` 逐题端到端盯着这条路径。
 */
export function sampleCase(args: string[], entry: SnippetEntry): string[] {
  return args.map((a, i) =>
    toPythonLiteral(asCallArgument(a, entry.annotations[i])),
  );
}

/**
 * 是不是「哑节点 + 原地删链表」的写法。
 *
 * 0019 的标准解法是 `dummy = ListNode(0, head)` 起步、最后 `return dummy.next`。
 * 输入 `[1]`、删第 1 个节点时它返回 None —— 意思是「链表空了」，
 * 而 head 这个对象本身没被改动（只是没人引用了）。
 * 不区分的话会把删空的结果还原成原链表 `[1]`，判出一个与代码对错无关的 ✗。
 */
export function usesDummyHead(code: string): boolean {
  return (
    /\bdummy\b\s*=/.test(code) && /return\s+[\w.]*\.next\b/.test(code)
  );
}

/** 驱动返回的每一项：要么有值 v，要么有 traceback e */
function parseDriverRows(value: unknown): Array<{v?: string; e?: string; m?: boolean}> {
  if (typeof value !== 'string') {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? (parsed as Array<{v?: string; e?: string; m?: boolean}>)
      : [];
  } catch {
    return [];
  }
}

/**
 * 一条设计题样例在结果卡片里的标题。
 *
 * 操作序列可能很长（0295 有 6 步、0146 可能十几步），只展示前三个调用，
 * 免得把结果行撑到屏幕外；步数更多时用省略号收尾。类名始终保留 ——
 * 读者一眼能看出跑的是哪组。
 */
function designCallLabel(sample: DesignSample): string {
  const steps = sample.ops.slice(1).map((op, i) => {
    const args = sample.args[i + 1] ?? [];
    return `${op}(${args.join(', ')})`;
  });
  const preview = steps.slice(0, 3).join(' → ');
  const more = steps.length > 3 ? ' → …' : '';
  return (
    `设计题操作序列：${sample.ops[0]}()` +
    (preview ? ` → ${preview}${more}` : '')
  );
}

/**
 * 把设计题驱动的返回值逐条判成 SampleRow。
 *
 * 一条 design 样例产出一行 —— 驱动返回的是**整条操作序列**的返回值列表，
 * 与 `expected` 一比到底，不拆成「每个方法一行」（那会把 6 步的题撑成 6 行，
 * 而且中间某步错了也说不清是第几步）。
 */
export function designRows(
  samples: DesignSample[],
  value: unknown,
  driverError: string,
): SampleRow[] {
  const parsed = parseDriverRows(value);
  return samples.map((sample, i) => {
    const call = designCallLabel(sample);
    const item = parsed[i];
    if (!item) {
      return {
        call,
        expected: sample.expected,
        actual: '（没有返回结果）',
        verdict: 'error' as const,
        reason: driverError || '驱动没有产出这一条的结果',
      };
    }
    if (item.e !== undefined) {
      return {
        call,
        expected: sample.expected,
        actual: item.e.trim().split('\n').slice(-1)[0] ?? '',
        verdict: 'error' as const,
        reason: item.e.trim(),
      };
    }
    const ok = compare(item.v ?? '', sample.expected);
    return {
      call,
      expected: sample.expected,
      actual: item.v ?? '（没有返回值）',
      verdict: (ok.ok ? 'pass' : 'fail') as 'pass' | 'fail',
      reason: ok.reason,
    };
  });
}

export async function runSnippet(opts: {
  code: string;
  entry: SnippetEntry | null;
  mode: RunMode;
  indexUrl: string;
  /** 区分「正在下载运行时」和「正在跑代码」，好让按钮给出不同反馈 */
  onPhase?: (phase: 'loading' | 'running') => void;
}): Promise<RunOutcome> {
  const {code, entry, mode, indexUrl, onPhase} = opts;

  let py: PyodideRuntime | null = null;
  return serialize(async () => {
    const outcome = emptyOutcome();
    try {
      onPhase?.('loading');
      py = await loadPyodideRuntime({indexUrl});
      onPhase?.('running');

      const target = entry ? callTarget(entry) : null;
      const filename = `snippet-${++fileSeq}.py`;

      let cases: string[][] | null = null;
      let stdin = '';
      if (mode.type === 'samples' && target) {
        // 样例抄自力扣题面，是 JavaScript 记法（null / [1,2]），要先翻译；
        // 而裸单词 / 箭头串这类写法还得靠 `asCallArgument` 补引号或还原成数组
        cases = mode.samples.map((s) => sampleCase(s.args, entry!));
      } else if (mode.type === 'manual' && target) {
        cases = [manualCase(mode.argsText, entry!)];
      } else if (mode.type === 'stdin') {
        stdin = mode.stdin;
      }

      const driver =
        mode.type === 'design'
          ? buildDesignDriver(mode.samples)
          : cases && target
            ? buildCallDriver(
                cases,
                target,
                nodeParams(entry!, code),
                mode.type === 'samples' ? mode.textCompare : false,
                usesDummyHead(code),
                mode.type === 'manual',
              )
            : undefined;
      const result = await execPython(py, {
        code,
        filename,
        stdin,
        asMain: mode.type === 'stdin',
        driver,
      });

      outcome.stdout = result.stdout;
      outcome.stderr = result.stderr;
      outcome.error = result.error;
      outcome.errorLines = result.errorLines;
      outcome.driverError = result.driverError;

      if (result.error) {
        // 定义阶段就炸了，样例无从谈起
        return outcome;
      }

      if (mode.type === 'stdin') {
        const actual = result.stdout.trim();
        // 自己填的输入没有期望值可比 —— 此时**不能**把空串交给 compare：
        // Number('') 是 0，`compare('51', '')` 会给出「数值不符：期望 0」。
        // 那是纯粹由「空期望值」造出来的假失败。
        const ok = mode.expected ? compare(actual, mode.expected) : {ok: true};
        outcome.rows = [
          {
            call: '（喂给 stdin 的输入）',
            expected: mode.expected,
            actual: actual || '（无输出）',
            verdict: ok.ok ? 'pass' : 'fail',
            reason: ok.reason,
          },
        ];
        outcome.output = result.stdout;
      } else if (mode.type === 'design') {
        outcome.rows = designRows(mode.samples, result.value, result.driverError);
      } else if (cases && target) {
        const parsed = parseDriverRows(result.value);
        const samples = mode.type === 'samples' ? mode.samples : [];
        outcome.rows = cases.map((args, i) => {
          const call = `${target.display}(${args.join(', ')})`;
          const expected =
            mode.type === 'samples' ? (mode.samples[i]?.expected ?? '') : '';
          const item = parsed[i];

          if (!item) {
            return {
              call,
              expected,
              actual: '（没有返回结果）',
              verdict: 'error' as const,
              reason: '驱动没有产出这一条的结果',
            };
          }
          if (item.e !== undefined) {
            return {
              call,
              expected,
              actual: item.e.trim().split('\n').slice(-1)[0] ?? '',
              verdict: 'error' as const,
              reason: item.e.trim(),
            };
          }
          const note = item.m
            ? '函数返回 None，这道题要求原地修改入参 —— 下面是改完之后的入参'
            : undefined;
          // 手动模式没有期望值可判，只把输出摆出来
          if (mode.type === 'manual') {
            return {
              call,
              expected: '',
              actual: item.v ?? '（没有返回值）',
              verdict: 'pass' as const,
              note,
            };
          }
          const ok = compare(item.v ?? '', expected, {
            orderAgnostic: mode.type === 'samples' && samples[i]?.orderAgnostic,
            multiAnswer: mode.type === 'samples' && samples[i]?.multiAnswer,
          });
          return {
            call,
            expected,
            actual: item.v ?? '（没有返回值）',
            verdict: (ok.ok ? 'pass' : 'fail') as 'pass' | 'fail',
            reason: ok.reason,
            note,
          };
        });
      } else if (mode.type === 'plain') {
        outcome.output = result.stdout;
      }

      outcome.passCount = outcome.rows.filter((r) => r.verdict === 'pass').length;
      outcome.total = outcome.rows.length;
      return outcome;
    } catch (e) {
      outcome.error = outcome.error || String((e as Error)?.message ?? e);
      return outcome;
    }
  });
}

/**
 * 把题解样例里的 JS 字面量换成 Python 的。
 *
 * ## 为什么必须换
 *
 * 题解的示例是从力扣题面抄的，力扣用的是 **JavaScript** 记法：
 *
 *     输入：root = [3,9,20,null,null,15,7]
 *
 * `literal_eval` 不认 `null`，直接抛 `ValueError: malformed node`。于是一棵树题
 * 的每组样例都判失败，读者看到的却是「我的代码错了」—— 他没错，
 * 错的是我们没把题面的记法翻译过来。（实测 0102/0104/0114/0124/0230 等 16 条）
 *
 * 只换 `null` 与 `true`/`false` 这些**唯一确定不会歧义**的记法，
 * 不做通用改写 —— 见 `fixNull` 的注释。
 */
export function toPythonLiteral(raw: string): string {
  // 先按顶层切分，避免把字符串里的 "null" 也换掉
  return splitTopLevel(raw).map(fixNull).join(', ');
}

/** 只替换裸的 null / true / false，即不在引号里的那些 */
function fixNull(arg: string): string {
  let out = '';
  let i = 0;
  const t = arg;
  while (i < t.length) {
    const ch = t[i];
    if (ch === '"' || ch === "'") {
      // 原样抄完整个字符串
      let j = i + 1;
      while (j < t.length && t[j] !== ch) {
        if (t[j] === '\\') {
          j++;
        }
        j++;
      }
      out += t.slice(i, Math.min(j + 1, t.length));
      i = j + 1;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < t.length && /[A-Za-z0-9_]/.test(t[j])) {
        j++;
      }
      const word = t.slice(i, j);
      if (word === 'null') {
        out += 'None';
      } else {
        // true / false 在 Python 里恰好同名同义，其它标识符原样保留
        out += word;
      }
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/**
 * 把 stdin 样例的一行变成调用实参。
 *
 * 与 `quoteIfStr` 的区别：那套只认「标注明确写了 str」，用于**手动输入**
 * （用户自己敲的，标注是唯一线索）。这里处理的是**样例文本**，线索更多：
 *
 * 1. 标注写了 str → 加引号
 * 2. 标注写了 list / int / float / dict 之类 → 原样传（那是数组/数字样例）
 * 3. 没有标注 → **看这段文本本身能不能当 Python 字面量解析**：
 *    - `HelloNowcoder` 解析不了 → 它本来就是一段文本，加引号
 *    - `5` / `[1,2]` 能解析 → 原样传
 *
 * ## 为什么必须有第 3 条
 *
 * 题解「解题思路」小节里那些纯函数定义大多**不带类型标注**（只有
 * `def last_word_split(line)` 这种）。只认标注的话，
 * `last_word_split(HelloNowcoder)` 会报 `ValueError: malformed node or string`
 * —— 一个与代码对错无关的红字。
 */
export function asCallArgument(text: string, annotation?: string): string {
  // 「命名实参」形态：shoppee 的 `**输入：**` 围栏块里写的是
  // `grid = [[0, 0, 0], [0, 0, 0]]` —— 那是**调用**的样子，不是真的 stdin。
  // 不去掉 `grid = ` 的话 literal_eval 直接 SyntaxError。
  //
  // 只在「去掉之后整个文本就是一个值」时才剥：像 `a, b = 1, 2` 这种
  // 真的多变量赋值剥掉就毁了，宁可原样传（顶多判个失败，也不会算错）。
  const eq = text.indexOf('=');
  if (eq > 0 && !/[=!<>+\-*/%&|^]/.test(text[eq - 1] ?? '')) {
    const key = text.slice(0, eq).trim();
    const rest = text.slice(eq + 1).trim();
    if (/^[A-Za-z_]\w*$/.test(key) && rest && !rest.includes('\n')) {
      text = rest;
    }
  }

  const t = text.trim();

  /**
   * 「箭头串」也是数组：shoppee 的链表题样例写成 `5 -> 3 -> 1`。
   *
   * 不认的话它既不是字面量也不是空格分隔的数字，会被加上引号变成
   * 字符串 `"5 -> 3 -> 1"`，入口拿到之后 `.val` 直接 AttributeError ——
   * 而题面给的明明是一条链表。
   *
   * **必须排在类型标注的判断之前**：签名是 `Optional[ListNode]`，
   * `/^\w+\[/` 会命中并「样例本身就是字面量，别动」直接原样返回，
   * 于是这段转换永远轮不到（实测 `asCallArgument('5 -> 3 -> 1',
   * 'Optional[ListNode]')` 原样返回，literal_eval 报
   * `SyntaxError: invalid syntax`）。结构上的重写不该由类型决定。
   */
  if (isArrowList(t)) {
    return `[${t.split(/\s*->\s*/).join(', ')}]`;
  }

  const ann = (annotation ?? '').trim().toLowerCase();
  if (ann) {
    if (/\bstr\b/.test(ann)) {
      return quoteIfStr(text, ann);
    }
    // 明确是数组/数字/布尔，样例本身就是字面量，别动
    if (
      /\b(list|tuple|dict|set|int|float|bool|complex)\b/.test(ann) ||
      /^\w+\[/.test(ann)
    ) {
      return text.trim();
    }
  }

  // 「空格分隔的一串数字」是数组参数，不是字符串。
  //
  // ACM 题的样例天然是 stdin 形态：`7 2 1 10`。而入口签名常常不带标注
  // （`def can_reach_24(nums)`），按「不是字面量就加引号」的旧规则会得到
  // `"7 2 1 10"` —— 于是 `nums[i] - nums[j]` 变成字符串减法，TypeError。
  //
  // 判据收紧到「每一段都是数字」：`Hello World`、`a b c` 不受影响，
  // 而 `1 2 3` 这种网格/矩阵的单行写法也能正确还原成数组。
  if (/^-?\d+(?:\.\d+)?(?:[ \t]+-?\d+(?:\.\d+)?)*$/.test(t)) {
    const items = t.split(/[ \t]+/);
    return items.length === 1 ? items[0] : `[${items.join(', ')}]`;
  }

  // 已经是字面量（数字 / 数组 / 字典 / None / True）或带引号的，就原样传
  if (isPythonLiteral(t)) {
    return t;
  }
  // 加引号时用**原文**而不是 trim 过的：样例里的前导空格是有意义的
  // （HJ1 的 `   fly me   to   the moon` 就是靠 strip 处理它的）。
  // 这里不复用 quoteIfStr —— 它会 trim，而我们要保留首尾空白。
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function isPythonLiteral(t: string): boolean {
  if (t.length === 0) {
    return false;
  }
  if (/^(?:[frbu]{0,2})["']/.test(t)) {
    return true;
  }
  if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?[jJ]?$/.test(t)) {
    return true;
  }
  if (/^(None|True|False)\b/.test(t)) {
    return true;
  }
  if (/^[[{(]/.test(t)) {
    try {
      // eslint-disable-next-line no-new-func
      new Function(`return (${t.replace(/null/g, 'None')});`);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * 这是不是「操作脚本」样例 —— class-API 设计题的那种。
 *
 * 力扣的 0146 LRU / 0155 最小栈 / 0208 前缀树 / 0295 中位数，题面样例
 * 不是一次调用，而是**构造一次 + 挨个调方法**的序列：
 *
 * ```
 * 输入：["MinStack","push","push","getMin","pop"]
 * 输出：[null,null,null,-3,null]
 * ```
 *
 * 抽出来是「一个实参、那个实参是一串方法名」。运行条**不能**把它当调用跑 ——
 * `push(["MinStack","push",...])` 必然报错，而报错的 ✗ 会挂在**正确**的题解下面。
 *
 * 录制器能处理（`recorder/script.ts` 的 `parseScriptSample` 单独一条路），
 * 所以过滤放在这里 —— `usableSamples` 是运行条与录制器**共用的**那一层，
 * 而录制器的脚本路径不经过它。
 *
 * 判据四条，缺一不可（少一条就会误伤正常样例）：
 * 1. 恰好一个实参（多参数的那是真的调用）
 * 2. 实参能 JSON.parse 成数组
 * 3. 数组的**首元素是大写开头的字符串**（类名）
 * 4. 期望值也是数组（脚本的返回值天然是一个列表）
 */
export function isScriptSample(s: PySample): boolean {
  if (s.args.length !== 1) {
    return false;
  }
  let ops: unknown;
  try {
    ops = JSON.parse(s.args[0]);
  } catch {
    return false;
  }
  if (!Array.isArray(ops) || ops.length < 2 || typeof ops[0] !== 'string') {
    return false;
  }
  if (!/^[A-Z]/.test(ops[0])) {
    return false;
  }
  try {
    return Array.isArray(JSON.parse(s.expected));
  } catch {
    return false;
  }
}

/** 只保留期望值可判定的样例；省略号的样例（「[0,1,2,...]」）没法比 */
export function usableSamples(samples: PySample[]): PySample[] {
  return samples.filter(
    (s) =>
      (isUsableExpected(s.expected) || isArrowList(s.expected)) &&
      s.args.length > 0 &&
      !s.args.some(isPlaceholderArg) &&
      !isScriptSample(s),
  );
}

/**
 * 「(空)」这种占位实参。
 *
 * shoppee 合并降序链路的第三组样例是 `l1: (空)`，意思当然是「空链表」。
 * 但我们不知道每个形参该还原成什么：`MergeList(l1, l2)` 要的是 `[]`，
 * 别的入口可能要是 `""` 或 `None`。猜错的后果是页面上给出一个必然报错的
 * 样例（`TypeError: 'str' object is not iterable`），而那个 ✗ 挂在**正确**
 * 的题解下面 —— 比少一组样例糟得多。
 *
 * 所以整组丢掉：判不了就不给，题面里的说明文字还在。
 */
function isPlaceholderArg(raw: string): boolean {
  const t = raw.trim();
  return /^[（(【\[]?\s*空\s*[)）】\]]?$/.test(t) || /^(空|无|none|nil)$/i.test(t);
}

/**
 * 「箭头串」也是可判定的期望值。
 *
 * shoppee 的链表题把答案写成 `1 -> 2 -> 3 -> 4 -> 5`（输入侧同样是
 * `l1: 5 -> 3 -> 1`）。`isUsableExpected` 只认字面量，于是这几条样例
 * 被判「不可用」整组丢掉 —— 页面退化成手动输参数，录制直接 no-sample。
 *
 * 判成可用的依据是 `asCallArgument` 能把它还原成列表，
 * 所以这里用同一条正则，两边不会分叉。
 */
export function isArrowList(t: string): boolean {
  return /^-?\d+(?:\.\d+)?(?:\s*->\s*-?\d+(?:\.\d+)?)+$/.test(t.trim());
}

/**
 * 标注说是 str、而用户没加引号时替他补上。
 *
 * 触发场景很具体：入口签名写着 `num_str: str`，读者在输入框里敲 `1516000`，
 * literal_eval 把它变成整数，`num_str[::-1]` 当场 TypeError。报错还指向
 * 读者没改过的那一行，看起来像是「我的解法写错了」。
 *
 * **只依据类型标注**，不猜输入长得像不像。所以 `1516000`（数字但标注是 str）
 * 照样补引号 —— 那正是要修的场景。
 *
 * 已经带引号或前缀（`"a"` / `f"a"` / `r"a"`）的、以及带括号的复合字面量
 * （`[1,2]`、`{...}`）一律不动：那些用户显然知道自己在写表达式。
 */
export function quoteIfStr(arg: string, annotation?: string): string {
  if (!annotation || !/\bstr\b/.test(annotation)) {
    return arg;
  }
  const t = arg.trim();
  if (t.length === 0) {
    return arg;
  }
  if (/^(?:[frbu]{0,2})["']/.test(t)) {
    return arg;
  }
  if (/^[[({]/.test(t)) {
    return arg;
  }
  return `"${t.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}