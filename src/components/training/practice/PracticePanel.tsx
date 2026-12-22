/**
 * 练习页的编辑器面板（React 孤岛）。
 *
 * 只负责「写代码 → 跑样例 / 自测 → 可选提交评测」这一块：
 * - 源码不由题解带过来，初始只有入口签名骨架；
 * - 草稿按题目存在 localStorage，离开再回来能接着写；
 * - 运行和判定复用题解页同一套 runner / compare / judge，不另写口径。
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import CodeEditor from '../pyrunner/CodeEditor';
import {analyzeSnippet, normalizeCode, samplesFit} from '../pyrunner/snippet';
import {
  JudgeReport,
  JudgeSubmit,
  useJudge,
} from '../judge/JudgePanel';
import type {
  DesignSample,
  PySample,
  RunMode,
  RunOutcome,
  SampleRow,
  StdinSample,
} from '../pyrunner/runner';
import runnerStyles from '../pyrunner/styles.module.css';
import {PRACTICE_DRAFT_PREFIX} from './storage';
import styles from './styles.module.css';

const INDEX_URL_PATH = '/pyodide/';

type Phase = 'idle' | 'loading' | 'running';

export interface PracticePanelProps {
  kind: 'call' | 'design' | 'stdin';
  starter: string;
  samples: PySample[];
  stdinSamples: StdinSample[];
  designSamples: DesignSample[];
  entryName: string | null;
  judgeId: string | null;
  problemKey: string;
}

function VerdictIcon({pass}: {pass: boolean}): ReactNode {
  return (
    <svg
      className={runnerStyles.verdictIcon}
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
    mql.addListener(update);
    return () => mql.removeListener(update);
  }, []);
  return fine;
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

function readDraft(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeDraft(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 隐私模式 / 配额满：草稿保存失败不影响做题 */
  }
}

