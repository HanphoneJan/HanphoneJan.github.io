/**
 * 站点搜索 worker（离线的原文子串检索）。
 *
 * 语料只有几百篇、几百万字符：直接解压页面 sections 原文，用 `indexOf`
 * 做**原文子串匹配**，不再有中文分词器 / 二元组 / bigram 碰撞：
 *   - 查询按空白拆成 term，每个 term 必须作为连续子串出现在页面里；
 *   - 窗口函数就是窗口函数，接口函数不会命中；
 *   - 英文/代码词按小写子串匹配，HTTP/2、C++ 等符号原样保留；
 *   - 精确查询命中少于 2 页时，再尝试用 Segmenter 拆词做低权重兜底
 *     （只在精确结果不足时补充，避免污染正常精确结果）。
 *
 * 由 `.vuepress/plugins/search-index.ts` 用 esbuild 打成经典 IIFE，
 * `__SITE_SEARCH_INDEX__` 内嵌 zlib + base64 的页面原文 JSON。
 *
 * 消息协议：
 *   主线程 → {type:'search', id, query}
 *   worker → {type:'search', id, results, error?}
 */
import { decodeSearchIndex } from './codec'
import type {
  MatchedContent,
  MatchedItem,
  RawCustomField,
  SearchPageRecord,
  SearchRequest,
  SearchResponse,
  SearchResult,
  SearchSection,
} from './types'

declare const __SITE_SEARCH_INDEX__: string
declare const self: DedicatedWorkerGlobalScope

interface RuntimeSection {
  headingOriginal: string
  headingLower: string
  textOriginal: string
  textLower: string
  anchor?: string
}

interface RuntimeCustomField {
  label: string
  valueOriginal: string
  valueLower: string
  displayOriginal: string
  displayLower: string
}

interface RuntimePage {
  record: SearchPageRecord
  titleLower: string
  sections: RuntimeSection[]
  customFields: RuntimeCustomField[]
}

const rawPages = JSON.parse(
  decodeSearchIndex(__SITE_SEARCH_INDEX__),
) as SearchPageRecord[]

const pages: RuntimePage[] = rawPages.map((record) => {
  const sections: RuntimeSection[] = (record.sections ?? []).map(
    (section: SearchSection) => ({
      headingOriginal: section.heading ?? '',
      headingLower: (section.heading ?? '').toLowerCase(),
      textOriginal: section.text ?? '',
      textLower: (section.text ?? '').toLowerCase(),
      ...(section.anchor ? {anchor: section.anchor} : {}),
    }),
  )
  const customFields: RuntimeCustomField[] = (record.customFields ?? []).map(
    (field: RawCustomField) => {
      const displayOriginal = `${field.label}: ${field.value}`
      return {
        label: field.label,
        valueOriginal: field.value,
        valueLower: field.value.toLowerCase(),
        displayOriginal,
        displayLower: displayOriginal.toLowerCase(),
      }
    },
  )
  return {
    record,
    titleLower: (record.title ?? '').toLowerCase(),
    sections,
    customFields,
  }
})

const SEGMENTER =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh-CN', {granularity: 'word'})
    : null

/** 兜底拆词时可以丢掉的语气/结构单字；其它单字（如「三」）丢掉就不兜底 */
const DROPPABLE_SINGLES = new Set('的了着地得吗呢吧啊呀'.split(''))

const countOccurrences = (haystack: string, needle: string): number => {
  if (!needle) return 0
  let count = 0
  let from = 0
  while (from <= haystack.length - needle.length) {
    const at = haystack.indexOf(needle, from)
    if (at < 0) break
    count += 1
    from = at + needle.length
  }
  return count
}

const termInPage = (page: RuntimePage, term: string): boolean =>
  page.titleLower.includes(term) ||
  page.sections.some(
    (section) =>
      section.headingLower.includes(term) ||
      section.textLower.includes(term),
  ) ||
  page.customFields.some(
    (field) =>
      field.valueLower.includes(term) ||
      field.displayLower.includes(term),
  )

