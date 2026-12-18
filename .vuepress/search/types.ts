/**
 * 站内搜索的数据结构（worker ↔ 弹窗共用）。
 *
 * 搜索 worker 直接对压缩存储的页面原文做子串匹配（不做中文分词），
 * 结果条目上带 `path`，便于跳转和结果历史。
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
  /** 用户原始输入（worker 直接按子串匹配，不再经过分词） */
  query: string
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

/** 构建期写入 worker 的页面记录（原文保留用于子串校验、排序和摘要） */
export interface SearchPageRecord {
  path: string
  title: string
  sections: SearchSection[]
  customFields: RawCustomField[]
}

/** 匹配条目对应的跳转地址 */
export const getResultPath = (item: MatchedItem): string =>
  `${item.path}${'anchor' in item && item.anchor ? `#${item.anchor}` : ''}`