export default function PracticePanel({
  kind,
  starter,
  samples,
  stdinSamples,
  designSamples,
  entryName,
  judgeId,
  problemKey,
}: PracticePanelProps): ReactNode {
  const indexUrl = useBaseUrl(INDEX_URL_PATH);
  const storageKey = PRACTICE_DRAFT_PREFIX + problemKey;
  const [code, setCode] = useState(starter);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<RunOutcome | null>(null);
  const [editing, setEditing] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    line?: number;
    nonce: number;
  } | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState(() => {
    if (kind === 'stdin') return stdinSamples[0]?.stdin ?? '';
    if (kind === 'call') return samples[0]?.args.join(', ') ?? '';
    return '';
  });
  const [copied, setCopied] = useState(false);
  const finePointer = useFinePointer();
  const focusNonce = useRef(0);
  const copyTimer = useRef<number | null>(null);
  const codeRef = useRef(code);
  const draftLoadedRef = useRef(false);
  codeRef.current = code;
  draftLoadedRef.current = draftLoaded;

  const judge = useJudge(judgeId);

  // 读草稿放在挂载后：React 孤岛本身就只在浏览器挂载，SSR 不参与。
  useEffect(() => {
    const saved = readDraft(storageKey);
    if (saved !== null) setCode(saved);
    setDraftLoaded(true);
  }, [storageKey]);

  // 输入时防抖写；卸载时再补一次，避免刚敲完就切走时丢最后几个字符。
  useEffect(() => {
    if (!draftLoaded) return;
    const timer = window.setTimeout(() => writeDraft(storageKey, code), 350);
    return () => window.clearTimeout(timer);
  }, [code, draftLoaded, storageKey]);
  useEffect(
    () => () => {
      if (draftLoadedRef.current) writeDraft(storageKey, codeRef.current);
    },
    [storageKey],
  );

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const analysis = useMemo(
    () => (kind === 'call' ? analyzeSnippet(code, entryName) : null),
    [kind, code, entryName],
  );
  const entry = analysis?.entry ?? null;

  const canRunSamples = useMemo(() => {
    if (kind === 'call') {
      return Boolean(
        entry &&
          analysis?.runnable &&
          samplesFit(
            entry,
            samples.map((s) => s.args),
          ),
      );
    }
    if (kind === 'design') return designSamples.length > 0;
    return stdinSamples.length > 0;
  }, [kind, entry, analysis, samples, designSamples, stdinSamples]);

  const hasManual = kind === 'stdin' || (kind === 'call' && Boolean(entry));
  const manualNeedsText =
    kind === 'call' && entry ? entry.requiredCount > 0 : kind === 'stdin';

  const sampleCount = useMemo(() => {
    if (kind === 'call') return samples.length;
    if (kind === 'design') return designSamples.length;
    return stdinSamples.length;
  }, [kind, samples, designSamples, stdinSamples]);

  const run = useCallback(
    async (task: () => Promise<RunOutcome>) => {
      if (phase !== 'idle') return;
      setPhase('loading');
      setResult(null);
      try {
        const outcome = await task();
        setResult(outcome);
      } finally {
        setPhase('idle');
      }
    },
    [phase],
  );

  const runSamples = useCallback(async (): Promise<RunOutcome> => {
    const {runSnippet} = await import('../pyrunner/runner');
    if (kind === 'call') {
      if (!entry) return emptyOutcome();
      return runSnippet({
        code,
        entry,
        mode: {type: 'samples', samples, textCompare: samples[0]?.textCompare === true},
        indexUrl,
        onPhase: setPhase,
      });
    }
    if (kind === 'design') {
      return runSnippet({
        code,
        entry: null,
        mode: {type: 'design', samples: designSamples},
        indexUrl,
        onPhase: setPhase,
      });
    }

    // stdin 的每条样例要各自起一次进程；合并成一张结果表，和题解页一样只判一次。
    const combined = emptyOutcome();
    for (let i = 0; i < stdinSamples.length; i += 1) {
      const sample = stdinSamples[i];
      const out = await runSnippet({
        code,
        entry: null,
        mode: {type: 'stdin', stdin: sample.stdin, expected: sample.expected},
        indexUrl,
        onPhase: setPhase,
      });
      if (out.error) {
        combined.error = out.error;
        combined.errorLines = out.errorLines;
        break;
      }
      if (out.driverError) combined.driverError ||= out.driverError;
      if (out.output) {
        combined.output = combined.output ? `${combined.output}\n${out.output}` : out.output;
      }
      for (const row of out.rows) {
        combined.rows.push({...row, call: `样例 ${i + 1}（stdin）`});
      }
    }
    combined.passCount = combined.rows.filter((r) => r.verdict === 'pass').length;
    combined.total = combined.rows.length;
    return combined;
  }, [kind, code, entry, samples, designSamples, stdinSamples, indexUrl]);

  const runManual = useCallback(async (): Promise<RunOutcome> => {
    const {runSnippet} = await import('../pyrunner/runner');
    if (kind === 'stdin') {
      return runSnippet({
        code,
        entry: null,
        mode: {type: 'stdin', stdin: customText, expected: ''},
        indexUrl,
        onPhase: setPhase,
      });
    }
    if (!entry) return emptyOutcome();
    return runSnippet({
      code,
      entry,
      mode: {type: 'manual', argsText: customText},
      indexUrl,
      onPhase: setPhase,
    });
  }, [kind, code, entry, customText, indexUrl]);

  const runCurrent = useCallback(() => {
    if (phase !== 'idle') return;
    if (canRunSamples && sampleCount > 0) {
      void run(runSamples);
    } else if (hasManual && !(manualNeedsText && !customText.trim())) {
      void run(runManual);
    }
  }, [
    phase,
    canRunSamples,
    sampleCount,
    hasManual,
    manualNeedsText,
    customText,
    run,
    runSamples,
    runManual,
  ]);

  const handleCodeChange = useCallback((next: string) => {
    setCode(next);
    setResult(null);
  }, []);

  const restoreStarter = useCallback(() => {
    setCode(starter);
    setResult(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      /* 同上 */
    }
  }, [starter, storageKey]);

  const copyCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 剪贴板不可用时不打扰 */
    }
  }, [code]);

  const requestFocus = useCallback((line?: number) => {
    focusNonce.current += 1;
    setFocusRequest({line, nonce: focusNonce.current});
  }, []);

  const enterEdit = useCallback(() => {
    setEditing(true);
    requestFocus();
  }, [requestFocus]);

  const toggleEditing = useCallback(() => {
    if (editing) {
      setEditing(false);
      return;
    }
    enterEdit();
  }, [editing, enterEdit]);

  const modified = normalizeCode(code) !== normalizeCode(starter);
  const lineCount = useMemo(() => normalizeCode(code).split('\n').length, [code]);
  const errorLines = result?.errorLines ?? [];
  const errorLine = errorLines[0];

  const jumpToError = useCallback(() => {
    if (!errorLine) return;
    setEditing(true);
    requestFocus(errorLine);
  }, [errorLine, requestFocus]);

  const judgedRows = result?.rows.filter((r) => r.expected !== '') ?? [];
  const judged = judgedRows.length > 0;
  const allPass = judged && judgedRows.every((r) => r.verdict === 'pass');
  const busy = phase !== 'idle';
  const showOutput =
    result !== null && result.rows.length === 0 && Boolean(result.output);

  let statusNode: ReactNode = null;
  if (busy) {
    statusNode = (
      <span className={runnerStyles.editorStatus} data-tone="busy">
        {phase === 'loading' ? '加载中…' : '运行中…'}
      </span>
    );
  } else if (result?.error) {
    statusNode = errorLine ? (
      <button
        type="button"
        className={runnerStyles.editorStatus}
        data-tone="error"
        onClick={jumpToError}
        title="跳到出错行">
        第 {errorLine} 行有错
      </button>
    ) : (
      <span className={runnerStyles.editorStatus} data-tone="error">
        运行出错
      </span>
    );
  } else if (judged) {
    statusNode = (
      <button
        type="button"
        className={runnerStyles.editorStatus}
        data-tone={allPass ? 'pass' : 'fail'}
        onClick={() =>
          document
            .getElementById(`practice-result-${problemKey}`)
            ?.scrollIntoView({block: 'center', behavior: 'smooth'})
        }
        aria-label={`${allPass ? '全部通过' : '有样例未通过'}：${result?.passCount} / ${result?.total}`}
        title="查看每条样例">
        <VerdictIcon pass={allPass} />
        <span>
          {result?.passCount} / {result?.total}
        </span>
      </button>
    );
  } else if (kind === 'call' && !entry) {
    statusNode = (
      <span className={runnerStyles.editorStatus} data-tone="muted">
        还没有实现入口函数
      </span>
    );
  }

  const toolbar = (
    <div className={styles.toolbar} role="toolbar" aria-label="练习代码编辑器">
      <span className={runnerStyles.editorLang}>
        Python
        <span className={runnerStyles.editorMeta}> · {lineCount} 行</span>
      </span>
      {statusNode}
      <span className={runnerStyles.spacer} />
      <button
        type="button"
        className={runnerStyles.editorBtn}
        onClick={() => void copyCode()}>
        {copied ? '已复制' : '复制'}
      </button>
      <button
        type="button"
        className={runnerStyles.editorBtn}
        onClick={runCurrent}
        disabled={
          busy ||
          (!canRunSamples &&
            (!hasManual || (manualNeedsText && !customText.trim())))
        }>
        {busy ? '运行中…' : '运行'}
      </button>
      {modified && (
        <button
          type="button"
          className={runnerStyles.editorBtn}
          onClick={restoreStarter}
          title="丢弃已写代码，恢复初始模板">
          还原模板
        </button>
      )}
      {!finePointer && (
        <button
          type="button"
          className={runnerStyles.editorBtn}
          onClick={toggleEditing}
          aria-pressed={editing}>
          {editing ? '完成' : '编辑'}
        </button>
      )}
    </div>
  );

  const hint = !draftLoaded
    ? ''
    : kind === 'call' && !entry
      ? '先按初始模板的类名和方法名实现入口，才能跑样例。'
      : canRunSamples
        ? `样例 ${sampleCount} 组 · 草稿自动保存在本机`
        : kind === 'call' && samples.length === 0
          ? '本题没有自带样例，可在下方输入参数运行；草稿自动保存在本机'
          : '草稿自动保存在本机';

  return (
    <section
      className={`${runnerStyles.editorPanel} ${styles.panel}`}
      data-testid="practice-panel">
      {toolbar}
      <div className={styles.editorWrap}>
        <CodeEditor
          value={code}
          editable={finePointer || editing}
          errorLines={errorLines}
          onChange={handleCodeChange}
          onRun={runCurrent}
          onRequestEdit={enterEdit}
          focusRequest={focusRequest}
        />
      </div>

      <div className={runnerStyles.actions}>
        {canRunSamples && sampleCount > 0 && (
          <button
            type="button"
            className={runnerStyles.primary}
            onClick={() => void run(runSamples)}
            disabled={busy}
            data-busy={busy || undefined}
            data-testid="practice-run">
            {busy ? (
              phase === 'loading' ? '加载中…' : '运行中…'
            ) : (
              <>
                <span className={runnerStyles.play} aria-hidden="true">
                  ▶
                </span>
                跑样例（{sampleCount}）
              </>
            )}
          </button>
        )}

        {hasManual && canRunSamples && (
          <button
            type="button"
            className={runnerStyles.ghost}
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}>
            {customOpen ? '收起输入' : '自定义输入'}
          </button>
        )}

        <span className={runnerStyles.spacer} />
        {judge.problem?.languages.includes('python') && (
          <span className={runnerStyles.sep} aria-hidden="true" />
        )}
        <JudgeSubmit judge={judge} code={code} />
      </div>

      {hasManual && (customOpen || !canRunSamples) && (
        <div className={runnerStyles.custom}>
          {kind === 'stdin' ? (
            <textarea
              className={runnerStyles.stdin}
              value={customText}
              rows={Math.min(4, customText.split('\n').length || 1)}
              placeholder={'stdin 内容（可多行）'}
              spellCheck={false}
              onChange={(e) => {
                setCustomText(e.target.value);
              }}
              aria-label="标准输入"
            />
          ) : (
            <input
              type="text"
              className={runnerStyles.args}
              value={customText}
              placeholder={
                entry && entry.paramNames.length > 0
                  ? `依次填 ${entry.paramNames.join(', ')}，用逗号或空格隔开`
                  : '填调用参数'
              }
              onChange={(e) => {
                setCustomText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy && !(manualNeedsText && !customText.trim())) {
                  void run(runManual);
                }
              }}
              aria-label="调用参数"
            />
          )}
          <button
            type="button"
            className={
              canRunSamples ? runnerStyles.secondary : runnerStyles.primary
            }
            onClick={() => void run(runManual)}
            disabled={busy || (manualNeedsText && !customText.trim())}
            data-testid="practice-run-custom">
            {busy ? '运行中…' : '▶ 运行'}
          </button>
        </div>
      )}

      {result !== null && result.rows.length > 0 && (
        <div
          id={`practice-result-${problemKey}`}
          className={runnerStyles.results}
          data-verdict={judged ? (allPass ? 'pass' : 'fail') : undefined}
          data-testid="practice-result">
          {judged && (
            <p className={runnerStyles.summary}>
              <span className={runnerStyles.verdictMark} aria-hidden="true">
                <VerdictIcon pass={allPass} />
              </span>
              <span>
                {result.passCount} / {result.total} 组通过
              </span>
            </p>
          )}
          <ul className={runnerStyles.list}>
            {result.rows.map((row, i) => (
              <ResultRow key={i} row={row} />
            ))}
          </ul>
        </div>
      )}

      {showOutput && (
        <pre className={runnerStyles.output}>
          <code>{result.output}</code>
        </pre>
      )}
      {result?.error && (
        <pre className={runnerStyles.error}>
          <code>{result.error}</code>
        </pre>
      )}
      {result?.driverError && (
        <pre className={runnerStyles.error}>
          <code>{result.driverError}</code>
        </pre>
      )}

      <JudgeReport judge={judge} />
      {hint && <p className={styles.hint}>{hint}</p>}
    </section>
  );
}

