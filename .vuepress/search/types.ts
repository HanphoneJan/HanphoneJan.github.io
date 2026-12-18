/**
 * 站内搜索的数据结构（worker ↔ 弹窗共用）。
 *
 * 结果结构沿用 search-helper 的形状，方便 SearchModalPanel 的模板和结果历史
 * 基本不改；`path` 直接放在条目上，不再依赖插件从 numeric id 查 store。
 */
export interface MatchedContent {
  text: string
  /** 扁平高亮区间：[start0, end0, start1, end1, ...] */
  highlights: number[]
}

export interface MatchedItemBase {
  path: string
  display: MatchedContent[]
}

export interface TitleMatchedItem extends MatchedItemBase {
  type: 'title'
}

export interface HeadingMatchedItem extends MatchedItemBase {
  type: 'heading'
  anchor?: string
}

export interface TextMatchedItem extends MatchedItemBase {
  type: 'text'
  header?: string
  anchor?: string
}

export interface CustomFieldMatchedItem extends MatchedItemBase {
  type: 'customField'
  index?: string
}

export type MatchedItem =
  | TitleMatchedItem
  | HeadingMatchedItem
  | TextMatchedItem
  | CustomFieldMatchedItem

export interface SearchResult {
  title: string
  path: string
  contents: MatchedItem[]
}

export interface SearchRequest {
  type: 'search'
  id: number
  /** 用户原始输入（用于摘要里优先匹配完整短语） */
  query: string
  /** 客户端 splitSearchQuery 切好的词（空格拼接后交给 MiniSearch） */
  tokens: string[]
}

export interface SearchResponse {
  type: 'search'
  id: number
  results: SearchResult[]
  error?: string
}

export interface SearchSection {
  heading: string
  anchor?: string
  text: string
}

export interface RawCustomField {
  label: string
  value: string
}

export interface SearchPage {
  id: string
  rawTitle: string
  sections: SearchSection[]
  rawCustomFields: RawCustomField[]
}

/** 匹配条目对应的跳转地址 */
export const getResultPath = (item: MatchedItem): string =>
  `${item.path}${'anchor' in item && item.anchor ? `#${item.anchor}` : ''}`
