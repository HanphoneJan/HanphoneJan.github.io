/**
 * ⚠️ 迁移到 VuePress 后，本文件的**默认导出（Docusaurus 插件）已不再被调用**。
 * 现在被使用的是具名导出的纯函数：`pythonBlock` / `section` /
 * `extractSignature` / `extractDocSamples` / `extractDocStdinSamples` /
 * `crossCheckEntryName`，以及几个类型。
 * 真正的构建期接线在 `.vuepress/data/training-data.ts`。
 * 保留默认导出只是为了避免大改历史文件；将来可以整体搬进 `.vuepress/data/`。
 */

import fs from 'fs';
import path from 'path';
// 迁移到 VuePress 后，这些文件只作为**纯数据 / 抽取函数**的宿主，
// 默认导出的 Docusaurus 插件已经不再使用。这里用最小本地类型，
// 避免为了几个类型继续依赖已删除的 @docusaurus/types。
type LoadContext = { siteDir: string };
// 默认导出的插件已不再被任何构建流程调用；这里只需要类型能编译通过。
type Plugin<T> = any;

/**
 * 抽取题解里的可运行代码与测试样例，供浏览器内的 Pyodide 使用。
 *
 * ## 为什么必须在构建期抽
 *
 * md 会被编译进 HTML，运行时拿不到原始 markdown 字符串 —— 客户端
 * 无法从 DOM 里可靠地还原代码块和样例。所以这里在构建期把
 * 「代码 + 样例」抽成结构化数据放进 globalData。
 *
 * 注意：**代码本身不在这里抽**。代码块由 `@theme/CodeBlock/Layout`
 * 这个官方接缝直接交给运行条（见 SnippetBar），拿的是 `metadata.code`。
 * 这里只抽「按 md 算出来的东西」：完整代码实现（用来定入口）+ 两类样例。
 *
 * ## 抽了什么
 *
 * 1. `## 完整代码实现` 小节里的 ```python 代码块（用于确定入口签名与
 *    判断这篇值不值得挂运行条）
 * 2. 入口签名：`Solution` 类里第一个 `def xxx(self, ...)`；牛客题没有类，
 *    退化成顶层 `def xxx(...)`
 * 3. `## 示例` 小节里的三种样例写法：
 *    - 「输入：nums = [2,7], target = 9」+「输出：[0,1]」→ `samples`（直接调函数）
 *    - 「**输入：**」+ 围栏块 +「**输出：**」+ 围栏块 → `stdinSamples`
 *      （牛客题的 stdin/stdout 形态）
 *    - 「输入：["MedianFinder", …] / [[], …]」+「输出：[null, …]」→
 *      `designSamples`（设计题的「构造 + 挨个调方法」操作序列）
 *
 * ## 样例抽取不完整是预期内的
 *
 * 126 篇里约 60 篇的示例是散文或表格（例如「以 x = 12321 为例，使用…」），
 * 机械解析不出来。这些篇目 `samples` 为空数组，UI 会退化成
 * 「手动输入参数」模式 —— 不硬猜，避免抽错参数顺序导致误判。
 */

export interface PySample {
  /** 位置参数，按函数签名顺序 */
  args: string[];
  /** 期望输出（原始文本，可能含省略号等） */
  expected: string;
  /**
   * 期望值是不是「程序打印出来的文本」而不是「返回值的 JSON 表示」。
   *
   * 力扣题的 `输出：[0,1]` 是返回值本身，所以用 JSON 序列化后比较。
   * 而从 stdin 样例推出来的调用样例（牛客/ACM 题）期望的是 stdout：
   * 同一个 `0`，函数返回的是字符串 "0"、程序打印出来是 `0`。
   * 按 JSON 比会判成不一致 —— 代码其实是对的。
   * 这种样例改用 str() 序列化，和程序真正会打印的东西对齐。
   */
  textCompare?: boolean;
  /**
   * 题面明说「可以按任意顺序返回」，比较时按多重集而不是按序。
   *
   * 0049 的期望值 `[["bat"],["nat","tan"],["ate","eat","tea"]]` 与
   * 按字典序分组的实现给出的顺序不同，但元素集合一模一样 ——
   * 力扣的评测也是按「集合相同」算过的。只在题面写了这句话时才放宽，
   * 否则 0056 那种「区间必须有序」的题会漏判。
   */
  orderAgnostic?: boolean;
  /**
   * 题面/示例承认「答案不唯一」，比较时只看**节点值的集合**。
   *
   * 0108 的示例写着「[0,-10,5,null,-3,null,9] 也将被视为正确答案」，
   * 而按中序建出来的树几乎必然与示例那棵形状不同。按形状比必然判失败，
   * 判出来的 ✗ 与代码对错无关。
   *
   * 代价是比形状松：值集合相同但形状不对也算过。只在题面自己这么说了的时候用。
   */
  multiAnswer?: boolean;
}

export interface StdinSample {
  /** 原样喂给 sys.stdin 的文本 */
  stdin: string;
  /** 期望打印到 stdout 的文本 */
  expected: string;
}

/**
 * 设计题的「操作序列」样例（class-API 题）。
 *
 * 力扣有一批题要你实现一个类，题面的样例不是一次调用，而是
 *
 * ```
 * 输入：["MedianFinder", "addNum", "addNum", "findMedian"]
 *      [[], [1], [2], []]
 * 输出：[null, null, null, 1.5]
 * ```
 *
 * 这里把三行分别存成 ops / args / expected：
 * - `ops[0]` 是类名，`args[0]` 是构造参数；
 * - 之后每个 op 调一次同名方法，`null` 表示那次调用没有返回值。
 *
 * `args` 的元素已经是 **Python 字面量源码**（`null` 翻成 `None`），
 * 与 `PySample.args` 的叫法一致，驱动里直接 `literal_eval`。
 */
export interface DesignSample {
  /** 操作序列，第一个元素是类名 */
  ops: string[];
  /** 与 ops 一一对应的位置实参 */
  args: string[][];
  /** 期望返回值序列（原始 JSON 文本，如 `[null, null, 1.5]`） */
  expected: string;
}

export interface PyEntry {
  /** `## 完整代码实现` 里的 ```python 代码块全文 */
  code: string;
  /** 入口方法/函数名，如 twoSum；取不到则为 null */
  method: string | null;
  /** 入口签名里的参数名（不含 self） */
  paramNames: string[];
  /** 必填参数个数。`carry=0` 这种带默认值的不算，样例不用给。 */
  requiredCount: number;
  /** 直接调函数的样例 */
  samples: PySample[];
  /** 喂 stdin 的样例（牛客题） */
  stdinSamples: StdinSample[];
  /** 设计题的「构造 + 挨个调方法」样例（0295 / 0208 这类） */
  designSamples: DesignSample[];
}

