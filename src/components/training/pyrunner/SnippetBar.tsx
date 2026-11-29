/**
 * 代码块下方的运行条。
 *
 * ## 位置：为什么在下方而不是右上角
 *
 * 查了几家做「散文里跑代码」的成熟项目，位置约定高度一致：
 *
 * | 项目 | 入口位置 |
 * |---|---|
 * | Jupyter Book / MyST-NB（散文内嵌可执行 cell） | cell 下方 |
 * | PyScript | 代码正下方一条 Run 按钮带 |
 * | sphinx-execution | 每个代码块正下方一个 Play |
 * | docusaurus-theme-live-codeblock | `.playgroundToolbar`，块下方，opacity .5 → 悬停 1 |
 *
 * 右上角那排位置是复制/换行按钮的地盘，整条运行条塞进去会挤成一团；
 * 而且读者在代码块里的第一反应是「读完这段」，不是「点右上角」。
 * 所以主栏放在下方，**只有**次要块用右上角一个图标（见下一节）。
 *
 * ## 两条形态：主栏 / 右上角图标
 *
 * 「完整代码实现」是这一页的主代码，整条摆出来：
 *
 * ```
 * ▶ 跑样例 3   自定义输入          还原 改代码 │ 提交评测  LeetCode · 25/63 测试点
 * ```
 *
 * 其余块（思路 / 暴力 / 易错点）只在**代码块右上角**留一个 ▶，位置在复制
 * 按钮左边，hover 代码块才淡入 —— 静态时一个像素都不占。点过之后它变成
 * ✓ / ✗，结果卡片落在代码块下方，动作行（自定义输入 / 改代码）这时才出现。
 *
 * 为什么不干脆删掉这些块上的运行条：思路块常常是同一题的另一解法，读者
 * 读到一半就想验一下。删掉是减能力，图标是减注意力 —— 见 emphasis。
 *
 * ## 为什么不再假设「继承了代码块配色」
 *
 * 这套组件原先跑在 Docusaurus 的 theme-code-block 容器**内部**，靠容器上的
 * `--prism-*` 变量自动跟随配色。VuePress 这边是 fence 之后独立的
 * `react-mount`（代码块的兄弟节点），继承不到任何东西 —— 所以样式显式取
 * `--code-c-bg` / `--code-c-text`，见 styles.module.css 的文件头。
 *
 * ## 片段不给按钮
 *
 * 一篇题解平均 3.2 个代码块，其中约 55% 是易错点小节里的单行对比、
 * 带 `...` 的伪代码。给它们挂按钮，读者点下去只会看到 NameError，
 * 于是得出「这功能不可靠」的结论 —— 比没有更糟。留白本身就是信号。
 */

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {PySample, StdinSample} from '@site/plugins/py-samples';
import {analyzeSnippet, samplesFit} from './snippet';
import {isUsableExpected} from './compare';
import {JudgeReport, JudgeSubmit, useJudge} from '../judge/JudgePanel';
import {
  asCallArgument,
  usableSamples,
  type RunMode,
  type RunOutcome,
} from './runner';
import styles from './styles.module.css';

// CodeMirror 有几百 KB，且只有点「改代码」的人才需要 —— 动态加载，
// 不点的人一个字节都不下载。
const CodeEditor = lazy(() => import('./CodeEditor'));

/** Python 运行时自托管目录 */
const INDEX_URL_PATH = '/pyodide/';

interface Props {
  /** 代码块源码，来自 CodeBlock 的 metadata.code（已剥掉高亮注释） */
  code: string;
  samples: PySample[];
  stdinSamples: StdinSample[];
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
   * - `primary`（完整代码实现）：整条摆出来，实心「跑样例」+ 提交评测；
   * - `inline`（思路 / 暴力 / 易错点）：不占版面，只在代码块右上角留一个
   *   ▶ 图标，hover 代码块才淡入 —— 静态时和复制按钮同一档。
   */
  emphasis?: 'primary' | 'inline';
}

type Phase = 'idle' | 'loading' | 'running';

