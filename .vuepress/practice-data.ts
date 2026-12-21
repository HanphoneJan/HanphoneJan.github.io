import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { legacyPathFor, type PageMeta } from './paths'
import { trainingData } from './data/training-data'
import { judgeIdOf } from '../src/components/training/judge/id'

/**
 * 练习模式（试点）：只从原始题解里取题面、可选的思路概要和入口签名。
 *
 * 这份名单是**唯一开关**。先在 10 道覆盖各种题型（普通函数、设计类、
 * 网格、树/链表类判定、ACM stdin）的题目上验证产物与体验；名单之外的
 * 题解页不会出现入口，也不生成练习页。
 *
 * 练习题解页的地址与题解一一对应：
 *   /code-training/problems/leetcode/1.html -> /code-training/practice/leetcode/1.html
 *
 * 页面内容在构建期直接生成，**不含解题思路和完整代码**。不要在这里
 * 引用 `py.code` 的正文 —— 它只用于推导入口签名骨架。
 */
export const PRACTICE_DOC_IDS = [
  'problems/leetcode/0001_two_sum.md',
  'problems/leetcode/0020_valid_parentheses.md',
  'problems/leetcode/0042_trapping_rain_water.md',
  'problems/leetcode/0146_lru_cache.md',
  'problems/leetcode/0200_number_of_islands.md',
  'problems/leetcode/0208_implement_trie_prefix_tree.md',
  'problems/leetcode/0295_find_median_from_data_stream.md',
  'problems/leetcode/0300_longest_increasing_subsequence.md',
  'problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md',
  'problems/nowcoder/华为机试/HJ24.合唱队.md',
] as const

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
  const className = found?.className
  const body = className
    ? `class ${className}:\n    ${signature}\n        pass`
    : `${signature}\n    pass`
  return `${imports}${body}\n`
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
 * 只取明确小节 / 每个试点的入口与样例正确」。
 */
export function buildPracticeSpecs(sourceDir: string): PracticeSpec[] {
  const docsRoot = path.join(sourceDir, 'code-training/docs')
  const data = trainingData(sourceDir)
  const specs: PracticeSpec[] = []

  for (const docId of PRACTICE_DOC_IDS) {
    const full = path.join(docsRoot, docId)
    if (!fs.existsSync(full)) {
      throw new Error(`practice: 试点题解不存在：${docId}`)
    }
    const raw = fs.readFileSync(full, 'utf8')
    const parsed = matter(raw)
    const content = parsed.content
    const fm = (parsed.data ?? {}) as Record<string, unknown>
    const split = splitProblemAndOutline(content)
    if (!split) {
      throw new Error(`practice: ${docId} 找不到「解题思路」前的题面`)
    }
    const py = data.pySamples[docId]
    if (!py) {
      throw new Error(`practice: ${docId} 没有可运行的 Python 完整实现`)
    }
    const solutionPath = legacyPathFor(sourceDir, full, fm as PageMeta)
    if (!solutionPath || !solutionPath.startsWith('/code-training/problems/')) {
      throw new Error(`practice: ${docId} 的题解 URL 不是预期形式`)
    }
    const practicePath = solutionPath.replace(
      '/code-training/problems/',
      '/code-training/practice/',
    )
    const judgeId = judgeIdOf(fm as PageMeta, docId)
    const title = String(fm.title ?? path.basename(full, '.md'))

    // 入口类型：设计题优先；ACM 程序（带 __main__）走 stdin；其余走调用。
    const reference = py.code
    const isProgram = /^if\s+__name__\s*==/m.test(reference)
    let kind: PracticeKind = 'none'
    if (py.designSamples.length > 0) kind = 'design'
    else if (py.stdinSamples.length > 0 && isProgram) kind = 'stdin'
    else if (py.samples.length > 0) kind = 'call'
    else if (py.stdinSamples.length > 0) kind = 'stdin'
    if (kind === 'none') {
      throw new Error(`practice: ${docId} 没有可用样例`)
    }

    const starter =
      kind === 'design'
        ? makeDesignStarter(reference, py.designSamples[0].ops)
        : kind === 'stdin'
          ? makeStdinStarter()
          : makeCallStarter(reference, py.method, py.paramNames)
    if (!starter.trim()) {
      throw new Error(`practice: ${docId} 生成初始模板失败`)
    }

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
      entryName: py.method,
      kind,
      samples: sampleSet,
    })
  }

  return specs
}

/** docId -> 练习页 URL，供题解页注入入口链接。 */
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