export interface PySamplesData {
  /** md 相对 code-training/docs 的路径 -> 抽取结果 */
  entries: Record<string, PyEntry>;
}

/** 取 `## <heading>` 小节的正文 */
export function section(md: string, heading: string): string | undefined {
  const lines = md.split('\n');
  const startRe = new RegExp(`^##\\s+${escapeRe(heading)}\\s*$`);
  const start = lines.findIndex((l) => startRe.test(l.trim()));
  if (start === -1) {
    return undefined;
  }
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n');
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 取小节里第一个 ```python 代码块 */
export function pythonBlock(sectionText: string | undefined): string {
  if (!sectionText) {
    return '';
  }
  const m = sectionText.match(/```python\s*\n([\s\S]*?)```/);
  return m ? m[1].trim() : '';
}

/**
 * 「这个偏移量落在哪个 class 里」。
 *
 * 只按**行首的 `class X` 与下一个行首 `class`/`def` 之间**来切 ——
 * Python 的缩进本来就够用，不需要真做语法分析。
 * 注意 `$(?![\\s\\S])` 而不是 `\\Z`：JS 里 `\\Z` 是 identity escape
 * （匹配字面量字符 Z），照搬 Python 正则会一条都匹配不上。
 */
function classRanges(code: string): (offset: number) => string | undefined {
  const marks: Array<{start: number; end: number; name: string}> = [];
  const classRe = /^[ \t]*class\s+(\w+)[^\n]*$/gm;
  let cm: RegExpExecArray | null;
  while ((cm = classRe.exec(code)) !== null) {
    marks.push({start: cm.index, end: code.length, name: cm[1]});
  }
  // 结束位置 = 下一个 class 的起点（没有就是文件末尾）
  for (let i = 0; i < marks.length - 1; i++) {
    marks[i].end = marks[i + 1].start;
  }
  return (offset: number): string | undefined => {
    for (const mk of marks) {
      if (offset >= mk.start && offset < mk.end) {
        return mk.name;
      }
    }
    return undefined;
  };
}

/**
 * 抽入口签名。
 *
 * 先找 `class Solution` 里第一个带 self 的非魔法方法（跳过 `__init__` ——
 * 它没有参数，当入口会让所有样例都判失败）；找不到再退化成顶层
 * `def xxx(...)` —— 牛客题与华为机试全是这个形态。
 */
/** 抽入口签名。导出是为了让 test-pyrunner 直接跑真实语料。 */
export function extractSignature(
  code: string,
): {method: string | null; paramNames: string[]; requiredCount: number} {
  const methodRe = /^[ \t]+def\s+(\w+)\s*\(\s*self\s*(?:,\s*([^)]*))?\s*\)/gm;
  const candidates: Array<{
    method: string;
    paramNames: string[];
    requiredCount: number;
    inSolution: boolean;
  }> = [];
  /**
   * 每个方法**属于哪个类**。
   *
   * 力扣题的约定是 `class Solution`，而题解里常把辅助数据结构的类也写在
   * 同一段代码里：0399 口袋算式是 `class UnionFind`（带权并查集）
   * + `class Solution`（真正的入口 `calcEquation`）。
   *
   * 早先只按「第一个带 self 的方法」挑，于是挑中 `UnionFind.find(x)` ——
   * 而驱动里写的是 `Solution().find(...)`，那个方法**根本不存在**。
   * 现象是 0399 的样例区空着（参数个数对不上，样例被丢光了），
   * 读者手动输参数跑出来是 AttributeError，看起来像「题解写错了」。
   *
   * 所以：**`Solution` 的方法优先**，辅助类里的方法排到最后。
   * 没有 `class Solution` 时（0297 写的是 `class Codec`）退回原样。
   */
  const classOf = classRanges(code);
  let m: RegExpExecArray | null;
  while ((m = methodRe.exec(code)) !== null) {
    if (m[1].startsWith('__') && m[1].endsWith('__')) {
      continue;
    }
    const owner = classOf(m.index);
    candidates.push({
      method: m[1],
      inSolution: owner === 'Solution',
      ...parseParams(m[2] ?? ''),
    });
  }
  if (candidates.length > 0) {
    const picked = pickPublicEntry(candidates);
    return {
      method: picked.method,
      paramNames: picked.paramNames,
      requiredCount: picked.requiredCount,
    };
  }

  /**
   * 顶层函数的候选也要**一起挑**，不能拿第一个。
   *
   * balance_paths 的代码里两个顶层函数：`build_tree(level_order)`（造树）
   * 与 `count_balance_paths(root)`（题目要的），照「第一个」挑中前者 ——
   * 页面上两组样例全报 AttributeError，因为 `build_tree` 返回的是树本身。
   */
  const topLevel: Array<{
    method: string;
    paramNames: string[];
    requiredCount: number;
    inSolution: boolean;
  }> = [];
  const funcRe = /^(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/gm;
  while ((m = funcRe.exec(code)) !== null) {
    if (m[1].startsWith('__') && m[1].endsWith('__')) {
      continue;
    }
    topLevel.push({
      method: m[1],
      inSolution: false,
      ...parseParams(m[2]),
    });
  }
  if (topLevel.length > 0) {
    const picked = pickPublicEntry(topLevel);
    return {
      method: picked.method,
      paramNames: picked.paramNames,
      requiredCount: picked.requiredCount,
    };
  }

  return {method: null, paramNames: [], requiredCount: 0};
}

/**
 * 一对同时出现的下界/上界参数名 —— 类内辅助方法的标志。
 *
 * 0215 的完整代码里 `partition(self, nums, left, right)` 排在第一个，
 * 照「取第一个方法」会让样例去匹配 partition 的三个参数，
 * 结果永远匹配不上（题面只给 nums 和 k）。
 *
 * 只认「成对出现」：0062 的 `uniquePaths(m, n)` 是正常入参，不能误伤。
 * 与 `src/components/training/pyrunner/snippet.ts` 里的同名规则保持一致 ——
 * 两边必须挑同一个方法，否则构建期抽的样例和运行期调用的入口会对不上。
 */
const RANGE_PAIRS: Array<[string, string]> = [
  ['left', 'right'],
  ['lo', 'hi'],
  ['low', 'high'],
  ['l', 'r'],
  ['start', 'end'],
  ['begin', 'end'],
];

/**
 * 「把入参加工成另一个东西」的函数名 —— 造对象的辅助函数，不是题目入口。
 *
 * balance_paths 的代码是 `build_tree(level_order)` + `count_balance_paths(root)`，
 * 照「第一个」挑中 `build_tree` —— 它返回的是那棵树本身，
 * 而题面要的是那条路径数，于是页面上两组样例全报
 * `AttributeError: 'TreeNode' object has no attribute ...`，
 * 看起来像「题解写错了」。
 *
 * **只在有得选时才换**：0105 的入口真的叫 `buildTree`（从前中序造树），
 * 0761 真的叫 `makeLargestSpecial` —— 全语料里这样的题有 4 篇，
 * 唯独这两篇与 HJ36 之外还有别的候选，换过来才是对的。
 */
function looksLikeFactory(name: string): boolean {
  return /^(build|make|create|parse|construct|from|to|of)([A-Z_]|$)/i.test(name);
}

function pickPublicEntry<
  T extends {
    method: string;
    paramNames: string[];
    requiredCount: number;
    inSolution?: boolean;
  },
>(candidates: T[]): T {
  if (candidates.length === 1) {
    return candidates[0];
  }
  /**
   * `Solution` 里的方法先挑（辅助类 `UnionFind.find` 不是入口），
   * 与 `extractSignature` 里那条注释是同一件事。
   */
  const notFactory = candidates.filter((c) => !looksLikeFactory(c.method));
  const pool0 = notFactory.length > 0 ? notFactory : candidates;
  const inSolution = pool0.filter((c) => c.inSolution);
  if (inSolution.length > 0) {
    const rest = inSolution;
    const isRange = (p: string[]): boolean =>
      RANGE_PAIRS.some(([a, b]) => p.includes(a) && p.includes(b));
    return (
      rest.find((c) => !c.method.startsWith('_') && !isRange(c.paramNames)) ?? rest[0]
    );
  }
  const isRange = (p: string[]): boolean =>
    RANGE_PAIRS.some(([a, b]) => p.includes(a) && p.includes(b));
  /**
   * **下划线开头的是私有辅助函数**，不是题目入口。
   *
   * shoppee 合并降序链表写的是 `MergeList(l1, l2)` 与 `_reverse(head)`，
   * 挑中 `_reverse` 之后：录制时喂两个链表参数报
   * `missing 1 required positional argument`，页面上「跑样例」也是同一个错 ——
   * 两边都错，因为它们用的是同一份判据。与 `snippet.ts` 的 `pickEntry` 同步。
   */
  const publicOnes = pool0.filter((c) => !c.method.startsWith('_'));
  const pool = publicOnes.length > 0 ? publicOnes : pool0;
  return pool.find((c) => !isRange(c.paramNames)) ?? pool[0];
}

/**
 * `nums: List[int], target: int = 9` -> 参数名 ['nums','target']，必填 1。
 *
 * 必填个数必须单独记：0002 的签名是
 * `addTwoNumbers(self, l1, l2, carry=0)`，而题解样例只给两个链表。
 * 早先按「参数个数相等」去匹配样例，0002 就永远匹配不上，只能退化到手动输参，
 * 而手动模式点一下就是一条 missing argument 的红字。
 */
function parseParams(raw: string): {paramNames: string[]; requiredCount: number} {
  const paramNames: string[] = [];
  let seenDefault = false;
  let requiredCount = 0;
  for (const part of splitTopLevel(raw)) {
    const hasDefault = part.includes('=');
    const name = part
      .split('=')[0]
      .split(':')[0]
      .trim()
      .replace(/^\*+/, '');
    if (!name || name === 'self' || name === '...') {
      continue;
    }
    paramNames.push(name);
    if (!seenDefault) {
      if (hasDefault) {
        seenDefault = true;
      } else {
        requiredCount = paramNames.length;
      }
    }
  }
  return {paramNames, requiredCount};
}

/**
 * 按顶层逗号切开（不能切括号/引号里的逗号）。
 *
 * **全角逗号也算分隔符**：题解里的 `输入：s = "aa"，p = "a"` 用的是全角，
 * 只认半角就整段变成一个键，样例直接丢掉（0010 就是这么没的）。
 * 引号里的全角逗号不受影响 —— 上面有引号状态跟踪，
 * 所以 `s = "你好，世界"` 不会被切开。
 */
function splitTopLevel(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (const ch of s) {
    if (quote) {
      cur += ch;
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if ('([{'.includes(ch)) {
      depth++;
    } else if (')]}'.includes(ch)) {
      depth--;
    }
    if ((ch === ',' || ch === '，') && depth === 0) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) {
    parts.push(cur);
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * 解析「输入：k = v, k2 = v2」形式的样例。
 *
 * 支持两种写法（题解里两种都很常见）：
 *   1. 代码块里的 `输入：nums = [2,7], target = 9` + `输出：[0,1]`
 *   2. `**输入**：nums = [2,7], target = 9` + `**输出**：[0,1]`
 *
 * 解析不出来就返回空数组 —— 不猜。
 */
export function extractSamples(
  sampleText: string | undefined,
  paramNames: string[],
  requiredCount: number,
): PySample[] {
  // 只要必填那几个：带默认值的参数样例里本来就不会出现，
  // 要求它们全都出现就永远匹配不上（0002 就是这么丢的）
  const needed = paramNames.slice(0, Math.max(requiredCount, 0));
  if (!sampleText || needed.length === 0) {
    return [];
  }
  const out: PySample[] = [];

  // 星号用 (?:**)? 而不是 **? —— 后者是「至少一个星号」，
  // 写成 **? 会让纯「输入：」的写法一条都匹配不到（踩过：0 篇抽到样例）。
  const inputRe = /输入(?:\*\*)?[：:]/g;
  const outputRe = /输出(?:\*\*)?[：:]/g;

  /**
   * 跳过标签之后残留的强调星号与空白。
   *
   * ## 这是什么坑
   *
   * 题面里最常见的写法是 `**输入：** nums = [1,2,3]` ——
   * 星号包住**标签**，所以正则 `输入(?:\*\*)?[：:]` 在「：` 处就匹配完了，
   * 冒号后面还剩一个收尾的 `**`。值于是读成 `** nums = [1,2,3]`：
   * `splitTopLevel` 按顶层逗号切（逗号都在方括号里，切不开），
   * 于是这一整段变成**位置实参**，形参名匹配不上；
   * 期望值同样变成 `** 6`，`isUsableExpected` 判不可用。
   *
   * 结果是**样例一条都抽不出来**，而页面上不报错、只退化成「手动填参数」。
   *
   * 之所以一直没被发现：现有 182 篇题解恰好都用不带星号的写法
   * （或 `**输入：**` 后面跟围栏块 —— 那是 `readFencedValue` 另一条路径）。
   * 而 `leetcode-processor` 的规范里明确要求写 `输入：`/`输出：`，
   * 新 agent 照着写成加粗的就会踩。
   */
  const afterLabel = (text: string, at: number): number => {
    let i = at;
    while (i < text.length && /[\s*]/.test(text[i])) {
      i++;
    }
    return i;
  };

  const inputs: Array<{args: string[]; index: number}> = [];
  let im: RegExpExecArray | null;
  while ((im = inputRe.exec(sampleText)) !== null) {
    // 「输入：X」与「输出：Y」可能写在同一行（用 → 或全角逗号分隔），
    // 也可能各占一行。所以输入值不能一路吃到行尾 —— 要在下一个「输出」前停。
    const valueFrom = afterLabel(sampleText, im.index + im[0].length);
    const rawInput =
      readFencedValue(sampleText, valueFrom) ??
      readValue(sampleText, valueFrom, {
        stopAtOutput: true,
      });
    // 纯强调符号说明这里不是「输入：值」这种写法。
    // 牛客题的 `**输入：**` 后面跟的是围栏块（真正的样例由 extractStdinSamples 取），
    // 而正则从「输」字开始匹配，剩下的正好是收尾的 `**` ——
    // 不挡掉就会造出 `{args:['**'], expected:'**'}` 这种垃圾样例，
    // 页面上出现一个必然失败的「跑样例」，比不给还糟。
    if (!rawInput || /^[*\s]+$/.test(rawInput)) {
      continue;
    }
    const kwargs = splitTopLevel(rawInput);
    const map = new Map<string, string>();
    /** 没有 `k =` 形式的部分就是位置参数，如 `输入: [1,2,3,1]` */
    const positional: string[] = [];
    for (const kw of kwargs) {
      /**
       * 形如 `l1: 5 -> 3 -> 1` 的**冒号**写法也是命名实参。
       *
       * shoppee 的题解用 `:` 而不是 `=`（`l1: 5 -> 3 -> 1` / `l2: 4 -> 2`）。
       * 不认的话整段被当成位置参数，`literal_eval("l1: 5 -> 3 -> 1")` 直接
       * SyntaxError，而报错是在「跑样例」时才出现的。
       *
       * 只在**没有 `=`、且冒号左边是合法标识符**时才这么切 ——
       * 否则 `[1, 2]`（无冒号）、`{"a": 1}`（冒号左边不是标识符）会被切坏。
       */
      const eq = kw.indexOf('=');
      const colon = eq === -1 ? kw.indexOf(':') : -1;
      const cut = eq !== -1 ? eq : colon;
      if (cut === -1) {
        positional.push(kw);
        continue;
      }
      const key = kw.slice(0, cut).trim();
      const value = kw.slice(cut + 1).trim();
      if (key && /^[A-Za-z_]\w*$/.test(key)) {
        map.set(key, value);
      } else {
        positional.push(kw);
      }
    }
    // 输入里的键比签名参数还多，说明多出来的那些不是实参，
    // 而是「构造输入用的元信息」—— 0141 的 `head = [3,2,0,-4], pos = 1`
    // 就是这样：hasCycle 只收 head，pos 用来把链表尾接到第 pos 个节点。
    // 这种我们搭不出来，硬跑只会得到一个与代码对错无关的失败判定。
    // 不硬猜，直接不抽。
    if (map.size > paramNames.length) {
      continue;
    }
    const args = bindArgs(needed, map, positional);
    if (args) {
      inputs.push({args, index: im.index});
    }
  }

  for (const {args, index} of inputs) {
    outputRe.lastIndex = index;
    const om = outputRe.exec(sampleText);
    if (!om || om.index < index) {
      continue;
    }
    const expected =
      readFencedValue(sampleText, afterLabel(sampleText, om.index + om[0].length)) ??
      readValue(sampleText, afterLabel(sampleText, om.index + om[0].length));
    // 期望值里的省略号会让相等判断失效，直接丢掉这种样例
    if (
      !expected ||
      /^[*\s]+$/.test(expected) ||
      expected.includes('...') ||
      expected.includes('…')
    ) {
      continue;
    }
    out.push({args, expected});
  }

  // 最多保留 3 个样例，跑太多没意义
  return out.slice(0, 3);
}

