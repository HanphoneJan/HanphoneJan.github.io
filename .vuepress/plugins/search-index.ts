/**
 * 站点搜索索引插件（MiniSearch）。
 *
 * 替换 `@vuepress/plugin-slimsearch` 的构建期部分：
 * 1. 抽取 `docs/` 与 `code-training/docs/` 的渲染后正文，整理成「页面级」
 *    MiniSearch 文档（title/headings/text/customFields + 原始 sections 供摘要）；
 * 2. 字段先用 `tokenizeSearchText`（Segmenter 词 + 中文二元组）切好再空格
 *    拼接，worker 侧只按空白切分，索引/查询共用一套词条；
 * 3. 用 fflate zlib + base64 编码 MiniSearch JSON，再用 esbuild 打成一个自包含
 *    的经典 IIFE worker，写到 `assets/slimsearch.<BUILD_ID>.js`。
 *
 * 文件名沿用 slimsearch 的契约：Service Worker 的 `search` 缓存桶
 * （theme.ts）、设置页 `CacheSettings.vue` 的分类、离线包自动收集的
 * `assets/*.js` 共享脚本都无需改动。后续要改文件名时再统一替换这几处。
 */
import { build as esbuild } from 'esbuild'
import * as cheerio from 'cheerio'
import MiniSearch from 'minisearch'
import { existsSync, readFileSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { App, Page } from 'vuepress/core'
import { getDirname } from 'vuepress/utils'

import { BUILD_ID } from '../build-id.js'
import { encodeSearchIndex } from '../search/codec.js'
import { isArchivePage } from '../search/filter.js'
import { miniSearchOptions } from '../search/options.js'
import type { RawCustomField, SearchSection } from '../search/types.js'
import { tokenizeSearchText } from '../search-tokenize.js'

const __dirname = getDirname(import.meta.url)
const WORKER_SOURCE = path.resolve(__dirname, '../search/worker.ts')
const DEV_WORKER_PATH = path.resolve(__dirname, '../.temp/search/worker.js')

interface ExtractedPage {
  title: string
  headings: string[]
  sections: SearchSection[]
  text: string
  customFields: RawCustomField[]
}

const collapse = (text: string): string => text.replace(/\s+/gu, ' ').trim()

const nodeText = (node: any, $: cheerio.CheerioAPI): string => {
  let out = ''
  for (const child of node.children ?? []) {
    if (child.type === 'text') {
      out += child.data
      continue
    }
    if (child.type !== 'tag') continue
    const tag = child.tagName?.toLowerCase()
    if (!tag || tag === 'script' || tag === 'style') continue
    const className =
      typeof child.attribs?.class === 'string' ? child.attribs.class : ''
    if (className.split(/\s+/u).includes('header-anchor')) continue
    if (tag === 'br' || tag === 'hr') {
      out += ' '
      continue
    }
    out += nodeText(child, $)
  }
  return out
}

const extractText = (page: Page): ExtractedPage => {
  const title =
    page.title ||
    (typeof page.frontmatter.title === 'string'
      ? page.frontmatter.title
      : '') ||
    path.basename(page.filePathRelative ?? '')

  const html = String(
    (page as unknown as {contentRendered?: string}).contentRendered ?? '',
  )
  const $ = cheerio.load(html)
  const sections: SearchSection[] = []
  const headings: string[] = []

  let current: {heading: string; anchor?: string; parts: string[]} = {
    heading: '',
    parts: [],
  }

  const flush = (): void => {
    const text = collapse(current.parts.join(' '))
    if (text || current.heading) {
      sections.push({
        heading: current.heading,
        ...(current.anchor ? {anchor: current.anchor} : {}),
        text,
      })
    }
  }

  const walk = (node: any): void => {
    for (const child of node.children ?? []) {
      if (child.type === 'text') {
        current.parts.push(child.data)
        continue
      }
      if (child.type !== 'tag') continue
      const tag = child.tagName?.toLowerCase()
      if (!tag || tag === 'script' || tag === 'style') continue
      const className =
        typeof child.attribs?.class === 'string' ? child.attribs.class : ''
      if (className.split(/\s+/u).includes('header-anchor')) continue

      // 页面标题由 page.title 单独提供，正文里的 H1 不重复进 sections
      if (tag === 'h1') continue

      if (/^h[2-6]$/u.test(tag)) {
        const headingText = collapse(nodeText(child, $))
        if (!headingText) continue
        flush()
        headings.push(headingText)
        const id =
          typeof child.attribs?.id === 'string' ? child.attribs.id : undefined
        current = {
          heading: headingText,
          ...(id ? {anchor: id} : {}),
          parts: [],
        }
        continue
      }

      if (tag === 'br' || tag === 'hr') {
        current.parts.push(' ')
        continue
      }

      walk(child)
    }
  }

  walk($.root()[0])
  flush()

  const bodyText = sections.map((section) => section.text).join('\n')
  const rawCustomFields: RawCustomField[] = []
  const frontmatter = page.frontmatter as Record<string, unknown>
  const pushField = (label: string, value: unknown): void => {
    if (typeof value === 'string' && value.trim()) {
      rawCustomFields.push({label, value: value.trim()})
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.trim()) {
          rawCustomFields.push({label, value: item.trim()})
        }
      }
    }
  }
  pushField('分类', frontmatter.category)
  pushField('标签', frontmatter.tags ?? frontmatter.tag)

  return {title, headings, sections, text: bodyText, customFields: rawCustomFields}
}

