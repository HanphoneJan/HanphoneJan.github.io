/**
 * Python 3.9 兼容性闸门。
 *
 * ## 为什么需要它
 *
 * 站点有两个 Python 运行时：
 *
 * - 浏览器里的「▶ 运行」是 **Pyodide / CPython 3.14**；
 * - 线上判题后端按 **Python 3.9** 执行提交。
 *
 * 所以「浏览器能跑」不等于「提交能过」。2026-12 之前
 * `check:runbar` 只在 Pyodide 里验样例，P5920 的 `int.bit_count()`
 * （3.10+）在浏览器全绿、提交判题必然 RE —— 这类错不会让构建失败，
 * 只能显式挡住。
 *
 * ## 四层检查
 *
 * 1. **静态解析**：`## 完整代码实现` 里的每个 Python 块 + 题解 `.py` 快照，
 *    用 3.9 的语法解析（`ast.parse(feature_version=(3,9))`）。
 * 2. **API 名单**：`int.bit_count`、`zip(strict=)`、`Counter.total()`、
 *    `X | Y` 运行时注解等 3.10+ 用法。语法解析抓不到这些 —— 它们在 3.9
 *    能解析，运行到那一步才炸。
 * 3. **定义阶段**：每个完整代码块在真 3.9 下 `exec` 一次（`__name__`
 *    不是 `__main__`），抓 import / 注解 / 类定义错误。
 * 4. **运行阶段**：
 *    - 复用 `check:runbar` 的样例抽取 + 驱动 + 比较，把执行器换成 CPython 3.9；
 *    - `--judge-data <dir>` 时对每个评测包跑 active 测试点，function/script
 *      走包里的 `harness.py`，stdin 走真实标准输入。这一层是「每篇完整代码」
 *      最强的验证。
 *
 * ## 跑法
 *
 * ```bash
 * pnpm check:py39                    # 静态 + 定义 + 可见样例（CI 用）
 * pnpm check:py39 -- --judge-data /home/hanphone/develop-projects/hanphone-blog/judge-server/data/problems
 * pnpm check:py39 -- --only P5920 --jobs 8
 * ```
 *
 * 默认解释器是 `python3.9`，可用 `--python <path>` 或 `PYTHON39` 覆盖。
 * 必须是 3.9.x；传 3.10+ 会直接报错，避免「用新版验旧版」。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {
  crossCheckEntryName,
  extractDocSamples,
  extractSignature,
  section,
} from '../plugins/py-samples';
import {analyzeSnippet, callTarget, nodeParams} from '../src/components/training/pyrunner/snippet';
import {buildCallDriver, buildPrelude} from '../src/components/training/pyrunner/driver';
import {compare, isUsableExpected} from '../src/components/training/pyrunner/compare';
import {sampleCase, usableSamples, usesDummyHead} from '../src/components/training/pyrunner/runner';
import {readFrontMatter} from '../.vuepress/paths';
import {judgeIdOf} from '../src/components/training/judge/id';
import type {SnippetEntry} from '../src/components/training/pyrunner/snippet';

const ROOT = process.cwd();
const PROBLEMS = path.join(ROOT, 'code-training', 'docs', 'problems');

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function has(name: string): boolean {
  return process.argv.includes(name);
}

// 传相对路径时先转绝对：后面跑定义/样例会 cwd 到临时目录，相对路径会失效。
// 只传命令名（python3.9）时保持原样，交给 PATH 解析。
const PYTHON_RAW = arg('--python') ?? process.env.PYTHON39 ?? 'python3.9';
const PYTHON = PYTHON_RAW.includes('/') ? path.resolve(PYTHON_RAW) : PYTHON_RAW;
const JOBS = Math.max(1, Number(arg('--jobs') ?? 4));
const ONLY = (arg('--only') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const JUDGE_DATA = arg('--judge-data');

let failures = 0;

function fail(where: string, detail: string): void {
  failures++;
  console.log(`  ✗ ${where}: ${detail}`);
}

function ok(where: string, detail: string): void {
  console.log(`  ✓ ${where}: ${detail}`);
}

function skipPhase(name: string): boolean {
  return has(`--no-${name}`);
}

// ---------------------------------------------------------------------------
// 文档与代码块
// ---------------------------------------------------------------------------

interface Doc {
  file: string;
  rel: string;
  md: string;
  judgeId: string;
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else if (entry.name.endsWith('.md')) {
      out.push(full);
    }
  }
  return out.sort();
}

/** `## 完整代码实现` 里的**全部** Python 块（不是只取第一个）。 */
export function allPythonBlocks(md: string, heading: string): Array<{line: number; index: number; code: string}> {
  const sec = section(md, heading);
  if (!sec) {
    return [];
  }
  const out: Array<{line: number; index: number; code: string}> = [];
  // 与 py-samples 的 pythonBlock 保持同一种围栏写法；这里要全部，所以用 g。
  const re = /^```(?:python|py)[ \t]*\n([\s\S]*?)^```/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sec)) !== null) {
    out.push({
      line: sec.slice(0, m.index).split('\n').length,
      index: out.length + 1,
      code: m[1].trim(),
    });
  }
  return out;
}

