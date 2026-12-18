/**
 * 搜索历史（站点自管）。
 *
 * localStorage key 沿用旧版 search-helper 的 `VUEPRESS_SEARCH_QUERY_HISTORY`
 * / `VUEPRESS_SEARCH_RESULT_HISTORY`，读者已有历史不丢；查询历史保存的是
 * 用户原始输入（不再存切词后的串）。
 *
 * 惰性初始化：SearchModalPanel 里调用 useQueryHistory/useResultHistory，而
 * 该组件模块也会进入 SSR 图（点击打开前不挂载），顶层不能直接碰 localStorage。
 */
import type { Ref } from 'vue'
import { ref } from 'vue'
import type { MatchedContent, MatchedItem } from './types'
import { getResultPath } from './types'
import { SEARCH_OPTIONS } from './config'

const QUERY_HISTORY_KEY = 'VUEPRESS_SEARCH_QUERY_HISTORY'
const RESULT_HISTORY_KEY = 'VUEPRESS_SEARCH_RESULT_HISTORY'

export interface ResultHistoryItem {
  header?: string
  link: string
  display: MatchedContent[]
}

const readStorage = <T>(key: string): T[] => {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeStorage = (key: string, value: unknown[]): void => {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 隐私模式 / 配额满：本次会话内仍保留内存态 */
  }
}

let queryHistoriesRef: Ref<string[]> | null = null
let resultHistoriesRef: Ref<ResultHistoryItem[]> | null = null

const getQueryHistories = (): Ref<string[]> => {
  if (!queryHistoriesRef) {
    queryHistoriesRef = ref(readStorage<string>(QUERY_HISTORY_KEY))
  }
  return queryHistoriesRef
}

const getResultHistories = (): Ref<ResultHistoryItem[]> => {
  if (!resultHistoriesRef) {
    resultHistoriesRef = ref(
      readStorage<ResultHistoryItem>(RESULT_HISTORY_KEY),
    )
  }
  return resultHistoriesRef
}

export const useQueryHistory = () => {
  const count = SEARCH_OPTIONS.queryHistoryCount
  const enabled = count > 0
  const queryHistories = getQueryHistories()

  const addQueryHistory = (item: string): void => {
    if (!enabled || !item) return
    const next = [
      ...new Set([item, ...queryHistories.value.slice(0, count - 1)]),
    ]
    queryHistories.value = next
    writeStorage(QUERY_HISTORY_KEY, next)
  }

  const removeQueryHistory = (index: number): void => {
    const next = [
      ...queryHistories.value.slice(0, index),
      ...queryHistories.value.slice(index + 1),
    ]
    queryHistories.value = next
    writeStorage(QUERY_HISTORY_KEY, next)
  }

  return {
    enabled,
    queryHistories,
    addQueryHistory,
    removeQueryHistory,
  }
}

export const useResultHistory = () => {
  const count = SEARCH_OPTIONS.resultHistoryCount
  const enabled = count > 0
  const resultHistories = getResultHistories()

  const addResultHistory = (item: MatchedItem): void => {
    if (!enabled) return
    const entry: ResultHistoryItem = {
      link: getResultPath(item),
      display: item.display,
    }
    if ('header' in item && item.header) entry.header = item.header
    const next = [entry, ...resultHistories.value.slice(0, count - 1)]
    resultHistories.value = next
    writeStorage(RESULT_HISTORY_KEY, next)
  }

  const removeResultHistory = (index: number): void => {
    const next = [
      ...resultHistories.value.slice(0, index),
      ...resultHistories.value.slice(index + 1),
    ]
    resultHistories.value = next
    writeStorage(RESULT_HISTORY_KEY, next)
  }

  return {
    enabled,
    resultHistories,
    addResultHistory,
    removeResultHistory,
  }
}