/**
 * 把一组「键值 + 位置值」对到入口签名的形参上。
 *
 * 两种写法混着出现的场合很常见：
 *
 *     输入: [3,2,1,5,6,4], k = 2      # 数组给位置，k 按名字给
 *
 * 处理顺序：先按名字填（名字对得上最可靠），再把剩下的位置值按签名顺序
 * 填进**还没被占用的**形参。
 *
 * 个数必须正好对上：多一个少一个都判失败。宁可整组丢掉，也不能让参数错位 ——
 * 错位不会报错，只会得到一个看起来很合理的错误结果。
 *
 * 返回 null 表示这组样例搭不出来。
 */
function bindArgs(
  needed: string[],
  byName: Map<string, string>,
  positional: string[],
): string[] | null {
  const args: Array<string | null> = needed.map(() => null);
  for (let i = 0; i < needed.length; i++) {
    const v = byName.get(needed[i]);
    if (v !== undefined) {
      args[i] = v;
    }
  }
  let next = 0;
  for (const p of positional) {
    while (next < args.length && args[next] !== null) {
      next++;
    }
    if (next >= args.length) {
      return null; // 位置值比形参还多
    }
    args[next] = p;
    next++;
  }
  if (args.some((a) => a === null)) {
    return null; // 有形参没值
  }
  return args as string[];
}

