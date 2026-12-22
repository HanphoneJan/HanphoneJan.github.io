/**
 * 站点搜索 worker（离线的原文子串检索）。
 *
 * 检索规则与打分在 `engine.ts`，这里只负责解压内嵌索引、注册消息监听。
 * 由 `.vuepress/plugins/search-index.ts` 用 esbuild 打成经典 IIFE，
 * `__SITE_SEARCH_INDEX__` 内嵌 zlib + base64 的页面原文 JSON。
 *
 * 消息协议：
 *   主线程 → {type:'search', id, query}
 *   worker → {type:'search', id, results, error?}
 */
import { decodeSearchIndex } from './codec'
import { createSearch } from './engine'
import type {
  SearchPageRecord,
  SearchRequest,
  SearchResponse,
} from './types'

declare const __SITE_SEARCH_INDEX__: string
declare const self: DedicatedWorkerGlobalScope

const rawPages = JSON.parse(
  decodeSearchIndex(__SITE_SEARCH_INDEX__),
) as SearchPageRecord[]

const search = createSearch(rawPages)

self.addEventListener('message', (event: MessageEvent<SearchRequest>) => {
  const request = event.data
  if (!request || request.type !== 'search') return

  try {
    const results = search(request.query)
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