/**
 * 3.9 的 tokenizer 对超长行 + 多字节字符会误报 Non-UTF-8
 * （`__lc__.cache[...]` 把整段代码塞进一行，P5414/P4760 正好踩中）。
 * 这里不用 buildPrelude 的 linecache 行：代码另写 `code.py`，
 * 让 traceback 自己从磁盘读源码，既避开长行也拿到真实行号。
 */
function runnerPrelude(): string {
  return buildPrelude({filename: 'code.py', code: '', stdin: ''}).replace(
    /^__lc__\.cache\[.*$/m,
    '__lc__.cache.pop("code.py", None)',
  );
}

function collectDocs(): Doc[] {
  return walk(PROBLEMS)
    .map((file) => {
      const md = fs.readFileSync(file, 'utf8');
      const fm = readFrontMatter(file);
      const docId = path.relative(path.join(ROOT, 'code-training', 'docs'), file).split(path.sep).join('/');
      return {
        file,
        rel: path.relative(ROOT, file),
        md,
        judgeId: judgeIdOf(fm, docId),
      };
    })
    .filter((d) => !ONLY.length || ONLY.some((o) => d.rel.includes(o)));
}

function pythonSnapshotFiles(): string[] {
  const out: string[] = [];
  const skipDirs = new Set(['docs', 'node_modules', 'machine-learning', 'templates', '.venv', 'dist']);
  const walkPy = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) {
          walkPy(path.join(dir, entry.name));
        }
      } else if (entry.name.endsWith('.py')) {
        out.push(path.join(dir, entry.name));
      }
    }
  };
  walkPy(path.join(ROOT, 'code-training'));
  for (const extra of ['main.py']) {
    const p = path.join(ROOT, extra);
    if (fs.existsSync(p)) out.push(p);
  }
  return out.sort();
}

// ---------------------------------------------------------------------------
// 进程
// ---------------------------------------------------------------------------

interface RunResult {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut: boolean;
}

function run(cmd: string, args: string[], opts: {cwd?: string; stdin?: string; timeoutMs?: number} = {}): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd ?? ROOT,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONHASHSEED: '0',
        PYTHONDONTWRITEBYTECODE: '1',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const max = 8 * 1024 * 1024;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, opts.timeoutMs ?? 10_000);
    child.stdout.on('data', (d: Buffer) => {
      if (stdout.length < max) stdout += d.toString('utf8');
    });
    child.stderr.on('data', (d: Buffer) => {
      if (stderr.length < max) stderr += d.toString('utf8');
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({stdout, stderr, code, timedOut});
    });
    child.stdin.end(opts.stdin ?? '');
  });
}