/**
 * 从整篇题解里取「直接调函数」的样例。
 *
 * ## 为什么要看多个小节
 *
 * 样例并不总在一个叫「示例」的小节里。实测 126 篇力扣题解：
 *
 * | 样例所在位置 | 篇数 |
 * |---|---|
 * | `## 示例` | 68 |
 * | `## 题目描述`（示例直接跟在描述后面） | 32 |
 * | 两者都没有 | 26 |
 *
 * 只认 `## 示例` 的话，那 32 篇就只能手动输参。
 *
 * 顺序有讲究：`## 示例` 优先，因为它最可能是「结构化」的样例；
 * 两边都抽，取**结果更多**的那份，不做拼接（拼接会出现同一组样例重复）。
 */
export function extractDocSamples(
  md: string,
  paramNames: string[],
  requiredCount: number,
): PySample[] {
  const fromExample = extractSamples(
    section(md, '示例'),
    paramNames,
    requiredCount,
  );
  const picked =
    fromExample.length > 0
      ? fromExample
      : extractSamples(section(md, '题目描述'), paramNames, requiredCount);
  if (picked.length === 0) {
    return picked;
  }
  // 题面写了「可以按任意顺序返回」就放宽顺序比较（0049 / 0347）
  if (mentionsAnyOrder(section(md, '题目描述'))) {
    return picked.map((s) => ({...s, orderAgnostic: true}));
  }
  // 题面/示例自己承认「答案不唯一」时，按节点值的集合比（0108）
  if (mentionsMultiAnswer(md)) {
    return picked.map((s) => ({...s, multiAnswer: true}));
  }
  return picked;
}

