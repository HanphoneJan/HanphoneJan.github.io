/**
 * 站点搜索 worker（MiniSearch）。
 *
 * 由 `.vuepress/plugins/search-index.ts` 用 esbuild 打成一个自包含的经典
 * 脚本，索引以 `__SITE_SEARCH_INDEX__`（zlib + base64 的 MiniSearch JSON）内嵌。
 *
 * 查询协议：
 *   主线程 → {type:'search', id, query, tokens}
 *   worker → {type:'search', id, results, error?}
 *
 * 匹配用 `tokens.join(' ')`（MiniSearch 的 whitespace tokenizer），不在这里
 * 再分词；摘要/高亮优先匹配原始 `query` 连续短语，否则按 token 查找。
 */
import MiniSearch from 'minisearch'

import { decodeSearchIndex } from './codec'
import {
  miniSearchOptions,
  miniSearchQueryOptions,
} from './options'
import type {
  MatchedContent,
  MatchedItem,
  RawCustomField,
  SearchRequest,
  SearchResponse,
  SearchResult,
  SearchSection,
} from './types'

declare const __SITE_SEARCH_INDEX__: string
declare const self: DedicatedWorkerGlobalScope

interface StoredHit {
  id: string
  rawTitle?: string
  sections?: SearchSection[]
  rawCustomFields?: RawCustomField[]
}

const index = MiniSearch.loadJSON<Record<string, unknown>>(
  decodeSearchIndex(__SITE_SEARCH_INDEX__),
  miniSearchOptions,
)

const normalize = (text: string): string => text.toLowerCase()

const occurrences = (
  text: string,
  term: string,
  offset = 0,
): Array<[number, number]> => {
  const haystack = normalize(text)
  const needle = normalize(term)
  if (!needle.trim()) return []
  const ranges: Array<[number, number]> = []
  let from = 0
  while (from <= haystack.length - needle.length) {
    const at = haystack.indexOf(needle, from)
    if (at < 0) break
    ranges.push([at + offset, at + needle.length + offset])
    from = at + Math.max(needle.length, 1)
  }
  return ranges
}

const mergeRanges = (ranges: Array<[number, number]>): Array<[number, number]> => {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

const buildMatchedContent = (
  text: string,
  rawQuery: string,
  tokens: string[],
): MatchedContent | null => {
  let ranges = occurrences(text, rawQuery)
  if (!ranges.length) {
    ranges = tokens.flatMap((token) => occurrences(text, token))
  }
  if (!ranges.length) return null
  ranges = mergeRanges(ranges)

  if (text.length <= 140) {
    return {
      text,
      highlights: ranges.flatMap(([start, end]) => [start, end]),
    }
  }

  const first = ranges[0]
  const windowStart = Math.max(0, first[0] - 30)
  const windowEnd = Math.min(text.length, windowStart + 140)
  const start = Math.max(0, windowEnd - 140)
  const end = Math.max(windowEnd, start + 120)
  const prefix = start > 0 ? '… ' : ''
  const suffix = end < text.length ? ' …' : ''
  const slice = text.slice(start, end)
  const highlights = ranges
    .filter(([from, to]) => from >= start && to <= end)
    .flatMap(([from, to]) => [from - start + prefix.length, to - start + prefix.length])
  return {text: `${prefix}${slice}${suffix}`, highlights}
}

const TOKEN_WEIGHT = (tokens: string[], text: string): number => {
  const lower = normalize(text)
  return tokens.reduce(
    (score, token) => score + (lower.includes(normalize(token)) ? 1 : 0),
    0,
  )
}

const buildResult = (
  hit: StoredHit,
  rawQuery: string,
  tokens: string[],
): SearchResult => {
  const path = hit.id
  const title = hit.rawTitle ?? ''
  const contents: Array<{item: MatchedItem; priority: number; order: number}> = []
  let order = 0

  const titleContent = buildMatchedContent(title, rawQuery, tokens)
  if (titleContent) {
    contents.push({
      item: {type: 'title', path, display: [titleContent]},
      priority: 0,
      order: order++,
    })
  }

  for (const section of hit.sections ?? []) {
    if (section.heading) {
      const headingDisplay = buildMatchedContent(
        section.heading,
        rawQuery,
        tokens,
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
    if (section.text) {
      const textDisplay = buildMatchedContent(section.text, rawQuery, tokens)
      if (textDisplay) {
        contents.push({
          item: {
            type: 'text',
            path,
            ...(section.heading ? {header: section.heading} : {}),
            ...(section.anchor ? {anchor: section.anchor} : {}),
            display: [textDisplay],
          },
          priority: 2,
          order: order++,
        })
      }
    }
  }

  for (const field of hit.rawCustomFields ?? []) {
    const valueContent = buildMatchedContent(field.value, rawQuery, tokens)
    if (!valueContent) continue
    const prefix = `${field.label}: `
    contents.push({
      item: {
        type: 'customField',
        path,
        display: [
          {
            text: `${prefix}${valueContent.text}`,
            highlights: valueContent.highlights.map((n) => n + prefix.length),
          },
        ],
      },
      priority: 3,
      order: order++,
    })
  }

  contents.sort(
    (a, b) => a.priority - b.priority || a.order - b.order,
  )

  let items = contents.slice(0, 5).map((entry) => entry.item)
  if (!items.length) {
    // MiniSearch 命中了某个字段但摘要找不到（极少见的规范化差异）：
    // 至少给一条正文/标题，保证结果可展示。
    const fallbackText =
      (hit.sections ?? []).find((section) => section.text)?.text ?? title
    items = [
      {
        type: 'text',
        path,
        ...(hit.sections?.[0]?.heading
          ? {header: hit.sections[0].heading}
          : {}),
        ...(hit.sections?.[0]?.anchor
          ? {anchor: hit.sections[0].anchor}
          : {}),
        display: [{text: fallbackText.slice(0, 140), highlights: []}],
      },
    ]
  }

  return {title, path, contents: items}
}

const runSearch = (request: SearchRequest): SearchResult[] => {
  const tokens = request.tokens.filter((token) => token.trim())
  if (!tokens.length) return []

  const hits = index.search(
    tokens.join(' '),
    miniSearchQueryOptions,
  ) as unknown as StoredHit[]

  // 先多取一些，客户端还会按原始查询做标题重排后再截到 20 页
  return hits.slice(0, 50).map((hit) =>
    buildResult(hit, request.query, tokens),
  )
}

self.addEventListener('message', (event: MessageEvent<SearchRequest>) => {
  const request = event.data
  if (!request || request.type !== 'search') return

  try {
    const results = runSearch(request)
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
