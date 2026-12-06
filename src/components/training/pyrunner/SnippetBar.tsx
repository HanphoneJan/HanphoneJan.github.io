/**
 * 代码块下方的运行条 + 主代码块的常驻编辑器。
 *
 * ## 主代码块：显示和编辑是同一个 CodeMirror
 *
 * 「完整代码实现」（`emphasis="primary"`）从加载起就是 CodeMirror：静态 shiki
 * `<pre>` 只做 SSR / 无 JS / 加载中的兜底，编辑器进入视口前 800px 时懒加载并
 * 接管，之后 `pre` 被隐藏。**没有再点「改代码」换渲染器这回事** —— 代码颜色、
 * 字号、行号列、复制/运行控件始终是同一套。
 *
 * 默认只读：代码块长在正文里，手机滑过就弹键盘很烦。鼠标设备（hover + fine
 * pointer）例外 —— 加载即 `editable`，点进代码就能改；触屏仍只读，双击代码
 * 或点工具栏「编辑」才通过 Compartment 打开输入。只读和可编辑是同一个 view。
 *
 * ## 其余块：只保留右上角 ▶
 *
 * 思路 / 暴力 / 易错点里的块（`emphasis="inline"`）不再提供改代码，只在代码块
 * 右上角留一个 ▶，hover 才淡入。这样 `CodeEditor` 只有一条挂载路径，旧的
 * 「绝对定位盖在 pre 上」那套可以删掉。
 *
 * ## 控件位置
 *
 * 编辑器工具栏吸顶在代码块里（`position: sticky`）：51 行的块滚到第 40 行，
 * 「运行 / 还原 / 编辑」也够得到。运行条只留「跑样例 / 自定义输入 / 提交评测」，
 * 不再重复一套改代码按钮。
 */

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import {createPortal} from 'react-dom';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {DesignSample, PySample, StdinSample} from '@site/plugins/py-samples';
import {analyzeSnippet, normalizeCode, samplesFit} from './snippet';
import {isUsableExpected} from './compare';
import {JudgeReport, JudgeSubmit, useJudge} from '../judge/JudgePanel';
import {
  asCallArgument,
  usableSamples,
  type RunMode,
  type RunOutcome,
} from './runner';
import type {CodeEditorProps} from './CodeEditor';
import styles from './styles.module.css';

/** Python 运行时自托管目录 */
const INDEX_URL_PATH = '/pyodide/';

interface Props {
  /** 代码块源码，来自 CodeBlock 的 metadata.code（已剥掉高亮注释） */
  code: string;
  samples: PySample[];
  stdinSamples: StdinSample[];
  /** 设计题的「构造 + 挨个调方法」样例；普通题为空数组 */
  designSamples: DesignSample[];
  /**
   * 这篇题解的入口方法名（取自「完整代码实现」小节）。
   *
   * 一篇里常有几个「别的函数」—— 0300 的 lengthOfLIS_with_path 收同样的参数，
   * 返回的却是那条递增子序列本身而不是长度。题面的样例只在调用的是
   * 这道题的入口时才成立，所以要把名字传进来对照，见 snippet.ts 的
   * `matchesDocEntry`。
   */
  entryName: string | null;
  /** 评测服务里的题目 ID；只有「完整代码实现」块会传 */
  judgeId?: string | null;
  /**
   * 运行条的层级：
   *
   * - `primary`（完整代码实现）：主代码块常驻编辑器 + 整条运行条；
   * - `inline`（思路 / 暴力 / 易错点）：不占版面，只在代码块右上角留一个
   *   ▶ 图标，hover 代码块才淡入。
   */
  emphasis?: 'primary' | 'inline';
}

type Phase = 'idle' | 'loading' | 'running';

/**
 * 工具栏 / 结果卡片里的 ✔ / ✗。
 *
 * 直接用 `✓` 文本时，站点的衬线字体把它排成一条长斜线，看起来像根号。
 * 这里用 16×16 的 SVG 折线，端点圆角，勾/叉的形状稳定，不受字体影响。
 * 结果卡片里的槽位宽度、行高对齐见 styles.module.css 的 `.mark`。
 */
function VerdictIcon({pass}: {pass: boolean}): ReactNode {
  return (
    <svg
      className={styles.verdictIcon}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      {pass ? (
        <path d="M3.5 8.5l3 3 6-7" />
      ) : (
        <path d="M4 4l8 8M12 4l-8 8" />
      )}
    </svg>
  );
}