async function pool<T>(items: T[], jobs: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({length: Math.min(jobs, items.length)}, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

function tempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cleanup(dir: string): void {
  try {
    fs.rmSync(dir, {recursive: true, force: true});
  } catch {
    // Windows 上偶发占用；临时目录不影响结果
  }
}

// ---------------------------------------------------------------------------
// 1/2. 静态解析与 API 名单
// ---------------------------------------------------------------------------

interface Source {
  label: string;
  code: string;
}

const API_RULES: Array<[RegExp, string]> = [
  [/\.bit_count\s*\(/, 'int.bit_count() 是 3.10+，用 bin(x).count("1")'],
  [/\bCounter\([^)]*\)\.total\s*\(|\.total\s*\(\s*\)/, 'Counter.total() 是 3.10+'],
  [/\bitertools\.pairwise\s*\(|\bpairwise\s*\(/, 'itertools.pairwise() 是 3.10+'],
  [/\bzip\s*\([^)]*\bstrict\s*=/, 'zip(strict=) 是 3.10+'],
  [/\bbisect\.[a-z_]+\s*\([^)]*\bkey\s*=/, 'bisect 的 key= 是 3.10+'],
  [/@dataclass\s*\([^)]*\bslots\s*=\s*True/, 'dataclass(slots=True) 是 3.10+'],
  [/\bimport\s+tomllib\b|\bfrom\s+tomllib\b/, 'tomllib 是 3.11+'],
  [/\bExceptionGroup\b/, 'ExceptionGroup 是 3.11+'],
  [/\bexcept\s*\*/, 'except* 是 3.11+'],
  [/\basyncio\.timeout\s*\(/, 'asyncio.timeout() 是 3.11+'],
  [/\bTaskGroup\s*\(/, 'asyncio.TaskGroup 是 3.11+'],
  [/\bStrEnum\b/, 'enum.StrEnum 是 3.11+'],
  [/\btyping\.Self\b|\bSelf\b(?=\s*[\)\],:])/, 'typing.Self 是 3.11+'],
  [/\bdatetime\.UTC\b|\bUTC\b(?=\s*[\)\],:])/, 'datetime.UTC 是 3.11+'],
  [/\bitertools\.batched\s*\(|\bbatched\s*\(/, 'itertools.batched() 是 3.12+'],
  [/\bPath\([^)]*\)\.walk\s*\(|\.walk\s*\(/, 'pathlib.Path.walk() 是 3.12+'],
  [/\btyping\.override\b|@override\b/, 'typing.override 是 3.12+'],
  [/\bhashlib\.file_digest\s*\(/, 'hashlib.file_digest() 是 3.11+'],
  [/\bset_int_max_str_digits\b/, 'sys.set_int_max_str_digits() 是 3.11+'],
];

function apiHits(code: string): string[] {
  const hasFuture = /from\s+__future__\s+import\s+annotations/.test(code);
  const hits: string[] = [];
  code.split('\n').forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    for (const [re, why] of API_RULES) {
      if (re.test(line)) hits.push(`${i + 1}: ${why}`);
    }
    // 只认真正的注解位置。P5322 的 `Σ_{m | d}` 是数学公式，不能被当成
    // `int | None`；`def` 的返回/参数注解与变量注解两种写法各自判断。
    const isAnnotation =
      /^\s*(?:async\s+)?def\s+\w+\s*\(.*\)\s*->\s*[^:]+/.test(line) ||
      /^\s*\w+\s*:\s*[^=]+(?:\s*=|$)/.test(line);
    if (!hasFuture && isAnnotation && /[A-Za-z_\]\)]\s*\|\s*[A-Za-z_\[]/.test(line)) {
      hits.push(`${i + 1}: PEP 604 联合类型注解是 3.10+（用 Optional/Union，或加 __future__）`);
    }
    if (/(?:^|[^\w.])isinstance\s*\([^)]*\|/.test(line)) {
      hits.push(`${i + 1}: isinstance(x, A | B) 是 3.10+`);
    }
  });
  return hits;
}

async function staticPhase(docs: Doc[]): Promise<void> {
  const sources: Source[] = [];
  for (const doc of docs) {
    for (const block of allPythonBlocks(doc.md, '完整代码实现')) {
      sources.push({label: `${doc.rel}#${block.index}`, code: block.code});
    }
  }
  for (const file of pythonSnapshotFiles()) {
    sources.push({label: path.relative(ROOT, file), code: fs.readFileSync(file, 'utf8')});
  }

  console.log(`\n== 1. 3.9 语法解析（${sources.length} 个代码块/文件）==`);
  const dir = tempDir('py39-parse-');
  try {
    const payload = path.join(dir, 'sources.json');
    fs.writeFileSync(payload, JSON.stringify(sources));
    const script = [
      'import ast, json, sys',
      'data = json.load(open(sys.argv[1], encoding="utf-8"))',
      'out = []',
      'for item in data:',
      '    try:',
      '        ast.parse(item["code"], filename=item["label"], feature_version=(3, 9))',
      '    except SyntaxError as e:',
      '        out.append({"label": item["label"], "line": e.lineno, "msg": e.msg})',
      'print(json.dumps(out, ensure_ascii=False))',
    ].join('\n');
    const res = spawnSync(PYTHON, ['-c', script, payload], {
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 16 * 1024 * 1024,
    });
    if (res.status !== 0) {
      fail('ast.parse', res.stderr.trim().split('\n').slice(-1)[0] ?? '执行失败');
    } else {
      const bad = JSON.parse(res.stdout) as Array<{label: string; line: number; msg: string}>;
      if (!bad.length) {
        ok('ast.parse', `${sources.length} 个全部通过`);
      }
      for (const item of bad) {
        fail(`${item.label}:${item.line}`, item.msg);
      }
    }
  } finally {
    cleanup(dir);
  }

  console.log('\n== 2. 3.10+ API 名单 ==');
  let apiCount = 0;
  for (const src of sources) {
    for (const hit of apiHits(src.code)) {
      apiCount++;
      fail(src.label, hit);
    }
  }
  if (!apiCount) {
    ok('API', '没有命中 3.10+ 用法');
  }
}

// ---------------------------------------------------------------------------
// 3. 定义阶段
// ---------------------------------------------------------------------------

function definitionScript(): string {
  return [
    "__name__ = '__py39_check__'",
    runnerPrelude(),
    '__ns__ = dict(globals())',
    "__ns__['__name__'] = '__py39_check__'",
    "exec(compile(open('code.py', encoding='utf-8').read(), 'code.py', 'exec'), __ns__)",
  ].join('\n');
}

async function definePhase(docs: Doc[]): Promise<void> {
  console.log('\n== 3. 定义阶段（真 3.9 exec）==');
  const tasks: Array<{doc: Doc; line: number; index: number; code: string}> = [];
  for (const doc of docs) {
    for (const block of allPythonBlocks(doc.md, '完整代码实现')) {
      tasks.push({doc, line: block.line, index: block.index, code: block.code});
    }
  }
  let bad = 0;
  await pool(tasks, JOBS, async (task) => {
    const dir = tempDir('py39-def-');
    try {
      const label = `${task.doc.rel}:${task.index}`;
      fs.writeFileSync(path.join(dir, 'code.py'), task.code);
      const file = path.join(dir, 'check.py');
      fs.writeFileSync(file, definitionScript());
      const res = await run(PYTHON, [file], {cwd: dir, timeoutMs: 10_000});
      if (res.timedOut) {
        bad++;
        fail(label, '定义阶段超时（10s）');
      } else if (res.code !== 0) {
        bad++;
        const tail = (res.stderr.trim().split('\n').filter(Boolean).slice(-1)[0] ?? '非零退出').slice(0, 300);
        fail(label, tail);
      }
    } finally {
      cleanup(dir);
    }
  });
  if (!bad) {
    ok('定义阶段', `${tasks.length} 个完整代码块全部可 exec`);
  }
}

// ---------------------------------------------------------------------------
// 4a. 可见样例（与 check:runbar 同一套抽取/驱动/比较）
// ---------------------------------------------------------------------------

interface SampleFailure {
  doc: string;
  detail: string;
}

async function samplePhase(docs: Doc[]): Promise<void> {
  console.log('\n== 4a. 可见样例（CPython 3.9）==');
  let docsRun = 0;
  let casesRun = 0;
  let bad = 0;

  await pool(docs, JOBS, async (doc) => {
    const code = allPythonBlocks(doc.md, '完整代码实现')[0]?.code ?? '';
    if (!code) return;

    const sig = extractSignature(code);
    const entryName = crossCheckEntryName(doc.md, code, sig.method) ?? sig.method;
    const samples = usableSamples(
      extractDocSamples(doc.md, sig.paramNames, sig.requiredCount),
    );
    if (!samples.length) return;

    const analysis = analyzeSnippet(code, entryName);
    if (!analysis.runnable || !analysis.entry) return;
    const entry = analysis.entry as SnippetEntry;
    if (!entry.paramNames.length) return;

    const cases = samples.map((s) => sampleCase(s.args, entry));
    const dir = tempDir('py39-sample-');
    try {
      const resultPath = path.join(dir, 'result.json');
      const driver = buildCallDriver(
        cases,
        callTarget(entry),
        nodeParams(entry, code),
        false,
        usesDummyHead(code),
        false,
      );
      fs.writeFileSync(path.join(dir, 'code.py'), code);
      const script = [
        runnerPrelude(),
        '__ns__ = dict(globals())',
        "__ns__['__name__'] = '__snippet__'",
        "exec(compile(open('code.py', encoding='utf-8').read(), 'code.py', 'exec'), __ns__)",
        'globals().update(__ns__)',
        driver,
        // `buildCallDriver(..., resultPath)` 只写 `__r__[0]`，那是给服务端
        // 单个 case.json 的协议。这里一次跑多组样例，自己把整个数组写出来。
        `with open(${JSON.stringify(resultPath)}, 'w', encoding='utf-8') as __f__:`,
        '    __f__.write(__json__.dumps(__r__, ensure_ascii=False))',
      ].join('\n');
      const file = path.join(dir, 'run.py');
      fs.writeFileSync(file, script);
      const res = await run(PYTHON, [file], {cwd: dir, timeoutMs: 20_000});
      docsRun++;
      if (res.timedOut) {
        bad++;
        fail(doc.rel, '样例执行超时（20s）');
        return;
      }
      if (res.code !== 0) {
        bad++;
        const tail = (res.stderr.trim().split('\n').filter(Boolean).slice(-1)[0] ?? '非零退出').slice(0, 300);
        fail(doc.rel, `定义/驱动阶段失败：${tail}`);
        return;
      }
      let parsed: Array<{v?: string; e?: string}> = [];
      try {
        parsed = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as Array<{v?: string; e?: string}>;
      } catch {
        bad++;
        fail(doc.rel, '没有写出 result.json（驱动可能没执行）');
        return;
      }
      cases.forEach((_, i) => {
        casesRun++;
        const item = parsed[i];
        const expected = samples[i]?.expected ?? '';
        if (!item) {
          bad++;
          fail(doc.rel, `第 ${i + 1} 组：驱动没有产出结果`);
          return;
        }
        if (item.e !== undefined) {
          bad++;
          fail(doc.rel, `第 ${i + 1} 组：${item.e.split('\n').slice(-1)[0].slice(0, 160)}`);
          return;
        }
        if (!expected || !isUsableExpected(expected)) return;
        const v = compare(item.v ?? '', expected, {
          orderAgnostic: samples[i]?.orderAgnostic,
          multiAnswer: samples[i]?.multiAnswer,
        });
        if (!v.ok) {
          bad++;
          fail(doc.rel, `第 ${i + 1} 组：${v.reason ?? '不一致'}`);
        }
      });
    } finally {
      cleanup(dir);
    }
  });

  if (!bad) {
    ok('样例', `${docsRun} 篇 / ${casesRun} 组通过`);
  }
}

// ---------------------------------------------------------------------------
// 4b. 评测包 active 测试点
// ---------------------------------------------------------------------------

interface TestCase {
  seq: number;
  args?: string[];
  stdin?: string;
  expected: string;
  flags?: {orderAgnostic?: boolean; multiAnswer?: boolean};
}

function seqOf(name: string): number {
  const m = /(\d+)/.exec(name);
  return m ? Number(m[1]) : 0;
}

function readFlags(raw: unknown): TestCase['flags'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const flags: NonNullable<TestCase['flags']> = {};
  if (r.orderAgnostic === true) flags.orderAgnostic = true;
  if (r.multiAnswer === true) flags.multiAnswer = true;
  return Object.keys(flags).length ? flags : undefined;
}

function loadTests(dir: string, active: number): TestCase[] {
  const testsDir = path.join(dir, 'tests');
  const files = fs
    .readdirSync(testsDir)
    .filter((f) => /^\d+\.(json|in|out)$/.test(f))
    .sort((a, b) => seqOf(a) - seqOf(b));
  const seen = new Set<number>();
  const tests: TestCase[] = [];
  for (const file of files) {
    const seq = seqOf(file);
    if (seen.has(seq)) continue;
    const full = path.join(testsDir, file);
    if (file.endsWith('.json')) {
      const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as {
        args?: string[];
        expected?: string;
        flags?: unknown;
      };
      tests.push({
        seq,
        args: parsed.args,
        expected: String(parsed.expected ?? ''),
        flags: readFlags(parsed.flags),
      });
      seen.add(seq);
    } else if (file.endsWith('.in')) {
      const out = path.join(testsDir, file.replace(/\.in$/, '.out'));
      if (!fs.existsSync(out)) throw new Error(`${dir}: ${file} 缺少同名 .out`);
      tests.push({
        seq,
        stdin: fs.readFileSync(full, 'utf8'),
        expected: fs.readFileSync(out, 'utf8'),
      });
      seen.add(seq);
    }
  }
  tests.sort((a, b) => a.seq - b.seq);
  return tests.slice(0, active > 0 ? Math.min(active, tests.length) : tests.length);
}

function normalizeNumpy(text: string, enabled: boolean): string {
  return enabled ? text.replace(/np\.(?:float|int|bool)\w*\(([^()]*)\)/g, '$1') : text;
}

interface JudgeMeta {
  id: string;
  mode: 'stdin' | 'function' | 'script';
  timeLimitMs?: number;
  activeTestCount?: number;
  numpyRepr?: boolean;
}

async function judgePhase(docs: Doc[]): Promise<void> {
  if (!JUDGE_DATA) {
    console.log('\n== 4b. 评测包 == (跳过：没有 --judge-data)');
    return;
  }
  const dataDir = path.resolve(JUDGE_DATA);
  if (!fs.existsSync(dataDir)) {
    fail('judge-data', `${dataDir} 不存在`);
    return;
  }
  console.log(`\n== 4b. 评测包 active 测试点（${dataDir}）==`);
  const byId = new Map<string, Doc>();
  for (const doc of docs) byId.set(doc.judgeId, doc);

  const packages = fs
    .readdirSync(dataDir, {withFileTypes: true})
    .filter((e) => e.isDirectory())
    .map((e) => path.join(dataDir, e.name))
    .filter((dir) => fs.existsSync(path.join(dir, 'meta.json')))
    .sort();

  const tasks: Array<{pkg: string; meta: JudgeMeta; doc: Doc; test: TestCase; harness: string}> = [];
  const missingDoc: string[] = [];
  let matchedPackages = 0;
  for (const pkg of packages) {
    const meta = JSON.parse(fs.readFileSync(path.join(pkg, 'meta.json'), 'utf8')) as JudgeMeta;
    const doc = byId.get(meta.id);
    if (!doc) {
      // --only 是局部跑，没匹配到的包本来就不该出现；全量跑才提示。
      if (!ONLY.length) missingDoc.push(meta.id);
      continue;
    }
    const code = allPythonBlocks(doc.md, '完整代码实现')[0]?.code ?? '';
    if (!code) {
      if (!ONLY.length) missingDoc.push(`${meta.id}（题解没有完整代码）`);
      continue;
    }
    matchedPackages++;
    const harnessPath = path.join(pkg, 'harness.py');
    const harness = meta.mode === 'stdin' ? '' : fs.readFileSync(harnessPath, 'utf8');
    const tests = loadTests(pkg, meta.activeTestCount ?? 0);
    for (const test of tests) {
      tasks.push({pkg, meta, doc, test, harness});
    }
  }
  for (const id of missingDoc) {
    console.log(`  ! ${id}: 没有找到对应题解/完整代码，跳过`);
  }

  let bad = 0;
  await pool(tasks, JOBS, async (task) => {
    const {meta, doc, test, harness} = task;
    const dir = tempDir('py39-judge-');
    try {
      const timeoutMs = Math.max((meta.timeLimitMs ?? 2000) * 4, 5000);
      fs.writeFileSync(path.join(dir, 'main.py'), allPythonBlocks(doc.md, '完整代码实现')[0]?.code ?? '');
      let actual = '';
      if (meta.mode === 'stdin') {
        const res = await run(PYTHON, ['main.py'], {
          cwd: dir,
          stdin: test.stdin ?? '',
          timeoutMs,
        });
        if (res.timedOut) {
          bad++;
          fail(`${meta.id} #${test.seq}`, `超时（${timeoutMs}ms）`);
          return;
        }
        actual = res.stdout;
      } else {
        const tmpPrefix = dir + path.sep;
        const localHarness = harness.split('/w/').join(tmpPrefix);
        fs.writeFileSync(path.join(dir, 'harness.py'), localHarness);
        fs.writeFileSync(
          path.join(dir, 'case.json'),
          JSON.stringify({args: test.args ?? []}),
        );
        const res = await run(PYTHON, ['harness.py'], {cwd: dir, timeoutMs});
        if (res.timedOut) {
          bad++;
          fail(`${meta.id} #${test.seq}`, `超时（${timeoutMs}ms）`);
          return;
        }
        const resultPath = path.join(dir, 'result.json');
        if (!fs.existsSync(resultPath)) {
          bad++;
          const tail = (res.stderr.trim().split('\n').filter(Boolean).slice(-1)[0] ?? '没有 result.json').slice(0, 200);
          fail(`${meta.id} #${test.seq}`, tail);
          return;
        }
        const parsed = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as {v?: string; e?: string};
        if (parsed.e !== undefined) {
          bad++;
          const lines = parsed.e.split('\n').filter((line) => line.trim());
          fail(`${meta.id} #${test.seq}`, (lines[lines.length - 1] ?? '未知异常').slice(0, 240));
          return;
        }
        actual = parsed.v ?? '';
      }
      actual = normalizeNumpy(actual, Boolean(meta.numpyRepr));
      const verdict = compare(actual, test.expected, test.flags);
      if (!verdict.ok) {
        bad++;
        fail(`${meta.id} #${test.seq}`, verdict.reason ?? '不一致');
      }
    } catch (e) {
      bad++;
      fail(`${meta.id} #${test.seq}`, (e as Error).message);
    } finally {
      cleanup(dir);
    }
  });

  if (!bad) {
    ok('评测包', `${matchedPackages} 包 / ${tasks.length} 个测试点通过`);
  } else {
    console.log(`  评测包：${matchedPackages} 包 / ${tasks.length} 个测试点，失败 ${bad} 个`);
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const version = spawnSync(PYTHON, ['-c', 'import sys; print(sys.version.split()[0])'], {
    encoding: 'utf8',
  });
  if (version.status !== 0) {
    console.error(`找不到 Python：${PYTHON}\n${version.stderr}`);
    process.exit(1);
  }
  const ver = version.stdout.trim();
  if (!/^3\.9\./.test(ver)) {
    console.error(`必须用 Python 3.9，当前 ${PYTHON} 是 ${ver}`);
    process.exit(1);
  }
  console.log(`Python ${ver}（${PYTHON}），jobs=${JOBS}`);

  const docs = collectDocs();
  console.log(`题解 ${docs.length} 篇`);
  if (!docs.length) {
    console.error('没有匹配的题解');
    process.exit(1);
  }

  if (!skipPhase('static')) await staticPhase(docs);
  if (!skipPhase('define')) await definePhase(docs);
  if (!skipPhase('samples')) await samplePhase(docs);
  if (!skipPhase('judge')) await judgePhase(docs);

  console.log(`\n${failures === 0 ? '✅ Python 3.9 兼容性通过' : `❌ 共 ${failures} 处失败`}`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
