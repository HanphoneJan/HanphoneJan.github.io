import type {
  HomeCounts,
  HomeData,
  HomePracticeItem,
  HomeQuizPage,
  HomeRecentItem,
} from '../src/components/home/types'
import { practiceSpecs } from './practice-data'
import { isArchivePage } from './search/filter'

/**
 * 首页的构建期数据（`__SITE_DATA__['home-data']`）。
 *
 * 为什么在构建期算：首页要展示「最近更新」和练习/自测的跳转表，但页面
 * 本身必须 SSR 直出，不能等客户端再拼；自测进度与草稿只存在浏览器里，
 * 构建期只发静态映射（页面标题/地址），不发题面、不发正文。
 *
 * 依赖的 `page.data.git` 来自 hope 主题自带的 `@vuepress/plugin-git`，
 * `define` 钩子执行时 `app.pages` 与页面数据都已就绪；没有 git 仓库
 * （浅克隆/非 git 目录）时 `git` 字段缺失，`recent` 退化为空数组。
 */
interface PageLike {
  path?: string
  title?: string | null
  filePathRelative?: string | null
  frontmatter?: Record<string, unknown>
  data?: unknown
  content?: string | null
  contentRendered?: string | null
}

export interface HomeAppLike {
  pages: readonly unknown[]
  dir: {source(): string}
}

const RECENT_LIMIT = 6
const QUIZ_DETECT = /^ {0,3}:::[ \t]+quiz(?:[ \t]|$)/m

const shanghaiDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function formatShanghaiDate(ms: number): string {
  const parts = shanghaiDate.formatToParts(new Date(ms))
  const pick = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function firstText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = firstText(item)
      if (text) return text
    }
  }
  return ''
}

function baseNameOf(rel: string): string {
  const last = rel.split('/').pop() ?? rel
  return last.replace(/\.(md|mdx)$/i, '')
}

function titleOf(page: PageLike, rel: string): string {
  const title = typeof page.title === 'string' ? page.title.trim() : ''
  if (title) return title
  const fm = page.frontmatter ?? {}
  const fmTitle = typeof fm.title === 'string' ? fm.title.trim() : ''
  if (fmTitle) return fmTitle
  // taxonomy 对 intro/index/readme 不从文件名兜底（它们通常有正文 H1）；
  // 首页列表不能出现空白标题，最后仍退回文件名本身。
  return baseNameOf(rel)
}

function normalizeRel(rel: string): string {
  return rel.replace(/\\/g, '/')
}

function buildRecent(pages: readonly PageLike[]): HomeRecentItem[] {
  const candidates: Array<{updatedTime: number; item: HomeRecentItem}> = []
  for (const page of pages) {
    const relRaw = page.filePathRelative
    if (typeof relRaw !== 'string' || !relRaw) continue
    const fm = page.frontmatter ?? {}
    if (!isArchivePage({filePathRelative: relRaw, frontmatter: fm})) continue
    if (fm.search === false) continue
    if (typeof page.path !== 'string' || !page.path) continue

    const git = (page.data as {git?: {updatedTime?: unknown}} | undefined)?.git
    const updatedTime = typeof git?.updatedTime === 'number' ? git.updatedTime : 0
    if (!Number.isFinite(updatedTime) || updatedTime <= 0) continue

    const rel = normalizeRel(relRaw)
    candidates.push({
      updatedTime,
      item: {
        title: titleOf(page, rel),
        path: page.path,
        category: firstText(fm.category),
        date: formatShanghaiDate(updatedTime),
      },
    })
  }
  candidates.sort(
    (a, b) =>
      b.updatedTime - a.updatedTime || a.item.path.localeCompare(b.item.path),
  )
  return candidates.slice(0, RECENT_LIMIT).map((entry) => entry.item)
}

function hasQuizMarkup(page: PageLike): boolean {
  // 页面在 createPage 阶段就已渲染成 HTML，直接看是否真的产出了自测组件：
  // 代码块里写字面 `::: quiz` 不会命中，也不依赖另写一份容器解析规则。
  const rendered = typeof page.contentRendered === 'string' ? page.contentRendered : ''
  if (rendered) return rendered.includes('<SelfTest')
  const source = typeof page.content === 'string' ? page.content : ''
  return QUIZ_DETECT.test(source)
}

/** 纯构建函数（不读缓存），测试/脚本可直接传一个最小 app 形状。 */
export function buildHomeData(app: HomeAppLike): HomeData {
  const sourceDir = app.dir.source()
  const pages = app.pages as unknown as PageLike[]
  const counts: HomeCounts = {docs: 0, problems: 0, patterns: 0}
  const quizPages: Record<string, HomeQuizPage> = {}

  for (const page of pages) {
    const relRaw = page.filePathRelative
    if (typeof relRaw !== 'string' || !relRaw) continue
    const rel = normalizeRel(relRaw)
    const fm = page.frontmatter ?? {}

    if (rel.startsWith('docs/')) counts.docs += 1
    else if (rel.startsWith('code-training/docs/problems/')) counts.problems += 1
    else if (rel.startsWith('code-training/docs/patterns/')) counts.patterns += 1

    if (
      (rel.startsWith('docs/') || rel.startsWith('code-training/docs/')) &&
      !fm.home &&
      typeof page.path === 'string' &&
      page.path &&
      hasQuizMarkup(page)
    ) {
      quizPages[rel] = {title: titleOf(page, rel), path: page.path}
    }
  }

  const practice: Record<string, HomePracticeItem> = {}
  for (const spec of practiceSpecs(sourceDir)) {
    practice[spec.problemKey] = {
      title: spec.title,
      practicePath: spec.practicePath,
    }
  }

  return {
    recent: buildRecent(pages),
    quizPages,
    practice,
    counts,
  }
}

let cached: {sourceDir: string; data: HomeData} | null = null

/** 带缓存的构建入口：Vite 解析客户端/服务端配置时会各调一次 define。 */
export function homeData(app: HomeAppLike): HomeData {
  const sourceDir = app.dir.source()
  if (cached?.sourceDir === sourceDir) return cached.data
  const data = buildHomeData(app)
  cached = {sourceDir, data}
  return data
}