/**
 * 这个块有没有实现操作序列要求的**那个类**。
 *
 * 设计题的样例靠 `ops[0]` 实例化（0295 是 `MedianFinder`、0208 是 `Trie`），
 * 之后每个 op 都要能在对象上找到同名方法。只查类名不够：思路块可能也写着
 * `class Trie`，但只实现了一半 —— 那样点下去会在中途 `AttributeError`。
 * 所以类名和每个方法都查一遍，缺一个就不挂「跑样例」。
 */
function implementsDesignApi(code: string, sample: DesignSample): boolean {
  if (!new RegExp(`^[ \\t]*class\\s+${sample.ops[0]}\\b`, 'm').test(code)) {
    return false;
  }
  return sample.ops.slice(1).every((op) =>
    new RegExp(`^[ \\t]+def\\s+${op}\\s*\\(`, 'm').test(code),
  );
}

/**
 * 鼠标设备：`hover: hover` + `pointer: fine`。
 *
 * 桌面默认直接可编辑；触屏（以 pointer 为准）保持只读，免得手指滑过代码就
 * 弹键盘。React 孤岛只在浏览器挂载，初始化时读一次 matchMedia 不会造成
 * SSR / hydration 不一致；下面仍然订阅变化，插拔鼠标、旋转屏幕都能跟上。
 */
function useFinePointer(): boolean {
  const query = '(hover: hover) and (pointer: fine)';
  const [fine, setFine] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(query).matches,
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mql = window.matchMedia(query);
    const update = () => setFine(mql.matches);
    update();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    }
    // 老 Safari 只有 addListener
    mql.addListener(update);
    return () => mql.removeListener(update);
  }, []);

  return fine;
}

