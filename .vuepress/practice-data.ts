import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { legacyPathFor, type PageMeta } from './paths'
import { trainingData } from './data/training-data'
import { judgeIdOf } from '../src/components/training/judge/id'

/**
 * 练习模式：从原始题解里取题面、可选的思路概要和入口签名。
 *
 * 所有带 Python 完整实现的题解都会生成练习页；没有 Python 代码的题
 * （SQL、机器学习等）自然跳过。题解页标题旁的「练习」按钮与练习页
 * 一一对应：
 *   /code-training/problems/leetcode/1.html -> /code-training/practice/leetcode/1.html
 *
 * 页面内容在构建期直接生成，**不含解题思路和完整代码**。不要在这里
 * 引用 `py.code` 的正文 —— 它只用于推导入口签名骨架。
 */
export type PracticeKind = 'call' | 'design' | 'stdin' | 'none'

interface PracticeSampleSet {
  /** 直接调入口函数的样例 */
  samples: Array<Record<string, unknown>>
  /** 喂 stdin 的样例 */
  stdinSamples: Array<Record<string, unknown>>
  /** 设计题的操作序列样例 */
  designSamples: Array<Record<string, unknown>>
}

export interface PracticeSpec {
  docId: string
  title: string
  solutionPath: string
  practicePath: string
  judgeId: string
  problemKey: string
  statement: string
  outline: string | null
  starter: string
  entryName: string | null
  kind: PracticeKind
  samples: PracticeSampleSet
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function b64(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64')
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 力扣风格的节点类：题解里默认它们由评测环境提供，但练习页的 Pyodide
 * 不预置这些类。入口签名会引用它们，所以模板里给出最小定义（只含构造
 * 函数，不含任何解题逻辑），否则 `ListNode` 会直接 NameError。
 */
const HELPER_STUBS: Record<string, string> = {
  ListNode: [
    'class ListNode:',
    '    def __init__(self, val=0, next=None):',
    '        self.val = val',
    '        self.next = next',
  ].join('\n'),
  TreeNode: [
    'class TreeNode:',
    '    def __init__(self, val=0, left=None, right=None):',
    '        self.val = val',
    '        self.left = left',
    '        self.right = right',
  ].join('\n'),
  Node: [
    'class Node:',
    '    def __init__(self, val=0, next=None, random=None):',
    '        self.val = val',
    '        self.next = next',
    '        self.random = random',
  ].join('\n'),
}

/** 去掉文末的 `---` 分隔线（它分隔题面与题解，不该带进练习页） */
function trimRule(text: string): string {
  return text.replace(/\n+(?:---|\*\*\*|___)\s*$/, '').trim()
}

/**
 * 从题解 md 中切出题面与可选的思路概要。
 *
 * - 题面 = H1 之后、`## 思路概要` / `## 解题思路` 之前；
 * - 思路概要 = `## 思路概要` 小节正文，没有就返回 null；
 * - 题解正文（解题思路及之后）一个字都不进结果。
 */
export function splitProblemAndOutline(content: string): {
  statement: string
  outline: string | null
} | null {
  const lines = content.split(/\r?\n/)
  const h1 = lines.findIndex((line) => /^#\s+\S/.test(line))
  const start = h1 === -1 ? 0 : h1 + 1

  let cut = -1
  let outlineStart = -1
  for (let i = start; i < lines.length; i += 1) {
    if (/^##\s+思路概要\s*$/.test(lines[i])) {
      if (outlineStart === -1) outlineStart = i
      if (cut === -1) cut = i
    } else if (/^##\s+解题思路\s*$/.test(lines[i])) {
      if (cut === -1) cut = i
    }
  }
  if (cut === -1) return null

  const rawStatement = lines.slice(start, cut).join('\n')
  const statement = trimRule(rawStatement)
  if (!statement) return null

  let outline: string | null = null
  if (outlineStart !== -1) {
    let end = lines.length
    for (let i = outlineStart + 1; i < lines.length; i += 1) {
      if (/^##\s+/.test(lines[i])) {
        end = i
        break
      }
    }
    const body = trimRule(lines.slice(outlineStart + 1, end).join('\n'))
    if (body) outline = body
  }

  return {statement, outline}
}

function findClassBefore(code: string, offset: number): string | null {
  const before = code.slice(0, offset)
  const matches = [...before.matchAll(/^class\s+(\w+)\b/gm)]
  return matches.length > 0 ? matches[matches.length - 1][1] : null
}

function findMethodLine(
  code: string,
  method: string,
): {signature: string; className: string | null} | null {
  const re = new RegExp(
    `^[ \\t]*def\\s+${escapeRe(method)}\\s*\\([^)]*\\)\\s*(?:->[^:\\n]+)?\\s*:`,
    'm',
  )
  const match = re.exec(code)
  if (!match) return null
  return {
    signature: match[0].trim(),
    className: findClassBefore(code, match.index),
  }
}

/** 调用型入口的初始骨架：只保留签名和 pass，不复制任何方法体。 */
export function makeCallStarter(
  referenceCode: string,
  method: string | null,
  paramNames: string[],
): string {
  if (!method) return ''
  const found = findMethodLine(referenceCode, method)
  const signature = found
    ? found.signature
    : `def ${method}(self, ${paramNames.join(', ')}):`
  const typing = [
    ...new Set(
      (
        signature.match(
          /\b(List|Dict|Set|Tuple|Optional|Union|Any|Callable|Iterable|Iterator|Sequence|Deque)\b/g,
        ) ?? []
      ),
    ),
  ]
  const imports = typing.length > 0 ? `from typing import ${typing.join(', ')}\n\n` : ''
  const helperNames = [
    ...new Set(signature.match(/\b(ListNode|TreeNode|Node)\b/g) ?? []),
  ]
  const helpers = helperNames
    .map((name) => HELPER_STUBS[name])
    .filter(Boolean)
    .join('\n\n')
  const className = found?.className
  const body = className
    ? `class ${className}:\n    ${signature}\n        pass`
    : `${signature}\n    pass`
  const blocks = [imports.trimEnd(), helpers, body].filter(Boolean)
  return `${blocks.join('\n\n')}\n`
}

/** 设计类题的初始骨架：类 + 题目会调用的公开方法。 */
export function makeDesignStarter(referenceCode: string, ops: string[]): string {
  const className = ops[0]
  if (!className) return ''
  const classRe = new RegExp(`^class\\s+${escapeRe(className)}\\b[^\\n]*:`, 'm')
  const classMatch = classRe.exec(referenceCode)
  if (!classMatch) return ''
  const rest = referenceCode.slice(classMatch.index + classMatch[0].length)
  const nextClass = /^class\s+\w+/m.exec(rest)
  const classBody = nextClass ? rest.slice(0, nextClass.index) : rest

  const wanted = new Set<string>(['__init__'])
  for (const op of ops.slice(1)) wanted.add(op)

  const signatures = new Map<string, string>()
  const methodRe =
    /^[ \t]+def\s+(\w+)\s*\([^)]*\)\s*(?:->\s*[^:\n]+)?\s*:/gm
  let match: RegExpExecArray | null
  while ((match = methodRe.exec(classBody)) !== null) {
    const name = match[1]
    if (!wanted.has(name) || signatures.has(name)) continue
    signatures.set(name, match[0].trim())
  }
  if (signatures.size === 0) return ''

  const order = ['__init__', ...ops.slice(1)]
  const seen = new Set<string>()
  const methods: string[] = []
  for (const name of order) {
    if (seen.has(name)) continue
    seen.add(name)
    const sig = signatures.get(name)
    if (!sig) continue
    methods.push(`    ${sig}\n        pass`)
  }
  if (methods.length === 0) return ''

  const typingNames = new Set<string>()
  for (const sig of signatures.values()) {
    for (const name of
      sig.match(
        /\b(List|Dict|Set|Tuple|Optional|Union|Any|Callable|Iterable|Iterator|Sequence|Deque)\b/g,
      ) ?? []) {
      typingNames.add(name)
    }
  }
  const imports =
    typingNames.size > 0
      ? `from typing import ${[...typingNames].join(', ')}\n\n`
      : ''
  return `${imports}class ${className}:\n${methods.join('\n\n')}\n`
}

/** ACM / stdin 题的初始骨架，不限定解法，只把程序入口摆出来。 */
export function makeStdinStarter(): string {
  return [
    'import sys',
    '',
    '',
    'def solve():',
    '    pass',
    '',
    '',
    'if __name__ == "__main__":',
    '    solve()',
    '',
  ].join('\n')
}

/**
 * 从原始 md 构建一个练习页的完整配置。
 *
 * 这个函数不碰 VuePress：测试直接用它验证「题面不含解题思路 / 思路概要
 * 只取明确小节 / 每个入口模板与样例正确」。
 */
export function buildPracticeSpecs(sourceDir: string): PracticeSpec[] {
  const docsRoot = path.join(sourceDir, 'code-training/docs')
  const problemsRoot = path.join(docsRoot, 'problems')
  const data = trainingData(sourceDir)
  const specs: PracticeSpec[] = []

  const walk = (dir: string): string[] => {
    const out: string[] = []
    if (!fs.existsSync(dir)) return out
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) out.push(...walk(full))
      else if (entry.name.endsWith('.md')) out.push(full)
    }
    return out.sort()
  }

