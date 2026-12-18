/**
 * MiniSearch 索引配置（构建期和 worker 共用，必须完全一致）。
 *
 * 字段值在构建期先由 `tokenizeSearchText` 切好、用空格拼接；搜索时客户端
 * `splitSearchQuery` 也切好、空格拼接。MiniSearch 自己的 tokenizer 只按空白
 * 切分，因此不会发生 rc.144 slimsearch 那种「索引/查询各切一次不一致」的问题。
 */
export const SEARCH_FIELDS = ['title', 'headings', 'text', 'customFields'] as const

export const SEARCH_STORE_FIELDS = [
  'rawTitle',
  'sections',
  'rawCustomFields',
] as const

export const searchTokenizer = (text: string): string[] =>
  text.split(/\s+/u).filter(Boolean)

export const searchProcessTerm = (term: string): string => term.toLowerCase()

export const miniSearchOptions = {
  idField: 'id',
  fields: [...SEARCH_FIELDS],
  storeFields: [...SEARCH_STORE_FIELDS],
  extractField: (document: Record<string, unknown>, fieldName: string) =>
    document[fieldName] as string,
  tokenize: searchTokenizer,
  processTerm: searchProcessTerm,
}

/**
 * 每次 search 的选项。字段权重先用 benchmark 调过的初值：
 * 标题 > 分类/标签 > 小标题 > 正文。
 */
export const miniSearchQueryOptions = {
  combineWith: 'AND' as const,
  prefix: false,
  fuzzy: false,
  boost: {
    title: 5,
    headings: 2,
    text: 1,
    customFields: 4,
  },
}