export default function SnippetBar({
  code,
  samples,
  stdinSamples,
  designSamples,
  entryName,
  judgeId,
  emphasis = 'primary',
}: Props): ReactNode {
  const indexUrl = useBaseUrl(INDEX_URL_PATH);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<RunOutcome | null>(null);
  /** 用户改过的代码；null 表示「没改过，跑的就是页面上的源码」 */
  const [edited, setEdited] = useState<string | null>(null);
  /** 主编辑器是否接受输入；只读/可编辑是同一个 view */
  const [editing, setEditing] = useState(false);
  /** 鼠标设备直接可编辑，触屏走 `editing` 开关 */
  const finePointer = useFinePointer();
  /** 「自定义输入」是否展开。默认收起，见下面的 customVisible */
  const [customOpen, setCustomOpen] = useState(false);
  /**
   * 输入框初值：程序块给第一组样例的 stdin，其余给第一组样例的参数。
   * 只在首次挂载时填（下面的 useEffect），读者改过之后不要覆盖回去。
   */
  const [customText, setCustomText] = useState('');

  /** 主代码块：常驻编辑器挂在这里 */
  const [codeBlock, setCodeBlock] = useState<HTMLElement | null>(null);
  /** 代码块是否已进入「提前 800px」的范围 */
  const [near, setNear] = useState(false);
  /** 懒加载到的编辑器组件；null 时静态 pre 继续当兜底 */
  const [Editor, setEditor] = useState<ComponentType<CodeEditorProps> | null>(
    null,
  );
  /** 挂载前量到的静态块高度：编辑器 ready 之前用它撑住盒子，避免页面塌一下 */
  const [editorMinHeight, setEditorMinHeight] = useState(0);
  const [ready, setReady] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    line?: number;
    nonce: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const judge = useJudge(judgeId ?? null);

  const primary = emphasis === 'primary';
  const inline = !primary;
  const barRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<number | null>(null);
  const focusNonce = useRef(0);

  /**
   * 上面那个代码块（`.react-mount` 的前一个兄弟）。
   *
   * 两处要用它：inline 版的 ▶ portal 进去；主编辑器也要挂进同一个盒子，
   * 让「代码块本身」就是编辑器。找不到（结构变了）就退回静态 + 条子里的
   * 普通按钮 —— 宁可难看，不能把功能弄丢。
   */
  useEffect(() => {
    const host = barRef.current?.closest('.react-mount')?.previousElementSibling;
    setCodeBlock(
      host instanceof HTMLElement && /(^|\s)language-/.test(host.className)
        ? host
        : null,
    );
  }, []);

  /** 进入代码块前 800px 就开始加载/挂载，工具栏那 1.75rem 的高度变化落在视口外 */
  useEffect(() => {
    if (!primary || !codeBlock || near) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      {rootMargin: '800px 0px'},
    );
    observer.observe(codeBlock);
    return () => observer.disconnect();
  }, [primary, codeBlock, near]);

  /** 只加载一次；失败就继续用静态块，不弹错误 UI */
  useEffect(() => {
    if (!primary || !near || !codeBlock || Editor) {
      return;
    }
    let alive = true;
    const pre = codeBlock.querySelector('pre');
    const height = pre?.getBoundingClientRect().height ?? 0;
    setEditorMinHeight(height > 0 ? height : 0);

    import('./CodeEditor')
      .then((mod) => {
        if (!alive) return;
        setEditor(() => mod.default);
      })
      .catch(() => {
        /* 静态块继续充当兜底；运行条不依赖编辑器 */
      });

    return () => {
      alive = false;
    };
  }, [primary, near, codeBlock, Editor]);

  /**
   * 编辑器一旦挂上，就把静态 `<pre>` / 行号 / 复制按钮藏掉。
   *
   * 用 layout effect：在浏览器绘制前把 `data-editor-mounted` 打上，
   * 避免「pre 和编辑器同时可见」的一帧。盒子高度由面板的 min-height 撑住，
   * 所以不会塌成 0（旧版用 display:none 会塌，是因为编辑器绝对定位、
   * 高度来自 pre；现在面板在正常文档流里，有自己的高度）。
   */
  useLayoutEffect(() => {
    if (!codeBlock) {
      return;
    }
    if (Editor) {
      codeBlock.setAttribute('data-editor-mounted', '');
    } else {
      codeBlock.removeAttribute('data-editor-mounted');
    }
    return () => {
      codeBlock.removeAttribute('data-editor-mounted');
    };
  }, [codeBlock, Editor]);

  const analysis = useMemo(
    () => analyzeSnippet(code, entryName),
    [code, entryName],
  );
  const entry = analysis.entry;

  // 位置参数的样例（`输入: [1,2,3,1]` 而不是 `nums = [1,2,3,1]`）
  // 也要能用：按入口签名的顺序对上就行。只有 6 篇题解这么写。
  const argSamples = useMemo(() => {
    const usable = usableSamples(samples);
    if (!entry || usable.length === 0 || entry.paramNames.length === 0) {
      return usable;
    }
    const positional = usable.filter(
      (s) => s.args.length === 1 && entry.paramNames.length > 1,
    );
    if (positional.length === 0) {
      return usable;
    }
    // 一个顶层数组拆成多个参数；`[1,2,3]` 配 (nums, k) 时 nums=[1,2,3]
    const positionalSet = new Set(positional);
    const rewritten = usable.map((s) =>
      positionalSet.has(s)
        ? {...s, args: s.args[0].slice(1, -1).split(',').filter(Boolean)}
        : s,
    );
    return samplesFit(entry, rewritten.map((s) => s.args))
      ? rewritten
      : usable;
  }, [samples, entry]);
  const usableStdin = useMemo(
    () => stdinSamples.filter((s) => s.expected.trim().length > 0),
    [stdinSamples],
  );

  /**
   * 设计题样例只给**定义了那个类**的块用。
   *
   * 页面级抽取出来的样例对所有块都是同一份，而思路块可能是另一种写法
   * （0208 思路里是「两个 set」版，完整代码是「数组 + end 标记」版）。
   * 类名对得上就说明这个块实现了题目要求的类；对不上就别挂按钮。
   */
  const usableDesign = useMemo(
    () =>
      designSamples.filter(
        (s) => s.ops.length > 1 && implementsDesignApi(code, s),
      ),
    [designSamples, code],
  );

  /**
   * 牛客/ACM 题：把 stdin 样例当成调用参数。
   *
   * ## 为什么需要
   *
   * ACM 题的样例天然是 stdin/stdout（`输入：1516000` → `输出：0006151`），
   * 但一篇题解里通常有好几个块共享同一个函数：解题思路里的纯函数定义，
   * 以及完整代码实现里那个带 `__main__` 的。
   *
   * 带 `__main__` 的块跑 stdin 模式没问题；纯函数块就只能手动输参 ——
   * 于是同一页上三个块里两个是「▶ 运行」，读起来像「这题没法一键跑」。
   *
   * ## 规则刻意收得很紧
   *
   * 只有「入口恰好 1 个必填参数」+「样例输入恰好 1 行」时才转。
   * 参数多于一行就说明那道题是多行输入的批处理程序（而不是一个函数），
   * 硬按行拆会得到一个与代码对错无关的判定。
   *
   * 引号交给 `quoteIfStr` 按类型标注决定，和手动模式是同一套规则。
   */
  const derivedCallSamples = useMemo(() => {
    if (argSamples.length > 0 || !entry || analysis.isProgram) {
      return argSamples;
    }
    if (entry.requiredCount !== 1) {
      return argSamples;
    }
    return usableStdin
      .filter((s) => !s.stdin.includes('\n') && isUsableExpected(s.expected))
      .map((s) => ({
        args: [asCallArgument(s.stdin, entry.annotations[0])],
        expected: s.expected,
        // 期望值是程序打印的文本，不是返回值的 JSON 表示
        textCompare: true,
      }));
  }, [argSamples, entry, analysis.isProgram, usableStdin]);

  // 参数个数对不上就别跑样例 —— 顺序错会得到一个看起来很合理的错误答案，
  // 那比不给按钮有害得多。
  //
  // `matchesDocEntry` 是另一道闸：这个块里的函数根本不是这道题的解法时，
  // 样例的期望值对不上它返回的东西（0300 的 lengthOfLIS_with_path 返回
  // 子序列本身，题面要的是长度）。
  const canRunSamples =
    entry && analysis.matchesDocEntry
      ? samplesFit(entry, derivedCallSamples.map((s) => s.args))
      : false;

  // 只有「程序」（带 __main__ 的块）才能用 stdin 模式。解题思路里那些
  // 同名函数的纯定义块喂 stdin 的话输出恒为空 —— 点了跟没点一样。
  const canRunStdin = analysis.isProgram && usableStdin.length > 0;

  /**
   * 「跑自带样例」与「自己输参数」是**两个独立动作**，不是同一个按钮的两种状态。
   *
   * 之前只有 samples / stdin / manual 三选一，结果抽到样例的页面**完全没有输入框** ——
   * 想试个自己的输入都试不了。那是设计缺陷：读者看题解时最常做的事就是
   * 「拿自己的例子试一下」，它不该被「已有样例」顶掉。
   *
   * 对应力扣自己的 Run / Submit：跑样例是「验证」，自己输是「探索」。
   */
  const sampleMode: RunMode | null = useMemo(() => {
    if (!entry) {
      return null;
    }
    if (canRunSamples) {
      return {
        type: 'samples',
        samples: derivedCallSamples,
        textCompare: derivedCallSamples[0]?.textCompare === true,
      };
    }
    // 设计题（0295 / 0208）：题面样例是「构造 + 挨个调方法」，不是一次调用。
    // 放在 samples 之后：真的能按函数调用跑时仍走原路，不抢普通题的样例。
    if (usableDesign.length > 0) {
      return {type: 'design', samples: usableDesign};
    }
    if (canRunStdin) {
      return {
        type: 'stdin',
        stdin: usableStdin[0].stdin,
        expected: usableStdin[0].expected,
      };
    }
    return null;
  }, [
    entry,
    canRunSamples,
    derivedCallSamples,
    usableDesign,
    canRunStdin,
    usableStdin,
  ]);

  /**
   * 输入框里那行文本对应的运行方式。
   *
   * 程序块（带 __main__）收的是 stdin 文本，其余是调用参数 ——
   * 由读者填的内容决定，不猜。
   */
  const customMode: RunMode = useMemo(
    () =>
      canRunStdin
        ? {type: 'stdin', stdin: customText, expected: ''}
        : {type: 'manual', argsText: customText},
    [canRunStdin, customText],
  );

  const doRun = useCallback(
    async (runMode: RunMode) => {
      setPhase('loading');
      setResult(null);
      // runner 也是动态 import：CodeBlock/Layout 是全站共用的，
      // 不该让每个访问 docs 的人先下载 Pyodide 加载器
      const {runSnippet} = await import('./runner');
      const outcome = await runSnippet({
        code: edited ?? code,
        entry,
        mode: runMode,
        indexUrl,
        onPhase: setPhase,
      });
      setResult(outcome);
      setPhase('idle');
    },
    [code, edited, entry, indexUrl],
  );

  /**
   * 自己输入时空着就别让读者点出一个
   * `missing 1 required positional argument` 的 traceback —— 那看着像代码写错了。
   * 零参数函数（HJ150 的 `def backtrack():`）本来就不需要填，按钮必须可点。
   *
   * 放在守卫之前：`runCurrent` 是 hook，不能写到提前 return 后面。
   */
  const needCustom = entry
    ? customMode.type === 'manual' &&
      entry.requiredCount > 0 &&
      !customText.trim()
    : false;

  const runCurrent = useCallback(() => {
    if (phase !== 'idle') {
      return;
    }
    if (sampleMode) {
      void doRun(sampleMode);
      return;
    }
    if (needCustom) {
      return;
    }
    void doRun(customMode);
  }, [phase, sampleMode, needCustom, doRun, customMode]);

  /**
   * 输入框预填第一组样例 —— 让读者一进来就看到「这个框该填什么」，
   * 而不是面对一个空框猜格式。填过之后不再覆盖（用 ref 记住是否动过）。
   */
  const touchedRef = useRef(false);
  const prefill = useMemo(() => {
    // 只有「这篇真的提供 stdin 样例」才按 stdin 处理。
    // 有些力扣题解的完整代码也带 `if __name__ == "__main__":` 自测块，
    // 仅凭 isProgram 就走 stdin 会得到一个空的输入框。
    if (canRunStdin) {
      return usableStdin[0]?.stdin ?? '';
    }
    const first = derivedCallSamples[0];
    return first ? first.args.join(', ') : '';
  }, [canRunStdin, usableStdin, derivedCallSamples]);
  useEffect(() => {
    if (!touchedRef.current && prefill !== '') {
      setCustomText(prefill);
    }
  }, [prefill]);

  const currentCode = edited ?? code;
  /** 与源码只差文末空行不算改过：CM 会去掉结尾换行，shiki 不画它 */
  const modified =
    edited !== null && normalizeCode(edited) !== normalizeCode(code);
  const lineCount = useMemo(
    () => normalizeCode(currentCode).split('\n').length,
    [currentCode],
  );
  const errorLines = useMemo(() => result?.errorLines ?? [], [result]);

  const errorLine = errorLines[0];

  /** 只聚焦、不动光标：进入编辑时用（带行号的跳转见 jumpToError） */
  const requestFocus = useCallback(() => {
    focusNonce.current += 1;
    setFocusRequest({nonce: focusNonce.current});
  }, []);

  const enterEdit = useCallback(() => {
    setEditing(true);
    requestFocus();
  }, [requestFocus]);

  const jumpToError = useCallback(() => {
    if (!errorLine) {
      return;
    }
    setEditing(true);
    focusNonce.current += 1;
    setFocusRequest({line: errorLine, nonce: focusNonce.current});
  }, [errorLine]);

  const copyCurrent = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(edited ?? code);
      setCopied(true);
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }
      copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 剪贴板不可用时不打扰读者 */
    }
  }, [edited, code]);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  const restoreCode = useCallback(() => {
    setEdited(null);
    // 结果是对改之前的代码跑的；还原后这份结果/红行就失效了
    setResult(null);
  }, []);

  /**
   * 改代码就清掉上一次结果。
   *
   * 带着旧结果继续显示「第 12 行有错」会让红线指到不相干的行上；读者改完
   * 还没重跑时，页面应该老实说「已修改」，而不是拿旧判定冒充新代码的结果。
   */
  const handleEditorChange = useCallback((next: string) => {
    setEdited(next);
    setResult(null);
  }, []);

  const toggleEditing = useCallback(() => {
    if (editing) {
      setEditing(false);
      return;
    }
    enterEdit();
  }, [editing, enterEdit]);

  const handleEditorReady = useCallback(() => {
    setReady(true);
    setEditorMinHeight(0);
  }, []);

  // 不可运行的片段：什么都不渲染
  if (!analysis.runnable || !entry) {
    return null;
  }

  const busy = phase !== 'idle';
  // 这两个依赖 entry，必须放在上面的守卫之后 —— 片段的 entry 是 null
  const showCustomInput = entry.paramNames.length > 0 || canRunStdin;
  const showOutput =
    result !== null && result.rows.length === 0 && Boolean(result.output);

  /**
   * 有样例的页面：自定义输入默认收起，点一下才展开。
   * **没有样例的页面必须默认展开**，否则那一块只剩一个「自定义输入」，
   * 而「跑一下」这件事本身被藏起来了。
   */
  const customVisible = sampleMode === null || customOpen;

  const judgedRows = result?.rows.filter((r) => r.expected !== '') ?? [];
  const judged = judgedRows.length > 0;
  const allPass = judged && judgedRows.every((r) => r.verdict === 'pass');
  const judgeReady = Boolean(judge.problem?.languages.includes('python'));

  /**
   * inline 版那个图标的状态：跑之前是 ▶，跑完变 ✓ / ✗（出错是 !）。
   * 它同时是「这条代码跑过没有」的唯一提示 —— 结果卡片在代码块下方，
   * 读者停在代码上时不往下看也知道刚才那一下成没成。
   */
  const sampleCount =
    sampleMode?.type === 'design'
      ? sampleMode.samples.length
      : derivedCallSamples.length;
  const chipState = busy
    ? 'busy'
    : result?.error
      ? 'error'
      : judged
        ? allPass
          ? 'pass'
          : 'fail'
        : undefined;
  const chipGlyph = chipState === 'error' ? '!' : '▶';
  const chipHint = busy
    ? phase === 'loading'
      ? '正在加载 Python 运行时…'
      : '运行中…'
    : judged
      ? `${result.passCount} / ${result.total} 组通过，点一下再跑一次`
      : sampleCount > 0
        ? `跑样例（${sampleCount} 组）`
        : '跑样例';

  /** 图标确实进了代码块：静态时整条运行条可以一个像素都不占 */
  const chipReady = inline && sampleMode !== null && codeBlock !== null;
  /** 主栏一直有动作行；inline 版只在跑过 / 图标没挂上时出现 */
  const showActions = primary || !chipReady || result !== null;

  /**
   * 工具栏状态位：运行中 / 第 N 行有错 / N/N 通过 / 已修改。
   * 它吸在代码块顶部，读者滚到第 40 行也看得到刚才那一下成没成。
   */
  let statusNode: ReactNode = null;
  if (busy) {
    statusNode = (
      <span className={styles.editorStatus} data-tone="busy">
        {phase === 'loading' ? '加载中…' : '运行中…'}
      </span>
    );
  } else if (result?.error) {
    statusNode = errorLine ? (
      <button
        type="button"
        className={styles.editorStatus}
        data-tone="error"
        onClick={jumpToError}
        title="跳到出错行">
        第 {errorLine} 行有错
      </button>
    ) : (
      <span className={styles.editorStatus} data-tone="error">
        运行出错
      </span>
    );
  } else if (judged) {
    statusNode = (
      <button
        type="button"
        className={styles.editorStatus}
        data-tone={allPass ? 'pass' : 'fail'}
        onClick={() =>
          resultRef.current?.scrollIntoView({
            block: 'center',
            behavior: 'smooth',
          })
        }
        aria-label={`${allPass ? '全部通过' : '有样例未通过'}：${
          result.passCount
        } / ${result.total}`}
        title="查看每条样例">
        <VerdictIcon pass={allPass} />
        <span>
          {result.passCount} / {result.total}
        </span>
      </button>
    );
  } else if (modified) {
    statusNode = (
      <span className={styles.editorStatus} data-tone="muted">
        已修改
      </span>
    );
  }

  const toolbar = (
    <div className={styles.editorBar} role="toolbar" aria-label="代码编辑器">
      <span className={styles.editorLang}>
        Python
        <span className={styles.editorMeta}> · {lineCount} 行</span>
      </span>
      {statusNode}
      <span className={styles.spacer} />
      <button
        type="button"
        className={styles.editorBtn}
        onClick={() => void copyCurrent()}
        title="复制当前代码">
        {copied ? '已复制' : '复制'}
      </button>
      <button
        type="button"
        className={styles.editorBtn}
        onClick={runCurrent}
        disabled={busy || needCustom}
        title={needCustom ? '先填内容' : 'Ctrl/⌘ + Enter'}>
        {busy ? '运行中…' : '运行'}
      </button>
      {modified && (
        <button
          type="button"
          className={styles.editorBtn}
          onClick={restoreCode}
          title="丢弃修改，回到题解里的代码">
          还原
        </button>
      )}
      {!finePointer && (
        <button
          type="button"
          className={styles.editorBtn}
          onClick={toggleEditing}
          aria-pressed={editing}>
          {editing ? '完成' : '编辑'}
        </button>
      )}
    </div>
  );

  return (
    <div
      className={styles.bar}
      data-variant={inline ? 'inline' : 'primary'}
      data-testid="snippet-bar"
      ref={barRef}>
      {/*
        inline 版的 ▶：塞进上面那个代码块的右上角，位置在复制按钮左边。
        静态 opacity 0，hover 代码块 / 键盘聚焦时淡入（见 styles.module.css）。
      */}
      {chipReady &&
        sampleMode &&
        createPortal(
          <button
            type="button"
            className={styles.chip}
            data-state={chipState}
            title={chipHint}
            aria-label={chipHint}
            onClick={() => void doRun(sampleMode)}
            disabled={busy}
            data-testid="run">
            <span aria-hidden="true">
              {chipState === 'busy' ? (
                ''
              ) : chipState === 'pass' || chipState === 'fail' ? (
                <VerdictIcon pass={chipState === 'pass'} />
              ) : (
                chipGlyph
              )}
            </span>
          </button>,
          codeBlock,
        )}

      {/*
        主代码块：常驻 CodeMirror。工具栏和编辑器一起 portal 进代码块，
        静态 pre 由 data-editor-mounted 藏掉；ready 之前用 min-height
        撑住原来的高度，避免页面塌一下。
      */}
      {primary &&
        Editor &&
        codeBlock &&
        createPortal(
          <div
            className={styles.editorPanel}
            style={
              !ready && editorMinHeight
                ? {minHeight: `${editorMinHeight}px`}
                : undefined
            }>
            {toolbar}
            <Editor
              value={currentCode}
              editable={finePointer || editing}
              errorLines={errorLines}
              onChange={handleEditorChange}
              onRun={runCurrent}
              onReady={handleEditorReady}
              onRequestEdit={enterEdit}
              focusRequest={focusRequest}
            />
          </div>,
          codeBlock,
        )}

      {showActions && (
        <div className={styles.actions} data-compact={inline || undefined}>
          {/* 有样例：primary 版是整块实心按钮；inline 版平时只靠上面的图标 */}
          {sampleMode && (!inline || !chipReady) && (
            <button
              type="button"
              className={styles.primary}
              onClick={() => void doRun(sampleMode)}
              disabled={busy}
              data-busy={busy || undefined}
              data-testid="run">
              {busy ? (
                phase === 'loading' ? (
                  '加载中…'
                ) : (
                  '运行中…'
                )
              ) : (
                <>
                  <span className={styles.play} aria-hidden="true">
                    ▶
                  </span>
                  跑样例
                </>
              )}
            </button>
          )}

          {showCustomInput && sampleMode && (
            <button
              type="button"
              className={styles.ghost}
              onClick={() => setCustomOpen((v) => !v)}
              aria-expanded={customVisible}>
              {customVisible ? '收起输入' : '自定义输入'}
            </button>
          )}

          {!inline && <span className={styles.spacer} />}

          {/* 右侧一组：把代码送到评测机，和「浏览器里跑」分开 */}
          {!inline && judgeReady && (
            <span className={styles.sep} aria-hidden="true" />
          )}
          {!inline && <JudgeSubmit judge={judge} code={edited ?? code} />}
        </div>
      )}

      {/* 自己输一行参数/输入跑一下 —— 与「跑样例」并存，不互相顶替 */}
      {showCustomInput && customVisible && (
        <div className={styles.custom}>
          {/*
            多行输入要用 textarea。

            HJ24 的 stdin 样例是
                8
                186 186 150 200 160 130 197 200
            —— `<input type="text">` 装不下换行，值会变成
            `8186 186 150 ...`（第一行的 8 和第二行首尾粘在一起），
            于是 `int(data[0])` 读到 8186，程序直接炸。
          */}
          {canRunStdin ? (
            <textarea
              className={styles.stdin}
              value={customText}
              rows={Math.min(4, customText.split('\n').length || 1)}
              placeholder={'stdin 内容，如 1516000\n（可多行）'}
              spellCheck={false}
              onChange={(e) => {
                touchedRef.current = true;
                setCustomText(e.target.value);
              }}
              aria-label="标准输入"
            />
          ) : (
            <input
              type="text"
              className={styles.args}
              value={customText}
              placeholder={
                entry.paramNames.length === 1
                  ? `${entry.paramNames[0]}，如 "abcabcbb"`
                  : `依次填 ${entry.paramNames.join(
                      ', ',
                    )}，用逗号或空格隔开`
              }
              onChange={(e) => {
                touchedRef.current = true;
                setCustomText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !needCustom) {
                  void doRun(customMode);
                }
              }}
              aria-label="调用参数"
            />
          )}
          <button
            type="button"
            className={
              sampleMode || inline ? styles.secondary : styles.primary
            }
            onClick={() => void doRun(customMode)}
            disabled={busy || needCustom}
            title={needCustom ? '先填内容' : undefined}
            data-testid="run-custom">
            {busy ? '运行中…' : '▶ 运行'}
          </button>
        </div>
      )}

      {result !== null && result.rows.length > 0 && (
        <div
          ref={resultRef}
          className={styles.results}
          data-verdict={judged ? (allPass ? 'pass' : 'fail') : undefined}
          data-testid="run-result">
          {/*
            只有真的判过（有期望值）才说「N / N 组通过」。

            自己输参数 / stdin 的运行没有期望值可比，runner 把每一行都标成
            pass（那是「没崩」不是「答对」）。照旧渲染的话会得到一句
            「1 / 1 组通过」，读者以为验过了 —— 其实什么都没验。
          */}
          {judged && (
            <p className={styles.summary}>
              <span className={styles.verdictMark} aria-hidden="true">
                <VerdictIcon pass={allPass} />
              </span>
              <span>
                {result.passCount} / {result.total} 组通过
              </span>
            </p>
          )}
          <ul className={styles.list}>
            {result.rows.map((row, i) => {
              const rowJudged = row.expected !== '';
              const pass = row.verdict === 'pass';
              return (
                <li key={i} className={styles.row}>
                  {rowJudged && (
                    <span
                      className={`${styles.mark} ${
                        pass ? styles.pass : styles.fail
                      }`}
                      role="img"
                      aria-label={pass ? '通过' : '未通过'}>
                      <VerdictIcon pass={pass} />
                    </span>
                  )}
                  <div className={styles.rowBody}>
                    {/*
                      通过的行「调用 → 返回值」压在同一行。
                      之前通过的行也并列打印「期望 / 实际」——
                      `[0,1]` 与 `[0, 1]` 只差一个空格，看着像不一致，
                      读者还得自己判断这一行到底过没过。

                      没判过的（自己输的参数 / 无期望的 stdin）也只给「输出」；
                      出错时不摆这块 —— 那行「输出」只会是 traceback 的最后一行，
                      下面的完整 traceback 才是要读的。
                    */}
                    <div className={styles.line}>
                      <code className={styles.call}>{row.call}</code>
                      {rowJudged && pass && (
                        <>
                          <span className={styles.arrow}>→</span>
                          <code className={styles.actual}>{row.actual}</code>
                        </>
                      )}
                      {!rowJudged && row.verdict !== 'error' && (
                        <>
                          <span className={styles.arrow}>→</span>
                          <code className={styles.actual}>{row.actual}</code>
                        </>
                      )}
                    </div>
                    {row.note && <div className={styles.note}>{row.note}</div>}
                    {rowJudged && !pass && (
                      <div className={styles.diff}>
                        <span className={styles.diffItem}>
                          <span className={styles.diffLabel}>期望</span>
                          <code>{row.expected}</code>
                        </span>
                        <span className={styles.diffItem}>
                          <span className={styles.diffLabel}>实际</span>
                          <code className={styles.bad}>{row.actual}</code>
                        </span>
                      </div>
                    )}
                    {row.verdict !== 'pass' && row.reason && (
                      <pre className={styles.reason}>
                        <code>{row.reason}</code>
                      </pre>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {showOutput && (
        <pre className={styles.output}>
          <code>{result.output}</code>
        </pre>
      )}

      {result?.error && (
        <pre className={styles.error}>
          <code>{result.error}</code>
        </pre>
      )}
      {result?.driverError && (
        <pre className={styles.error}>
          <code>{result.driverError}</code>
        </pre>
      )}

      <JudgeReport judge={judge} />
    </div>
  );
}