/**
 * 题面是否明说「顺序无所谓」。
 *
 * 只认这句明确的话，不去猜「这题的答案是不是集合」——
 * 猜错会把 0056「区间必须有序」那种题也放宽，漏判就再也发现不了了。
 */
function mentionsAnyOrder(text: string | undefined): boolean {
  if (!text) {
    return false;
  }
  // 「任意顺序」「顺序任意」「任意次序」，以及「返回任意一种顺序」这种说法
  return /任意[^。\n]{0,6}顺序|顺序任意|任意次序|次序任意|顺序不限/.test(text);
}

/**
 * 题面是否明说「答案不唯一」。
 *
 * 0108 的示例里直接写着「解释：[0,-10,5,null,-3,null,9] 也将被视为正确答案」——
 * 题面自己承认另一棵同样合法的树。而按中序建出来的树几乎必然与示例那棵不同，
 * 按序比就会判出一个与代码对错无关的 ✗。
 */
function mentionsMultiAnswer(md: string): boolean {
  return (
    /也被视为正确答案|也将被视为正确答案|视为正确|多种(?:合法)?(?:答案|解法)|答案不唯一|不唯一的答案/.test(
      md,
    )
  );
}

/** 同上，stdin 形式 */
export function extractDocStdinSamples(md: string): StdinSample[] {
  const fromExample = extractStdinSamples(section(md, '示例'));
  if (fromExample.length > 0) {
    return fromExample;
  }
  return extractStdinSamples(section(md, '题目描述'));
}

/**
 * 从「输入」标签里剥出后面的内容。
 *
 * 力扣题面的写法有两种：`输入：`（0295）与 `输入`（0208），星号加粗也常见。
 * 这里**只剥标签**，不要求冒号 —— 冒号有没有都合法。
 */
function stripDesignLabel(line: string, word: string): string | null {
  const re = new RegExp(
    `^[ \\t]*\\*{0,2}${word}\\*{0,2}[ \\t]*[：:]?[ \\t]*\\*{0,2}`,
  );
  const m = re.exec(line);
  return m ? line.slice(m[0].length) : null;
}

/**
 * 这一行是不是**只有**标签（`输入` / `输入：` / `**输入：**`）。
 *
 * 设计题的「输入」标签都是独占一行，下一行才是数组。要求独占一行是为了
 * 避开普通样例的 `输入：nums = [1,2,3]` —— 那种值的形状完全不同。
 */
function isBareDesignLabel(line: string, word: string): boolean {
  const rest = stripDesignLabel(line, word);
  return rest !== null && rest.trim() === '';
}

/** 「解释 / 提示 / 进阶」这些行意味着这一组样例结束了 */
function isDesignProseLabel(line: string): boolean {
  return /^\s*\*{0,2}(?:解释|提示|说明|进阶|注意|示例)\b/.test(line);
}

/**
 * 从 `text` 的 `from` 处起读一个**配平的 JSON 数组**。
 *
 * 不能按行截断：0208 的 args 是 `[[], ["apple"], ...]`，0295 的 args 也是
 * 一整行，但设计题里偶尔会把长序列折行。引号里的 `]` 也不能算作结束。
 */
function readBalancedArray(
  text: string,
  from: number,
): {raw: string; end: number} | null {
  const start = text.indexOf('[', from);
  if (start === -1) {
    return null;
  }
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return {raw: text.slice(start, i + 1), end: i + 1};
      }
    }
  }
  return null;
}

/**
 * JSON 值 -> Python 字面量源码。
 *
 * 设计题的实参从 JSON 里来（`null` / `true` / `false`），而驱动里要
 * `literal_eval` 它。`JSON.stringify(null)` 是 `null`，Python 不认。
 * 递归转换一次，比在驱动里做字符串替换安全（不会误伤字符串里的 "null"）。
 */
function toPythonLiteralValue(value: unknown): string {
  if (value === null) {
    return 'None';
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  if (typeof value === 'number' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(toPythonLiteralValue).join(', ')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(
      ([k, v]) => `${JSON.stringify(k)}: ${toPythonLiteralValue(v)}`,
    );
    return `{${entries.join(', ')}}`;
  }
  return JSON.stringify(String(value));
}

/**
 * 抽设计题的「操作序列」样例。
 *
 * ## 形态
 *
 * ```
 * 输入：                         ← 0208 是 `输入`，没有冒号
 * ["Trie", "insert", "search"]
 * [[], ["apple"], ["apple"]]
 * 输出：[null, null, true]
 * ```
 *
 * `ops` 与 `args` 各占一行；`预期` 可能跟在标签后面，也可能另起一行
 * （两种在语料里都有）。**输出后面那行「解释」不能读进来**，否则
 * `readBalancedArray` 会撞到解释里下一个数组。
 *
 * 抽不出来就返回空数组 —— 不猜。
 */
export function extractDesignSamples(
  sampleText: string | undefined,
): DesignSample[] {
  if (!sampleText) {
    return [];
  }
  const lines = sampleText.split('\n');
  const out: DesignSample[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (!isBareDesignLabel(lines[i], '输入')) {
      continue;
    }

    // 输入体：直到下一个「输出」或下一个「输入」
    const inputLines: string[] = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      if (
        stripDesignLabel(lines[j], '输出') !== null ||
        isBareDesignLabel(lines[j], '输入')
      ) {
        break;
      }
      inputLines.push(lines[j]);
    }
    if (j >= lines.length || stripDesignLabel(lines[j], '输出') === null) {
      continue;
    }

    // 输出体：标签后面可能直接是值，也可能另起一行；到「解释」为止
    const outLines = [stripDesignLabel(lines[j], '输出') ?? ''];
    for (let k = j + 1; k < lines.length; k++) {
      if (
        isBareDesignLabel(lines[k], '输入') ||
        isDesignProseLabel(lines[k])
      ) {
        break;
      }
      outLines.push(lines[k]);
    }

    const inputText = inputLines.join('\n');
    const opsPart = readBalancedArray(inputText, 0);
    if (!opsPart) {
      continue;
    }
    const argsPart = readBalancedArray(inputText, opsPart.end);
    if (!argsPart) {
      continue;
    }
    const expectedPart = readBalancedArray(outLines.join('\n'), 0);
    if (!expectedPart) {
      continue;
    }

    let ops: unknown;
    let args: unknown;
    let expected: unknown;
    try {
      ops = JSON.parse(opsPart.raw);
      args = JSON.parse(argsPart.raw);
      expected = JSON.parse(expectedPart.raw);
    } catch {
      continue;
    }
    if (!Array.isArray(ops) || ops.length < 2) {
      continue;
    }
    if (!ops.every((op): op is string => typeof op === 'string')) {
      continue;
    }
    // ops[0] 是类名。没有大写开头基本可以断定不是操作序列。
    if (!/^[A-Z]/.test(ops[0])) {
      continue;
    }
    if (!Array.isArray(args) || args.length !== ops.length) {
      continue;
    }
    if (!args.every((a) => Array.isArray(a))) {
      continue;
    }
    if (!Array.isArray(expected) || expected.length !== ops.length) {
      continue;
    }

    out.push({
      ops,
      args: args.map((callArgs) => callArgs.map(toPythonLiteralValue)),
      expected: expectedPart.raw.trim(),
    });
    // 最多 3 组，和普通样例的口径一致
    if (out.length >= 3) {
      break;
    }
  }

  return out;
}