  for (const full of walk(problemsRoot)) {
    const docId = `problems/${path
      .relative(problemsRoot, full)
      .split(path.sep)
      .join('/')}`
    const py = data.pySamples[docId]
    if (!py) continue

    const raw = fs.readFileSync(full, 'utf8')
    const parsed = matter(raw)
    const content = parsed.content
    const fm = (parsed.data ?? {}) as Record<string, unknown>
    const split = splitProblemAndOutline(content)
    if (!split) continue
    const solutionPath = legacyPathFor(sourceDir, full, fm as PageMeta)
    if (!solutionPath || !solutionPath.startsWith('/code-training/problems/')) {
      continue
    }
    const practicePath = solutionPath.replace(
      '/code-training/problems/',
      '/code-training/practice/',
    )
    const judgeId = judgeIdOf(fm as PageMeta, docId)
    const title = String(fm.title ?? path.basename(full, '.md'))

    // 入口类型：设计题优先；ACM 程序（带 __main__）走 stdin；其余走调用。
    // 没有样例但有入口签名的题（如环形链表这类样例形态特殊的题）也给
    // 调用型骨架，练习页里可以手填参数或直接提交评测。
    const reference = py.code
    const isProgram = /^if\s+__name__\s*==/m.test(reference)
    let kind: PracticeKind
    if (py.designSamples.length > 0) kind = 'design'
    else if (py.stdinSamples.length > 0 && isProgram) kind = 'stdin'
    else if (py.samples.length > 0) kind = 'call'
    else if (py.stdinSamples.length > 0) kind = 'stdin'
    else if (py.method) kind = 'call'
    else kind = 'stdin'

    const starter =
      kind === 'design'
        ? makeDesignStarter(reference, py.designSamples[0].ops)
        : kind === 'stdin'
          ? makeStdinStarter()
          : makeCallStarter(reference, py.method, py.paramNames)
    if (!starter.trim()) continue

    // 只把这一种入口需要的样例送进页面，别把两份无关数据一起塞进去。
    const sampleSet: PracticeSampleSet = {
      samples: kind === 'call' ? (py.samples as unknown as Array<Record<string, unknown>>) : [],
      stdinSamples:
        kind === 'stdin'
          ? (py.stdinSamples as unknown as Array<Record<string, unknown>>)
          : [],
      designSamples:
        kind === 'design'
          ? (py.designSamples as unknown as Array<Record<string, unknown>>)
          : [],
    }

    specs.push({
      docId,
      title,
      solutionPath,
      practicePath,
      judgeId,
      problemKey: judgeId || docId,
      statement: split.statement,
      outline: split.outline,
      starter,
      entryName: kind === 'call' ? py.method : null,
      kind,
      samples: sampleSet,
    })
  }