const preToken = (text: string): string =>
  tokenizeSearchText(text).join(' ')

const buildMiniSearchIndex = (app: App) => {
  const index = new MiniSearch(miniSearchOptions)
  let count = 0

  for (const page of app.pages) {
    if (!isArchivePage(page)) continue
    if (page.frontmatter.search === false) continue

    const extracted = extractText(page)
    index.add({
      id: page.path,
      title: preToken(extracted.title),
      headings: preToken(extracted.headings.join('\n')),
      text: preToken(extracted.text),
      customFields: preToken(
        extracted.customFields.map((field) => field.value).join('\n'),
      ),
      rawTitle: extracted.title,
      sections: extracted.sections,
      rawCustomFields: extracted.customFields,
    })
    count += 1
  }

  return {index, count}
}

const buildWorkerCode = async (encodedIndex: string): Promise<string> => {
  const result = await esbuild({
    entryPoints: [WORKER_SOURCE],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    write: false,
    minify: true,
    logLevel: 'silent',
    define: {
      __SITE_SEARCH_INDEX__: JSON.stringify(encodedIndex),
    },
  })
  const output = result.outputFiles?.[0]
  if (!output) throw new Error('esbuild 没有产出搜索 worker')
  return output.text
}

/**
 * 开发模式中间件：把 onPrepared 写出的临时 worker 作为经典脚本提供在
 * `<base>__search-worker.js`。客户端 dev 只写这个固定 URL，不会出现静态
 * `new Worker(new URL(...))` 被生产构建一并打出一个几 MB 的 dev worker。
 */
export const searchDevWorkerMiddleware = () => ({
  name: 'site-search-dev-worker',
  apply: 'serve' as const,
  configureServer(server: {
    middlewares: {
      use: (
        handler: (
          req: {url?: string},
          res: {
            statusCode: number
            setHeader: (name: string, value: string) => void
            end: (body?: string) => void
          },
          next: () => void,
        ) => void,
      ) => void
    }
  }) {
    server.middlewares.use((req, res, next) => {
      const pathname = (req.url ?? '').split('?')[0]
      if (!pathname.endsWith('/__search-worker.js')) return next()
      if (!existsSync(DEV_WORKER_PATH)) {
        res.statusCode = 503
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        res.end('/* search worker is not ready */')
        return
      }
      res.statusCode = 200
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(readFileSync(DEV_WORKER_PATH, 'utf8'))
    })
  },
})

export const searchIndexPlugin = (app: App) => {
  let encodedIndex = ''

  return {
    name: 'site-search-index',

    define: {
      // VuePress 的 define 钩子会自行序列化，这里给原始字符串（不要再
      // JSON.stringify，否则客户端拿到带引号的路径请求 `/%22assets/...%22`）
      __SITE_SEARCH_WORKER__: app.env.isDev
        ? '__search-worker.js'
        : `assets/slimsearch.${BUILD_ID}.js`,
    },

    onInitialized: () => {
      const { index, count } = buildMiniSearchIndex(app)
      const json = JSON.stringify(index.toJSON())
      encodedIndex = encodeSearchIndex(json)
      console.log(
        `[search-index] MiniSearch ${count} 页 · json ${(json.length / 1048576).toFixed(2)}MB · encoded ${(encodedIndex.length / 1048576).toFixed(2)}MB`,
      )
    },

    onPrepared: async () => {
      if (!app.env.isDev) return
      const code = await buildWorkerCode(encodedIndex)
      await fs.mkdir(path.dirname(DEV_WORKER_PATH), {recursive: true})
      await fs.writeFile(DEV_WORKER_PATH, code)
    },

    onGenerated: async () => {
      if (!app.env.isBuild) return
      const code = await buildWorkerCode(encodedIndex)
      const outputFile = app.dir.dest(`assets/slimsearch.${BUILD_ID}.js`)
      await fs.mkdir(path.dirname(outputFile), {recursive: true})
      await fs.writeFile(outputFile, code)
    },
  }
}
