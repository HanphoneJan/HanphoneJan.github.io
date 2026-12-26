#!/usr/bin/env node
/**
 * 抓 JavaGuide 的参考文章，给写 `docs/{Java与计算机基础,Python与计算机基础}` 的人当素材。
 *
 * 用法与 `pnpm solutions:fetch`（力扣高赞题解）一致：动笔前先读 3~5 篇同主题文章，
 * 在 staging 写下「共识讲法 / 分歧与缺口」两行，再按自己的事实清单写。
 * **只学讲法，不抄原文；不搬运图片；JavaGuide 不是事实依据。**
 *
 * 抓取物默认落在仓库内的 `.javaguide-refs/<topic>/`（已 gitignore），不入库。
 *
 * 用法：
 *   pnpm javaguide:fetch os-java
 *   pnpm javaguide:fetch cs-basics/operating-system/process-and-thread.html
 *   pnpm javaguide:fetch https://javaguide.cn/cs-basics/network/tcp-reliability-guarantee.html
 *   pnpm javaguide:fetch os-java --out .javaguide-refs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as cheerio from 'cheerio'
import { TOPICS, BASE_URL, pageUrl } from './javaguide-topics.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(ROOT, '.javaguide-refs')

const args = process.argv.slice(2)
const outIdx = args.indexOf('--out')
const outDir = outIdx >= 0 ? args[outIdx + 1] : ''
const targets = args.filter((a, i) => !a.startsWith('--') && !(outIdx >= 0 && i === outIdx + 1))

if (!targets.length) {
  console.error('用法：pnpm javaguide:fetch <topic|URL|路径> [--out 目录]')
  console.error('可用 topic：' + Object.keys(TOPICS).join('、'))
  process.exit(2)
}

const UA =
  'Mozilla/5.0 (compatible; hanphonejan-docs-reference-fetch/1.0; +https://docs.hanphone.cn)'

function cleanText(s) {
  return s.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** 行内内容：文本、code、a、img、strong/em/br 等，返回 Markdown 字符串 */
