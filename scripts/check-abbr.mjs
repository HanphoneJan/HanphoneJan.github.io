// 缩写口径：code-training 文档里出现的缩写，必须在首次出现处给出「英文全称 + 中文」。
// 白名单在 scripts/abbr-glossary.mjs；品牌名、题号（HJ85 / P5337）、SQL 关键字不算缩写。
//
// 判定窗口是首次出现那一行及其前后各两行：要求同时出现英文全称（忽略大小写与连字符）
// 与中文名（允许写成它的前两个字，如「交叉验证」对「交叉验证集」）。
//
// 用法：node scripts/check-abbr.mjs [目录...]   （默认 code-training/docs）
import fs from 'node:fs'
import path from 'node:path'
import { GLOSSARY } from './abbr-glossary.mjs'

const roots = process.argv.slice(2).filter((a) => !a.startsWith('--'))
if (!roots.length) roots.push('code-training/docs')

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.endsWith('.md')) out.push(p)
  }
  return out
}

// CommonMark 围栏：开围栏可带 info string，闭围栏必须只有同种字符且不短于开围栏
function fenceMap(lines) {
  const flags = new Array(lines.length).fill(false)
  let state = null
  lines.forEach((l, i) => {
    const m = l.match(/^\s*(`{3,}|~{3,})\s*([^`]*)$/)
    if (m) {
      const ch = m[1][0]
      const n = m[1].length
      const info = (m[2] || '').trim()
      if (state === null) state = { ch, n }
      else if (ch === state.ch && n >= state.n && info === '') state = null
    }
    flags[i] = state !== null
  })
  return flags
}

const stripInline = (l) => l
  .replace(/`[^`]*`/g, (m) => ' '.repeat(m.length))
  .replace(/\$\$[\s\S]*?\$\$/g, (m) => ' '.repeat(m.length))
  .replace(/\$[^$\n]*\$/g, (m) => ' '.repeat(m.length))
  .replace(/\]\([^)]*\)/g, (m) => ']' + ' '.repeat(m.length - 1))

function visibleLines(raw) {
  const lines = raw.split('\n')
  const fences = fenceMap(lines)
  let inFront = lines[0] === '---'
  return lines.map((l, i) => {
    if (inFront) {
      if (i > 0 && l === '---') inFront = false
      return ''
    }
    if (fences[i]) return ''
    return stripInline(l)
  })
}

function definedAt(lines, i, acr, en, zh) {
  const window = [lines[i - 2], lines[i - 1], lines[i], lines[i + 1], lines[i + 2]]
    .filter(Boolean).join('\n')
  const n = norm(window)
  if (!n.includes(norm(en))) return false
  return window.includes(zh) || (zh.length >= 2 && window.includes(zh.slice(0, 2)))
}

const problems = []
let files = 0
for (const root of roots) {
  for (const file of walk(root)) {
    files++
    const lines = visibleLines(fs.readFileSync(file, 'utf8'))
    for (const [acr, [en, zh]] of Object.entries(GLOSSARY)) {
      const re = new RegExp(`(?<![A-Za-z0-9-])${acr}(?![A-Za-z0-9])`)
      // H1 是题目名/板块名，允许直接写缩写（「0146. LRU 缓存」），解释放在正文首次出现处
      // 出处行（「> 场次：2026-10-20-AI 方向」）是来源标注，不算正文
      const isMeta = (l) => /^\s*>/.test(l) && /(场次：|笔试|真题)/.test(l)
      const i = lines.findIndex((l) => re.test(l) && !/^#\s/.test(l) && !isMeta(l))
      if (i < 0) continue
      if (definedAt(lines, i, acr, en, zh)) continue
      problems.push({ file, line: i + 1, acr, en, zh, text: lines[i].trim().slice(0, 140) })
    }
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} 处缩写没有在首次出现处给出英文全称与中文（共检查 ${files} 篇）：\n`)
  for (const p of problems) {
    console.error(`${p.file}:${p.line}  ${p.acr}  → 应为 ${p.acr}（${p.en}，${p.zh}）`)
    console.error(`    ${p.text}`)
  }
  process.exit(1)
}
console.log(`✓ ${files} 篇文档的缩写都已解释`)