/** 从整篇题解里取设计题样例（`## 示例` 优先，其次 `## 题目描述`） */
export function extractDocDesignSamples(md: string): DesignSample[] {
  const fromExample = extractDesignSamples(section(md, '示例'));
  if (fromExample.length > 0) {
    return fromExample;
  }
  return extractDesignSamples(section(md, '题目描述'));
}

/**
 * 从 `输入：`/`输出：` 后面读出值。
 *
 * 题解里这个值有三种写法：
 *   1. 反引号包起来：输入：`nums = [1,2], k = 3`
 *   2. 独占一行后面全是它：输入：nums = [1,2], k = 3
 *   3. 后面还跟着解释：输出：`true`（"a" 无法匹配整个 "aa"）
 *
 * 反引号优先（最明确）；否则一路读到行尾，但：
 * - `stopAtOutput` 时遇到「输出」就停 —— 否则同一行的 `输入：A，输出：B`
 *   会把 `A，输出：B` 整段当成输入
 * - 遇到全角逗号、右括号、→、句号这些「明显不是值」的符号就停
 *
 * 只在全角标点与括号上停，**不碰半角逗号**：期望值 `[[-1,-1,2],[-1,0,1]]`
 * 里全是半角逗号，切一刀就废了。
 */
/**
 * `输入：` / `输出：` 后面**跟一个围栏块**时，取围栏里的正文。
 *
 * ## 为什么必须单独处理
 *
 * 牛客题与一部分 shoppee 题的样例是这个写法：
 *
 * ```
 * **输入：**
 * ```
 * HelloNowcoder
 * ```
 *
 * **输出：**
 * ```
 * 5
 * ```
 * ```
 *
 * `readValue` 只吃第一行的非空内容，遇到围栏只会读到三个反引号，
 * 于是 `extractSamples` 的 `/^[*\s]+$/` 守卫把它丢掉 ——
 * 守卫本身是对的（那是「**输入：** 后面其实没有调用样例」的情况），
 * 但这里是真的有值，只是不在第一行。
 *
 * 早先的结果是 6 篇（HJ1 / HJ11 / HJ85 / shoppee×3）**一条样例都抽不到**，
 * 页面上只能手动输参数，而代码是对的、样例也是现成的。
 *
 * 换行折成空格：多行的 `grid = [[1,0,1],[0,0,0],[1,0,1]]` 折成一行
 * 仍然是合法字面量，而一行更容易显示成调用形式。
 */
function readFencedValue(text: string, from: number): string | null {
  const rest = text.slice(from);
  /**
   * `from` 指向的是 `输入：` 匹配结束的位置，而原文往往是 `**输入：**` ——
   * 收尾的 `**` 落在 `from` 之后。所以字符类里必须能吃星号。
   */
  const open = /^[\s*]*```[^\n]*\n/.exec(rest);
  if (!open) {
    return null;
  }
  const bodyStart = from + open[0].length;
  const closeIdx = text.indexOf('```', bodyStart);
  if (closeIdx === -1) {
    return null;
  }
  const body = text.slice(bodyStart, closeIdx).trim();
  if (!body) {
    return null;
  }
  /**
   * 多行且**没有 `k =` / `k:` 形式**的围栏不当成实参。
   *
   * 那种围栏装的是多行 stdin（ACM 题的 `n` + 一行数组、
   * 牛客的多行输入），整段塞给单参入口必然是错的 ——
   * 它们走 `extractDocStdinSamples` 的 stdin 通道。
   *
   * 单行围栏（`HelloNowcoder`）、`k = v` 围栏（shoppee 的多行网格）与
   * `k: v` 围栏（shoppee 链表题的 `l1: 5 -> 3 -> 1`）才是真的调用实参。
   */
  const isKeyed = /^[A-Za-z_]\w*\s*[:=]/.test(body);
  if (!isKeyed && /[\r\n]/.test(body)) {
    return null;
  }
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  /**
   * 多行的命名实参按行拆成多个 `k = v`（每行一个）。
   *
   * shoppee 合并链表的围栏是：
   *
   * ```
   * l1: 5 -> 3 -> 1
   * l2: 4 -> 2
   * ```
   *
   * 直接把换行折成空格会得到 `l1: 5 -> 3 -> 1 l2: 4 -> 2` ——
   * 一整个片段，`splitTopLevel` 切不开，两个形参都绑不上。
   *
   * 但**不能无脑按行 join(', ')**：多行数组（`grid = [` 换行续写）
   * 每一行的括号都不配平，join 之后会插进 `,` 把字面量切碎。
   * 所以只在「每一行的括号都配平」时才按行拆。
   */
  if (isKeyed && lines.length > 1 && lines.every((l) => openDepth(l) === 0)) {
    return lines.join(', ');
  }
  return body.replace(/\s*\n\s*/g, ' ');
}