const scorePage = (
  page: RuntimePage,
  terms: string[],
  phraseLower: string,
): number => {
  let score = 0
  const title = page.titleLower

  if (terms.length === 1) {
    const term = terms[0]
    if (title.trim() === term) score += 1200
    else if (title.includes(term)) {
      score += 180
      if (title.startsWith(term)) score += 60
    }
  } else if (terms.every((term) => title.includes(term))) {
    score += 200
  }

  if (title.includes(phraseLower)) {
    score += 60
  }

  for (const term of terms) {
    const titleCount = countOccurrences(title, term)
    if (titleCount > 0) {
      score += 35 + Math.log1p(titleCount) * 8
    }

    let headingHits = 0
    let headingExact = 0
    for (const section of page.sections) {
      if (!section.headingLower) continue
      if (section.headingLower.includes(term)) {
        headingHits += 1
        if (section.headingLower.trim() === term) headingExact += 1
      }
    }
    if (headingHits > 0) {
      score += 18 * headingHits + 10 * headingExact
    }

    let bodyScore = 0
    for (const section of page.sections) {
      if (!section.textLower) continue
      const tf = countOccurrences(section.textLower, term)
      if (tf <= 0) continue
      const lengthNorm = Math.log1p(section.textLower.length / 300)
      bodyScore +=
        (2.5 + Math.log1p(tf) * 4.5) / (1 + 0.45 * lengthNorm)
    }
    score += Math.min(bodyScore, 400)

    for (const field of page.customFields) {
      if (field.valueLower.includes(term)) score += 18
    }
  }

  return score
}

const fallbackTermsFor = (terms: string[]): string[] | null => {
  const out = new Set<string>()
  for (const term of terms) {
    if (!/[\u3400-\u9fff]/u.test(term) || [...term].length < 4) {
      out.add(term)
      continue
    }
    const segments = SEGMENTER
      ? [...SEGMENTER.segment(term)]
          .filter((item) => item.isWordLike)
          .map((item) => item.segment)
      : []
    if (
      segments.some(
        (segment) =>
          [...segment].length === 1 && !DROPPABLE_SINGLES.has(segment),
      )
    ) {
      // 例如「三阶段提交」里的单字「三」被丢掉后只剩「阶段+提交」，
      // 拿它兜底只会把「阶段 / 提交」散落的无关页翻出来，宁可不兜底。
      return null
    }
    const parts = segments.filter((part) => [...part].length >= 2)
    if (parts.length >= 2) {
      for (const part of parts) out.add(part.toLowerCase())
    } else {
      out.add(term)
    }
  }
  const list = [...out]
  if (list.length < 2) return null
  if (
    list.length === terms.length &&
    list.every((term, index) => term === terms[index])
  ) {
    return null
  }
  return list
}