  return specs
}

export type MarkdownRenderer = (markdown: string) => string

/**
 * 生成练习页的正文：只挂一个 `<PracticePage>`，题面和思路概要在构建期
 * 渲染成 HTML 后随 props 传入（base64，避免 Vue 模板属性里塞多行 HTML）。
 *
 * 用调用方传入的 markdown 渲染器（VuePress 的 md 实例），代码高亮、公式、
 * 表格、容器规则才和普通页面完全一致。
 */
export function renderPracticeContent(
  spec: PracticeSpec,
  renderMarkdown: MarkdownRenderer,
): string {
  const problemHtml = renderMarkdown(spec.statement)
  const outlineHtml = spec.outline ? renderMarkdown(spec.outline) : ''
  const samples = spec.samples as unknown as PracticeSampleSet
  return (
    `<PracticePage title="${escapeAttr(spec.title)}" ` +
    `solution-href="${escapeAttr(spec.solutionPath)}" ` +
    `problem-html-b64="${b64(problemHtml)}" ` +
    `outline-html-b64="${b64(outlineHtml)}" ` +
    `kind="${spec.kind}" ` +
    `starter-b64="${b64(spec.starter)}" ` +
    `samples-b64="${b64(JSON.stringify(samples.samples))}" ` +
    `stdin-b64="${b64(JSON.stringify(samples.stdinSamples))}" ` +
    `design-b64="${b64(JSON.stringify(samples.designSamples))}" ` +
    `entry-name="${escapeAttr(entryNameOf(spec))}" ` +
    `judge-id="${escapeAttr(spec.judgeId)}" ` +
    `problem-key="${escapeAttr(spec.problemKey)}" />`
  )
}

function entryNameOf(spec: PracticeSpec): string {
  // 调用型入口名已经编码在签名骨架里，React 侧靠它识别入口；从 spec 里取
  // 题解入口名（完整实现的方法名）即可，非调用型传空。
  return spec.kind === 'call' ? (spec.entryName ?? '') : ''
}

let cachedPathMap: {sourceDir: string; map: Record<string, string>} | null = null

export function practicePathMap(sourceDir: string): Record<string, string> {
  if (cachedPathMap?.sourceDir === sourceDir) return cachedPathMap.map
  const map: Record<string, string> = {}
  for (const spec of buildPracticeSpecs(sourceDir)) {
    map[spec.docId] = spec.practicePath
  }
  cachedPathMap = {sourceDir, map}
  return map
}