function readValue(
  text: string,
  from: number,
  opts: {stopAtOutput?: boolean} = {},
): string {
  const rest = text.slice(from);
  let end = rest.length;

  if (opts.stopAtOutput) {
    const m = /输出(?:\*\*)?[：:]/.exec(rest);
    if (m && m.index >= 0) {
      end = m.index;
    }
  }
  const line = rest.slice(0, end);
  const newline = line.indexOf('\n');
  if (newline !== -1) {
    end = newline;
  }
  let value = rest.slice(0, end);

  // 值跨行时接着往下读。
  //
  // 0200 的网格样例就是这么写的：
  //
  //     输入：grid = [["1","1","1","1","0"],
  //                  ["1","1","0","1","0"],
  //                  ["0","0","0","0","0"]]
  //     输出：1
  //
  // 只读到第一行的话留下一个没闭合的 `[`，literal_eval 立刻
  // `SyntaxError: '[' was never closed`，两组样例全判失败。
  //
  // 只在**括号还没配平**时继续（引号不配平不继续：那说明是笔误，
  // 硬读会把整篇文档吞进来），最多 20 行兜底。
  let extraLines = 0;
  while (extraLines < 20) {
    /**
     * 两种「还没读完」的信号，缺一不可：
     *
     * 1. **括号没配平** —— 0200 的网格样例（`[["1","1",…],` 换行续写）。
     * 2. **这一行以逗号结尾**，而下一行是 `名字 = 值` 的形状 ——
     *    0399 口袋算式的样例就是这么排的：
     *
     *    ```
     *    输入：equations = [["a","b"],["b","c"]], values = [2.0,3.0],
     *          queries = [["a","c"],["b","a"],["a","e"]]
     *    输出：[6.0, 0.5, -1.0, 1.0, -1.0]
     *    ```
     *
     *    只读第一行的话 `queries` 整个丢了，而 `calcEquation` 要三个参数，
     *    于是这条样例被判「参数个数对不上」丢掉 —— 报的错完全指不到
     *    「值其实写在了下一行」。
     *
     * 第 2 条必须同时看下一行的形状，否则一段散文（行尾恰好有逗号）
     * 会被一路吞进来。
     */
    const unbalanced = openDepth(value) > 0;
    const commaTail = /[,，、]\s*$/.test(value);
    if (!unbalanced && !commaTail) {
      break;
    }
    /**
     * `end` 指向**已读部分的末尾**（通常是那一行的换行符），
     * 所以下一行从 `end + 1` 开始、到它的换行符 `nl` 结束。
     *
     * 从 `end + 1` 起找是关键：`indexOf('\n', end)` 在 `end` 本身就是
     * 换行符时会返回 `end`，于是 `nl === end`、`nextLine` 变成空串 ——
     * 0399 那条「第二行续写」的样例在第一轮就 break 掉了，
     * 整条规则等于没生效（早先那版写的是 `rest.slice(nl + 1)`，
     * 看到的是再往后一行，同样错，只是错法不一样）。
     */
    const nl = rest.indexOf('\n', end + 1);
    if (nl === -1) {
      break;
    }
    const nextLine = rest.slice(end + 1, nl);
    if (commaTail && !unbalanced && !/^[ \t]*[A-Za-z_]\w*\s*=/.test(nextLine)) {
      break;
    }
    end = nl + 1;
    value = rest.slice(0, end);
    extraLines++;
  }
  // 括号里的换行没有意义，折成空格 —— 页面上要显示成一行调用
  value = value.replace(/\s*\n\s*/g, ' ');

  // 反引号优先
  const tick = value.indexOf('`');
  if (tick !== -1) {
    const close = value.indexOf('`', tick + 1);
    if (close !== -1) {
      return value.slice(tick + 1, close).trim();
    }
  }

  // 截断在明显不是值的地方。
  //
  // **必须带引号/括号感知**：0301 的 `输入：s = ")("` 里那个 `(` 在引号内，
  // 早先用 `/[（(→。；;]/` 无脑截断，把值砍成 `s = ")"` ——
  // 一个未闭合的字符串字面量，于是每组样例都是 SyntaxError，
  // 而代码一个字都没错（0301 / 0032 / 0008 全是这样丢的）。
  // 0022 的 `输出：["((()))","(()())",...]` 同理被砍成 `["`。
  //
  // 半角括号 `(` `)` 干脆不进字符类：它们是合法字面量字符
  // （括号题、字符串含括号的题都靠它），只有**全角** `（` 才是散文信号。
  //
  // **也不要把全角逗号 `，` 放进字符类** —— 它是顶层分隔符，
  // 放进来会把 `输入：s = "aa"，p = "a"` 砍成只剩 `s = "aa"`（踩过：0010 抽不到）。
  value = cutAtProse(value).trim();

  // 结尾的分隔符（`→`、全角逗号）
  value = value.replace(/[\s]*[→，,、]+\s*$/, '');
  return value.trim();
}

/**
 * 引号外面还没闭合的括号层数。
 *
 * 0 表示配平（或者根本没有括号）。用来判断「值是不是被行尾截断了」——
 * 见 readValue 里跨行续读的逻辑。
 */
function openDepth(text: string): number {
  let quote: string | null = null;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if ('([{'.includes(ch)) {
      depth++;
    } else if (')]}'.includes(ch)) {
      depth--;
    }
  }
  return depth;
}

/**
 * 在「明显是散文」的地方截断，但看不见引号和括号里的内容。
 *
 * 只认三种信号：全角括号、全角标点、连续两个以上空格。
 * 连续的空格是散文里最稳的信号 —— 题解里的值从不用空格分隔，
 * 而解释文字会写成 `输出：5 棵不同的 BST`。
 */
function cutAtProse(value: string): string {
  let quote: string | null = null;
  let depth = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if ('([{'.includes(ch)) {
      depth++;
      continue;
    }
    if (')]}'.includes(ch)) {
      depth--;
      continue;
    }
    if (depth > 0) {
      continue;
    }
    if ('（→。；;！？'.includes(ch)) {
      return value.slice(0, i);
    }
    if (/\s/.test(ch) && /\s/.test(value[i + 1] ?? '')) {
      return value.slice(0, i);
    }
  }
  return value;
}

/**
 * 解析 stdin/stdout 形式的样例（牛客题的主力写法）：
 *
 *     **输入：**
 *     ```
 *     Hello World
 *     ```
 *
 *     **输出：**
 *     ```
 *     5
 *     ```
 *
 * 两个坑：
 *
 * 1. `**输入：**` 的冒号后面还跟着收尾的 `**`。只写 `输入(?:\*\*)?[：:]`
 *    的话，下一句的 `\s*\n+` 会撞在 `**` 上，一条都匹配不到
 *    （踩过：构建日志里 0 篇抽到 stdin 样例）。
 * 2. 围栏可能带语言标注，所以开栏用 `[^\n]*\n` 吃掉。
 *
 * 只认成对的「输入 → 输出」，落单的丢掉。
 */