const mergeRanges = (
  ranges: Array<[number, number]>,
): Array<[number, number]> => {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

const occurrenceRanges = (
  textLower: string,
  term: string,
  offset = 0,
): Array<[number, number]> => {
  if (!term) return []
  const ranges: Array<[number, number]> = []
  let from = 0
  while (from <= textLower.length - term.length) {
    const at = textLower.indexOf(term, from)
    if (at < 0) break
    ranges.push([at + offset, at + term.length + offset])
    from = at + Math.max(term.length, 1)
  }
  return ranges
}

const buildMatchedContent = (
  textOriginal: string,
  textLower: string,
  phraseLower: string,
  terms: string[],
): MatchedContent | null => {
  let ranges = occurrenceRanges(textLower, phraseLower)
  if (!ranges.length) {
    ranges = terms.flatMap((term) => occurrenceRanges(textLower, term))
  }
  if (!ranges.length) return null
  ranges = mergeRanges(ranges)

  if (textOriginal.length <= 150) {
    return {
      text: textOriginal,
      highlights: ranges.flatMap(([start, end]) => [start, end]),
    }
  }

  const first = ranges[0]
  let windowStart = Math.max(0, first[0] - 30)
  let windowEnd = Math.min(textOriginal.length, windowStart + 140)
  windowStart = Math.max(0, windowEnd - 140)
  windowEnd = Math.min(textOriginal.length, windowStart + 140)

  const prefix = windowStart > 0 ? '… ' : ''
  const suffix = windowEnd < textOriginal.length ? ' …' : ''
  const slice = textOriginal.slice(windowStart, windowEnd)
  const highlights = ranges
    .filter(([from, to]) => from >= windowStart && to <= windowEnd)
    .flatMap(([from, to]) => [
      from - windowStart + prefix.length,
      to - windowStart + prefix.length,
    ])
  return {text: `${prefix}${slice}${suffix}`, highlights}
}

const buildResult = (
  page: RuntimePage,
  terms: string[],
  phraseLower: string,
): SearchResult => {
  const path = page.record.path
  const contents: Array<{item: MatchedItem; priority: number; order: number}> = []
  let order = 0

  const titleContent = buildMatchedContent(
    page.record.title,
    page.titleLower,
    phraseLower,
    terms,
  )
  if (titleContent) {
    contents.push({
      item: {type: 'title', path, display: [titleContent]},
      priority: 0,
      order: order++,
    })
  }

  for (const section of page.sections) {
    if (section.headingOriginal) {
      const headingDisplay = buildMatchedContent(
        section.headingOriginal,
        section.headingLower,
        phraseLower,
        terms,
      )
      if (headingDisplay) {
        contents.push({
          item: {
            type: 'heading',
            path,
            ...(section.anchor ? {anchor: section.anchor} : {}),
            display: [headingDisplay],
          },
          priority: 1,
          order: order++,
        })
      }
    }
    if (section.textOriginal) {
      const textDisplay = buildMatchedContent(
        section.textOriginal,
        section.textLower,
        phraseLower,
        terms,
      )
      if (textDisplay) {
        contents.push({
          item: {
            type: 'text',
            path,
            ...(section.headingOriginal
              ? {header: section.headingOriginal}
              : {}),
            ...(section.anchor ? {anchor: section.anchor} : {}),
            display: [textDisplay],
          },
          priority: 2,
          order: order++,
        })
      }
    }
  }

  for (const field of page.customFields) {
    const display = buildMatchedContent(
      field.displayOriginal,
      field.displayLower,
      phraseLower,
      terms,
    )
    if (!display) continue
    contents.push({
      item: {type: 'customField', path, display: [display]},
      priority: 3,
      order: order++,
    })
  }

  contents.sort((a, b) => a.priority - b.priority || a.order - b.order)
  let items = contents.slice(0, 5).map((entry) => entry.item)

  if (!items.length) {
    const fallbackSection = page.sections.find((section) => section.textOriginal)
    items = [
      {
        type: 'text',
        path,
        ...(fallbackSection?.headingOriginal
          ? {header: fallbackSection.headingOriginal}
          : {}),
        ...(fallbackSection?.anchor
          ? {anchor: fallbackSection.anchor}
          : {}),
        display: [
          {
            text: (fallbackSection?.textOriginal ?? page.record.title).slice(
              0,
              140,
            ),
            highlights: [],
          },
        ],
      },
    ]
  }

  return {title: page.record.title, path, contents: items}
}

const runSearch = (rawQuery: string): SearchResult[] => {
  const queryNormalized = rawQuery.trim().replace(/\s+/gu, ' ')
  if (!queryNormalized) return []
  const queryLower = queryNormalized.toLowerCase()
  const terms = queryLower.split(' ').filter(Boolean)
  if (!terms.length) return []

  const exactMatches: Array<{page: RuntimePage; score: number}> = []
  for (const page of pages) {
    if (!terms.every((term) => termInPage(page, term))) continue
    exactMatches.push({page, score: scorePage(page, terms, queryLower)})
  }
  exactMatches.sort((a, b) => b.score - a.score)

  const results = exactMatches
    .slice(0, 50)
    .map(({page}) => buildResult(page, terms, queryLower))

  // 精确短语只要命中足够多页就直接返回；否则再用拆词兜底补相关页，
  // 兜底结果永远排在精确结果之后（窗口函数等精确词不会被拆词噪声污染）。
  if (exactMatches.length >= 2) return results

  const fallbackTerms = fallbackTermsFor(terms)
  if (!fallbackTerms) return results

  const exactSet = new Set(exactMatches.map(({page}) => page))
  const fallbackMatches: Array<{page: RuntimePage; score: number}> = []
  for (const page of pages) {
    if (exactSet.has(page)) continue
    if (!fallbackTerms.every((term) => termInPage(page, term))) continue
    fallbackMatches.push({
      page,
      score: scorePage(page, fallbackTerms, fallbackTerms.join(' ')),
    })
  }
  fallbackMatches.sort((a, b) => b.score - a.score)

  const fallbackResults = fallbackMatches
    .slice(0, 10)
    .map(({page}) =>
      buildResult(page, fallbackTerms, fallbackTerms.join(' ')),
    )

  return [...results, ...fallbackResults]
}

self.addEventListener('message', (event: MessageEvent<SearchRequest>) => {
  const request = event.data
  if (!request || request.type !== 'search') return

  try {
    const results = runSearch(request.query)
    const response: SearchResponse = {
      type: 'search',
      id: request.id,
      results,
    }
    self.postMessage(response)
  } catch (error) {
    const response: SearchResponse = {
      type: 'search',
      id: request.id,
      results: [],
      error: error instanceof Error ? error.message : String(error),
    }
    self.postMessage(response)
  }
})