export default function SnippetBar({
  code,
  samples,
  stdinSamples,
  entryName,
  judgeId,
  emphasis = 'primary',
}: Props): ReactNode {
  const indexUrl = useBaseUrl(INDEX_URL_PATH);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<RunOutcome | null>(null);
  /** 用户改过的代码；null 表示「没改过，跑的就是页面上的源码」 */
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  /** 「自定义输入」是否展开。默认收起，见下面的 customVisible */
  const [customOpen, setCustomOpen] = useState(false);
  /**
   * 输入框初值：程序块给第一组样例的 stdin，其余给第一组样例的参数。
   * 只在首次挂载时填（下面的 useEffect），读者改过之后不要覆盖回去。
   */
  const [customText, setCustomText] = useState('');

  const judge = useJudge(judgeId ?? null);

  const inline = emphasis === 'inline';
  const barRef = useRef<HTMLDivElement>(null);
  /**
   * 上面那个代码块（`.react-mount` 的前一个兄弟）。
   *
   * 两处要用它：inline 版的 ▶ portal 进去；编辑态把 CodeMirror portal 进去，
   * 让代码块**本身**变成可编辑的。找不到（结构变了、被别的容器包了一层）就
   * 退回条子里的普通摆放 —— 宁可难看，不能把功能弄丢。
   */
  const [codeBlock, setCodeBlock] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const host = barRef.current?.closest('.react-mount')?.previousElementSibling;
    setCodeBlock(
      host instanceof HTMLElement && /(^|\s)language-/.test(host.className)
        ? host
        : null,
    );
  }, []);

  /** 改过的代码（与源码不同）—— 改过就不再提供「完成」，只留「还原」 */
  const modified = edited !== null && edited !== code;
  const editorOn = editing;
  /**
   * 编辑器挂载必须排在「藏 pre」之后。
   *
   * CM 在挂载那一刻量一次视口；如果先挂编辑器、再把父容器里 1248px 的 `<pre>`
   * 藏掉，它会停在旧视口上 —— 表现是只渲染前 20 来行、中间整段空白。
   * 所以：layout effect 先打标记（pre 立刻消失，且赶在本帧绘制前），
   * 下一帧的 effect 再把编辑器挂上去。
   */
  const [editorReady, setEditorReady] = useState(false);
  /**
   * 进编辑态前量到的代码块高度，交给 CodeEditor 当初始高度。
   *
   * CM 在一个高度为 0 的容器里初始化时，会把「未被渲染的行」按默认 14px 估，
   * 于是整块比静态版本矮、中间还空一段（`.cm-gap`）。先给它一个真实高度的
   * 盒子，量完再放开成 auto，就回到正常了。
   */
  const [startHeight, setStartHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!codeBlock) {
      return;
    }
    if (editorOn) {
      setStartHeight(Math.round(codeBlock.getBoundingClientRect().height));
      codeBlock.setAttribute('data-snippet-editing', '');
    } else {
      setStartHeight(null);
      codeBlock.removeAttribute('data-snippet-editing');
    }
    return () => {
      codeBlock.removeAttribute('data-snippet-editing');
    };
  }, [codeBlock, editorOn]);

  useEffect(() => {
    setEditorReady(editorOn);
  }, [editorOn]);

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
    if (canRunStdin) {
      return {
        type: 'stdin',
        stdin: usableStdin[0].stdin,
        expected: usableStdin[0].expected,
      };
    }
    return null;
  }, [entry, canRunSamples, derivedCallSamples, canRunStdin, usableStdin]);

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

  // 不可运行的片段：什么都不渲染
  if (!analysis.runnable || !entry) {
    return null;
  }

  const busy = phase !== 'idle';
  // 这两个依赖 entry，必须放在上面的守卫之后 —— 片段的 entry 是 null
  const showCustomInput = entry.paramNames.length > 0 || canRunStdin;
  /**
   * 自己输入时空着就别让读者点出一个
   * `missing 1 required positional argument` 的 traceback —— 那看着像代码写错了。
   * 零参数函数（HJ150 的 `def backtrack():`）本来就不需要填，按钮必须可点。
   */
  const needCustom =
    customMode.type === 'manual' &&
    entry.requiredCount > 0 &&
    !customText.trim();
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
  const sampleCount = derivedCallSamples.length;
  const chipState = busy
    ? 'busy'
    : result?.error
      ? 'error'
      : judged
        ? allPass
          ? 'pass'
          : 'fail'
        : undefined;
  const chipGlyph =
    chipState === 'pass'
      ? '✓'
      : chipState === 'fail'
        ? '✗'
        : chipState === 'error'
          ? '!'
          : '▶';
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
  /** inline 版的动作行只在「跑过」或「正在改代码」时出现 */
  const showActions = !inline || !chipReady || result !== null || editing;

  /** 收起编辑器（只在没改动时可用；改过就只能「还原」） */
  const closeEditor = useCallback(() => {
    if (modified) {
      return;
    }
    setEditing(false);
  }, [modified]);

  /** 还原：丢弃修改，连同编辑器一起收回去，代码块回到高亮版本 */
  const restoreCode = useCallback(() => {
    setEdited(null);
    setEditing(false);
  }, []);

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
              {chipState === 'busy' ? '' : chipGlyph}
            </span>
          </button>,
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
                  ▶ 跑样例
                  {sampleCount > 0 && (
                    <span className={styles.count}>{sampleCount}</span>
                  )}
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

          {modified && (
            <button
              type="button"
              className={styles.ghost}
              onClick={restoreCode}>
              还原
            </button>
          )}
          {/* 改过之后没有「完成」：编辑器就是显示态，只有「还原」能回去 */}
          {!modified && (
            <button
              type="button"
              className={styles.ghost}
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editorOn}>
              {editorOn ? '完成' : '改代码'}
            </button>
          )}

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
                  : `依次填 ${entry.paramNames.join(', ')}`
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

      {/*
        编辑态：编辑器直接长在代码块里（portal），代码块自己的 `<pre>` 被
        CSS 藏掉 —— 「改代码」= 这段代码变成可编辑，而不是下面多出一个卡片。
        找不到代码块节点时退回条子内（很少见，但功能不能丢）。
      */}
      {editorOn &&
        (codeBlock ? (
          editorReady &&
          createPortal(
            <Suspense
              fallback={<p className={styles.loading}>正在加载编辑器…</p>}>
              <CodeEditor
                inPlace
                startHeight={startHeight}
                value={edited ?? code}
                errorLines={result?.errorLines ?? []}
                onChange={setEdited}
                onClose={closeEditor}
                // 编辑器里的 Cmd+Enter 跑「跑样例」；没有样例时退到自定义输入
                onRun={
                  busy
                    ? undefined
                    : sampleMode
                      ? () => void doRun(sampleMode)
                      : needCustom
                        ? undefined
                        : () => void doRun(customMode)
                }
              />
            </Suspense>,
            codeBlock,
          )
        ) : (
          <Suspense
            fallback={<p className={styles.loading}>正在加载编辑器…</p>}>
            <CodeEditor
              startHeight={startHeight}
              value={edited ?? code}
              errorLines={result?.errorLines ?? []}
              onChange={setEdited}
              onClose={closeEditor}
              onRun={
                busy
                  ? undefined
                  : sampleMode
                    ? () => void doRun(sampleMode)
                    : needCustom
                      ? undefined
                      : () => void doRun(customMode)
              }
            />
          </Suspense>
        ))}

      {editorOn && (
        <p className={styles.editorHint}>
          Cmd/Ctrl + Enter 运行
          {modified ? ' · 改过之后只能「还原」' : ' · Esc 收起'}
        </p>
      )}

      {result !== null && result.rows.length > 0 && (
        <div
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
              <span className={styles.verdictMark}>
                {allPass ? '✓' : '✗'}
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
                      }`}>
                      {pass ? '✓' : '✗'}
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