/**
 * 判断样例文本里有没有「省略号」，而不是「一连串点号」。
 *
 * 早先一律写 `includes('...')`，于是**迷宫题的网格样例被整组丢掉**：
 * 一行 `.#...` 或 `.....` 里天然含三个连续的点，那是数据不是省略号
 * （实测 BISHI76 迷宫寻路 / BISHI80 走迷宫 的样例就这样被吞掉，
 * 页面上静默退化成「手动填参数」）。
 *
 * 判据收窄成「`...` 作为独立 token 出现」：
 *   - 前后是空白或行首行尾（`1 2 ... 5`、单独一行 `...`）；
 *   - 紧跟在 `[` 或 `,` 之后（`[1,2,...]`）。
 * Unicode 省略号 `…` 没有歧义，仍然一律视为省略号。
 * 现有的 `1 2 ...` / `3 ...` 用例照旧命中。
 */
function hasEllipsis(text: string): boolean {
  return (
    text.includes('…') ||
    /(^|\s)\s*\.\.\.(\s|$)/m.test(text) ||
    /[[,]\s*\.\.\./.test(text)
  );
}

export function extractStdinSamples(
  sampleText: string | undefined,
): StdinSample[] {
  if (!sampleText) {
    return [];
  }
  const fence = '```';
  // 每处标签都要能吃掉**两头的 **：
  //   - 开头的输入标签：正则是从「输」字开始匹配的，前面的 ** 被跳过了，看起来没事
  //   - 后面的输出标签：位置是上一段空白之后，** 挡在前面，必须显式吃掉，
  //     否则可选组匹配成空，整体只匹配到输入块，输出永远拿不到（踩过：0 篇）
  const re = new RegExp(
    `输入(?:\\*\\*)?[：:](?:\\*\\*)?\\s*\\n+${fence}[^\\n]*\\n([\\s\\S]*?)${fence}` +
      `\\s*\\n+(?:(?:\\*\\*)?输出(?:\\*\\*)?[：:](?:\\*\\*)?\\s*\\n+` +
      `${fence}[^\\n]*\\n([\\s\\S]*?)${fence})?`,
    'g',
  );
  const out: StdinSample[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(sampleText)) !== null) {
    const stdin = m[1].replace(/\s+$/, '');
    const expected = (m[2] ?? '').replace(/\s+$/, '');
    if (!stdin || !expected) {
      continue;
    }
    if (hasEllipsis(stdin) || hasEllipsis(expected)) {
      continue;
    }
    out.push({stdin, expected});
  }
  return out.slice(0, 3);
}

/**
 * 「入口方法名」是**整篇**的属性，不能只看「完整代码实现」那一块。
 *
 * 0148 的完整代码里排了四个方法：
 *
 *     def getListLength(self, head) -> int      # 辅助
 *     def splitList(self, head, size)           # 辅助
 *     def mergeTwoLists(self, l1, l2)           # 辅助
 *     def sortList(self, head)                  # ← 这才是 148 的入口
 *
 * 「取第一个非辅助方法」挑中了 `getListLength`，于是样例去调它，
 * 期望 `[1,2,3,4]` 实际拿到长度 `4` —— 报的是「代码写错了」。
 *
 * ## 判据：别的块里有没有以顶层函数的名义写过同一个名字
 *
 * 题解的「暴力解法」「思路」小节常把题目要你实现的那个函数单独写成
 * `def sortList(head)`；辅助函数不会享受这个待遇。而易错点小节里那些
 * `def insert(self, word)` 是签名片段，出现在完整代码**之后** ——
 * 所以只认文档里最早出现的那个匹配（实测全语料只有 0148 命中）。
 *
 * 找不到就保持原来的启发式结果，不猜。
 */
export function crossCheckEntryName(
  md: string,
  canonCode: string,
  canonMethod: string | null,
): string | null {
  if (!canonMethod) {
    return null;
  }
  const canonNames = new Set<string>();
  const methodRe = /^[ \t]+def\s+(\w+)\s*\(\s*self/gm;
  let m: RegExpExecArray | null;
  while ((m = methodRe.exec(canonCode)) !== null) {
    canonNames.add(m[1]);
  }
  if (!canonNames.has(canonMethod)) {
    return null;
  }

  const blockRe = /```python\s*\n([\s\S]*?)```/g;
  const funcRe = /^(?:async\s+)?def\s+(\w+)/gm;
  while ((m = blockRe.exec(md)) !== null) {
    const block = m[1].trim();
    if (block === canonCode.trim()) {
      continue;
    }
    funcRe.lastIndex = 0;
    let f: RegExpExecArray | null;
    while ((f = funcRe.exec(block)) !== null) {
      if (canonNames.has(f[1])) {
        return f[1];
      }
    }
  }
  return null;
}

export default function pySamplesPlugin(
  context: LoadContext,
): Plugin<PySamplesData> {
  const docsRoot = path.join(context.siteDir, 'code-training/docs');
  const problemsDir = path.join(docsRoot, 'problems');

  const entries: Record<string, PyEntry> = {};

  if (fs.existsSync(problemsDir)) {
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.name.endsWith('.md')) {
          const rel = path
            .relative(docsRoot, full)
            .split(path.sep)
            .join('/');
          const md = fs.readFileSync(full, 'utf8');
          const code = pythonBlock(section(md, '完整代码实现'));
          if (!code) {
            continue;
          }
          const {method, paramNames, requiredCount} = extractSignature(code);
          // 入口名可能不是「完整代码实现」里第一个方法（0148 就是），
          // 拿整篇的其它块对照一下再定。
          const entryName =
            crossCheckEntryName(md, code, method) ?? method;
          entries[rel] = {
            code,
            method: entryName,
            paramNames,
            requiredCount,
            samples: extractDocSamples(md, paramNames, requiredCount),
            stdinSamples: extractDocStdinSamples(md),
            designSamples: extractDocDesignSamples(md),
          };
        }
      }
    };
    walk(problemsDir);
  }

  return {
    name: 'py-samples',

    async loadContent(): Promise<PySamplesData> {
      return {entries};
    },

    async contentLoaded({
      content,
      actions,
    }: {
      content: PySamplesData;
      actions: {setGlobalData(data: PySamplesData): void};
    }): Promise<void> {
      const all = Object.values(content.entries);
      const withSamples = all.filter((e) => e.samples.length > 0).length;
      const withStdin = all.filter((e) => e.stdinSamples.length > 0).length;
      const withDesign = all.filter((e) => e.designSamples.length > 0).length;
      const noEntry = all.filter((e) => e.method === null).length;
      console.log(
        `[py-samples] ${all.length} 篇有可运行代码，` +
          `${withSamples} 篇抽到调用样例，${withStdin} 篇抽到 stdin 样例` +
          (withDesign > 0 ? `，${withDesign} 篇抽到设计题操作序列` : '') +
          (noEntry > 0 ? `，${noEntry} 篇抽不到入口（不挂运行条）` : ''),
      );
      actions.setGlobalData(content);
      void context;
    },
  };
}