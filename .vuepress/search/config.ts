/**
 * 搜索客户端共享配置与中文文案。
 *
 * worker 文件名由构建插件通过 `define` 注入 `__SITE_SEARCH_WORKER__`：
 * 生产是 `assets/slimsearch.<BUILD_ID>.js`（沿用原离线缓存/SW 契约），
 * 开发是 Vite 中间件提供的 `__search-worker.js`。
 */
declare const __VUEPRESS_BASE__: string
declare const __SITE_SEARCH_WORKER__: string

export interface SearchLocaleData {
  placeholder: string
  search: string
  clear: string
  remove: string
  searching: string
  cancel: string
  defaultTitle: string
  select: string
  navigate: string
  autocomplete: string
  exit: string
  loading: string
  queryHistory: string
  resultHistory: string
  clearHistory: string
  emptyHistory: string
  emptyResult: string
}

export const SEARCH_LOCALES: Record<string, SearchLocaleData> = {
  '/': {
    cancel: '取消',
    placeholder: '搜索',
    search: '搜索',
    clear: '清除搜索文字',
    remove: '删除当前项目',
    searching: '搜索中',
    defaultTitle: '文档',
    select: '选择',
    navigate: '切换',
    autocomplete: '自动补全',
    exit: '关闭',
    loading: '正在加载搜索索引...',
    queryHistory: '搜索历史',
    resultHistory: '历史结果',
    clearHistory: '清除搜索历史',
    emptyHistory: '无搜索历史',
    emptyResult: '没有找到结果',
  },
}

export interface SearchHotKey {
  key: string
  ctrl?: boolean
  shift?: boolean
  alt?: boolean
  meta?: boolean
}

export const SEARCH_OPTIONS = {
  searchDelay: 150,
  queryHistoryCount: 5,
  resultHistoryCount: 5,
  workerIdleTimeout: 60_000,
  hotKeys: [
    {key: 'k', ctrl: true},
    {key: '/', ctrl: true},
  ] as SearchHotKey[],
}

export const getSearchLocale = (routeLocale: string): SearchLocaleData =>
  SEARCH_LOCALES[routeLocale] ?? SEARCH_LOCALES['/'] ?? Object.values(SEARCH_LOCALES)[0]

export const getSearchWorkerUrl = (): string =>
  `${__VUEPRESS_BASE__}${__SITE_SEARCH_WORKER__}`