function inline($, el) {
  if (!el) return ''
  if (el.type === 'text') return el.data.replace(/\s+/g, ' ')
  if (el.type !== 'tag') return ''
  const $el = $(el)
  const tag = el.tagName.toLowerCase()
  switch (tag) {
    case 'br':
      return '\n'
    case 'code':
      return '`' + $el.text().replace(/`/g, '\\`') + '`'
    case 'strong':
    case 'b':
      return '**' + inlineChildren($, el).trim() + '**'
    case 'em':
    case 'i':
      return '*' + inlineChildren($, el).trim() + '*'
    case 'a': {
      const text = inlineChildren($, el).trim()
      let href = $el.attr('href') || ''
      if (!href || href.startsWith('#')) return text
      if (!/^https?:\/\//.test(href)) href = new URL(href, BASE_URL).href
      return `[${text}](${href})`
    }
    case 'img': {
      const alt = ($el.attr('alt') || '').trim()
      const src = $el.attr('src') || $el.attr('data-src') || ''
      return src ? `![${alt || '图'}](${src})` : ''
    }
    case 'span':
    case 'p':
    case 'li':
    case 'td':
    case 'th':
      return inlineChildren($, el)
    default:
      return inlineChildren($, el)
  }
}

function inlineChildren($, el) {
  return $(el)
    .contents()
    .toArray()
    .map((c) => inline($, c))
    .join('')
}

function cellText($, cell) {
  // 表格单元格里不能有换行和裸 |，只保留文字和行内 code
  return inlineChildren($, cell).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')
}

/** 块级内容 → Markdown */
function blocks($, root) {
  const out = []
  const children = $(root).contents().toArray()
  for (const el of children) {
    if (el.type === 'text') {
      const t = el.data.trim()
      if (t) out.push(t)
      continue
    }
    if (el.type !== 'tag') continue
    const $el = $(el)
    const tag = el.tagName.toLowerCase()

    // 代码块（VuePress / shiki）
    if (tag === 'div' && /language-/.test($el.attr('class') || '')) {
      const lang = ($el.attr('class').match(/language-([\w+-]+)/) || [])[1] || 'text'
      const lines = $el.find('pre code .line')
      let code
      if (lines.length) {
        code = lines
          .toArray()
          .map((l) => $(l).text())
          .join('\n')
      } else {
        code = $el.find('pre code').text() || $el.find('pre').text()
      }
      out.push('```' + lang + '\n' + code.replace(/\n+$/, '') + '\n```')
      continue
    }
    // pre 块（不包在 div.language-* 里时）
    if (tag === 'pre') {
      const cls = $el.attr('class') || ''
      const lang = (cls.match(/language-([\w+-]+)/) || [])[1] || 'text'
      out.push('```' + lang + '\n' + $el.text().replace(/\n+$/, '') + '\n```')
      continue
    }
    switch (tag) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4': {
        const level = Number(tag[1])
        // VuePress 的标题文字包在 .header-anchor > span 里
        const anchorSpan = $el.find('.header-anchor span')
        const text = (anchorSpan.length ? anchorSpan.text() : $el.text())
          .replace(/^#\s*/, '')
          .trim()
        out.push('#'.repeat(level) + ' ' + text)
        break
      }
      case 'h5':
      case 'h6':
        out.push('**' + $el.text().trim() + '**')
        break
      case 'p': {
        const t = inlineChildren($, el).trim()
        if (t) out.push(t)
        break
      }
      case 'ul':
      case 'ol': {
        const ordered = tag === 'ol'
        let n = 1
        const items = []
        for (const li of $el.children('li').toArray()) {
          const $li = $(li)
          const prefix = ordered ? `${n++}.` : '-'
          if (!$li.children('ul,ol,pre,table,div,p,blockquote,details').length) {
            items.push(`${prefix} ${inlineChildren($, li).replace(/\s+/g, ' ').trim()}`)
            continue
          }
          const inner = blocks($, li)
          const first = inner.shift() || ''
          const rest = inner.length
            ? '\n' + inner.map((s) => '  ' + s.replace(/\n/g, '\n  ')).join('\n')
            : ''
          items.push(`${prefix} ${first.replace(/\n/g, '\n  ')}${rest}`)
        }
        out.push(items.join('\n'))
        break
      }
      case 'blockquote': {
        const inner = blocks($, el).join('\n\n')
        out.push(inner.split('\n').map((l) => '> ' + l).join('\n'))
        break
      }
      case 'table': {
        const rows = []
        $el.find('tr').each((_, tr) => {
          const cells = $(tr).children('th,td').toArray()
          if (cells.length) rows.push(cells.map((c) => cellText($, c)))
        })
        if (!rows.length) break
        const width = Math.max(...rows.map((r) => r.length))
        const pad = (r) => [...r, ...Array(width - r.length).fill('')]
        const lines = [
          '| ' + pad(rows[0]).join(' | ') + ' |',
          '| ' + Array(width).fill('---').join(' | ') + ' |',
          ...rows.slice(1).map((r) => '| ' + pad(r).join(' | ') + ' |'),
        ]
        out.push(lines.join('\n'))
        break
      }
      case 'hr':
        out.push('---')
        break
      case 'div':
      case 'section':
      case 'details':
      case 'main':
      case 'article':
        out.push(blocks($, el).join('\n\n'))
        break
      default: {
        const t = inline($, el).trim()
        if (t) out.push(t)
      }
    }
  }
  return out.filter(Boolean)
}

async function fetchPage(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' } })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  const html = await res.text()
  const $ = cheerio.load(html)
  const content = $('#markdown-content')
  if (!content.length) throw new Error(`页面里没找到 #markdown-content：${url}`)
  const title = ($('meta[property="og:title"]').attr('content') || $('title').text()).trim()
  // 去掉正文里的锚点样式节点与复制按钮等
  content.find('.vp-copy-code-button, .line-numbers, script, style').remove()
  const body = cleanText(blocks($, content.get(0)).join('\n\n'))
  return { title, body }
}

function slugOf(url) {
  try {
    return new URL(url).pathname.replace(/^\/|\/$/g, '').replace(/\.html$/, '') || 'index'
  } catch {
    return 'page'
  }
}

async function main() {
  const jobs = []
  for (const t of targets) {
    if (TOPICS[t]) {
      const topic = TOPICS[t]
      console.error(`· ${t}：${topic.desc}`)
      for (const p of topic.pages) {
        jobs.push({ topic: t, url: pageUrl(p) })
      }
    } else {
      const url = /^https?:\/\//.test(t) ? t : pageUrl(t)
      jobs.push({ topic: '_adhoc', url })
    }
  }
  if (!jobs.length) throw new Error('这个 topic 没有配置任何页面')

  const baseOut = outDir || DEFAULT_OUT
  let ok = 0
  for (const job of jobs) {
    const slug = slugOf(job.url)
    const dir = path.join(baseOut, job.topic)
    fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, slug.replace(/\//g, '_') + '.md')
    try {
      const { title, body } = await fetchPage(job.url)
      const md = [
        `# ${title}`,
        '',
        `> 来源：${job.url}`,
        '> 仅供写作参考：学讲法与结构，不抄原文或图片；事实以官方文档为准。',
        '',
        body,
        '',
      ].join('\n')
      fs.writeFileSync(file, md)
      console.log(`${file}  (${title}, ${md.length} 字符)`)
      ok++
      await new Promise((r) => setTimeout(r, 150))
    } catch (err) {
      console.error(`✗ ${job.url}: ${err.message}`)
    }
  }
  console.error(`完成：${ok}/${jobs.length} 篇 -> ${baseOut}`)
  if (!ok) process.exit(1)
}

main().catch((err) => {
  console.error(`失败：${err.message}`)
  process.exit(1)
})