function ResultRow({row}: {row: SampleRow}): ReactNode {
  const rowJudged = row.expected !== '';
  const pass = row.verdict === 'pass';
  return (
    <li className={runnerStyles.row}>
      {rowJudged && (
        <span
          className={`${runnerStyles.mark} ${pass ? runnerStyles.pass : runnerStyles.fail}`}
          role="img"
          aria-label={pass ? '通过' : '未通过'}>
          <VerdictIcon pass={pass} />
        </span>
      )}
      <div className={runnerStyles.rowBody}>
        <div className={runnerStyles.line}>
          <code className={runnerStyles.call}>{row.call}</code>
          {rowJudged && pass && (
            <>
              <span className={runnerStyles.arrow}>→</span>
              <code className={runnerStyles.actual}>{row.actual}</code>
            </>
          )}
          {!rowJudged && row.verdict !== 'error' && (
            <>
              <span className={runnerStyles.arrow}>→</span>
              <code className={runnerStyles.actual}>{row.actual}</code>
            </>
          )}
        </div>
        {row.note && <div className={runnerStyles.note}>{row.note}</div>}
        {rowJudged && !pass && (
          <div className={runnerStyles.diff}>
            <span className={runnerStyles.diffItem}>
              <span className={runnerStyles.diffLabel}>期望</span>
              <code>{row.expected}</code>
            </span>
            <span className={runnerStyles.diffItem}>
              <span className={runnerStyles.diffLabel}>实际</span>
              <code className={runnerStyles.bad}>{row.actual}</code>
            </span>
          </div>
        )}
        {row.verdict !== 'pass' && row.reason && (
          <pre className={runnerStyles.reason}>
            <code>{row.reason}</code>
          </pre>
        )}
      </div>
    </li>
  );
}
