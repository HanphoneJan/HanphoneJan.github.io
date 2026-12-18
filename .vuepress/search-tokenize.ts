/**
 * 中文全文搜索的切词口径：**索引补二元组，查询按「短词整段二元组 / 长词分词」分流**。
 *
 * 为什么需要这一层：索引侧和客户端查询都用 `Intl.Segmenter` 切词，
 * 而 ICU 不认识的词会被拆成单字。实测「可重复读」被切成 `可 / 重复 / 读`，
 * 索引里根本没有「可重复读」这个整词；查询再用 `combineWith: 'and'` 把
 * 三个词拼起来，于是「可」「重复」「读」分别出现在一页里就命中 —— 旧索引下
 * 有 14 页，其中「开发与兼容」「ARM 处理器」这类和隔离级别无关的页面排在前面。
 * 「页缓存」也一样，`页 / 缓 / 存` 三个字让浏览器、Nginx、部署与运维
 * 一起进来。
 *
 * 做法分两头：
 *
 * 1. **索引**（`tokenizeSearchText`，构建期由搜索索引插件调用）：保留
 *    Segmenter 的词，再给每段连续中文补上全部二元组。二元组不依赖 ICU 词典，
 *    所以「可重复读」有 `可重 / 重复 / 复读`，「网页缓存」也有 `页缓 / 缓存`，
 *    查询总能按相邻两字找到它。
 * 2. **查询**（`splitSearchQuery`，浏览器里由 SearchModalPanel 调用）：
 *    - 连续中文段按 Segmenter 词切分，先按功能单字（的 / 了 / 着…）断块并丢掉
 *      功能字（「锁的类型」→ `锁` + `类型`）；
 *    - 块内**没有单字词**时按词出二元组（「三次握手」→ `三次`、`握手`；
 *      「事务隔离级别」→ `事务`、`隔离`、`级别`，不要求中间没有「的」）；
 *    - 块内含单字词且整块 ≤4 字时按整块出二元组（「可重复读」→
 *      `可重`、`重复`、`复读`；「页缓存」→ `页缓`、`缓存`）；
 *    - 更长的块里，孤立的单字词并入相邻词、连续单字合并成二元组，避免
 *      「两阶段提交」被拆成 `两 / 阶段 / 提交` 后单字 `两` 四处命中。
 *
 * 长查询的分流规则保证产生的 token 都是索引里已有的连续二元组（
 * `tokenizeSearchText` 给每一段连续中文补了全部二元组），所以索引侧不用改。
 *
 * 这套切词只影响**查询语义**，不改变索引里的标题/正文提取；`md` 一行都不用
 * 改。回归测试在 `scripts/test-search.ts`，正文口径的说明在 `AGENTS.md`。
 */

/** 单个 CJK 字符（汉字、假名、谚文）。不含中文标点。 */
const CJK_CHAR = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/u

/** 连续 CJK 字符。 */
const CJK_RUN = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]+/gu

/** 非 CJK 的空白/标点。只用于没有 `Intl.Segmenter` 时的降级切词。 */
const NON_WORD = /[\s\p{P}]+/u

/**
 * 出现在查询里时按「句子」而不是「词」处理的功能字。
 *
 * 只收几乎不会单独承载语义的字；像「和」这种（前缀和、路径和、两数之和）
 * 故意不收，否则「前缀和」会被降成「前缀」。
 */
const FUNCTION_SINGLES = new Set('的了着地得吗呢吧啊呀'.split(''))

/** 短于等于这个长度的含单字中文块，按整块出二元组（沿用旧行为）。 */
const AMBIGUOUS_MAX = 4

const isCJK = (text: string): boolean => {
  if (!text) return false
  for (const char of text) if (!CJK_CHAR.test(char)) return false
  return true
}

type WordSegmenter = {
  segment: (input: string) => Iterable<{segment: string}>
}

const segmenterCache = new Map<string, WordSegmenter | null>()

/** 按语言懒建 Segmenter；运行时没有 `Intl.Segmenter` 时返回 null。 */
const getSegmenter = (lang: string): WordSegmenter | null => {
  if (segmenterCache.has(lang)) return segmenterCache.get(lang) ?? null

  const Segmenter = (
    Intl as unknown as {
      Segmenter?: new (locales?: string, options?: {granularity: 'word'}) => WordSegmenter
    }
  ).Segmenter
  let segmenter: WordSegmenter | null = null
  if (typeof Segmenter === 'function') {
    try {
      segmenter = new Segmenter(lang, {granularity: 'word'})
    } catch {
      segmenter = null
    }
  }
  segmenterCache.set(lang, segmenter)
  return segmenter
}

/**
 * 没有 `Intl.Segmenter` 时的降级：按标点分出中文段，段内超过两个字就逐字切。
 * 和插件自带的 `fallbackQuerySplitter` 同一思路，保证老浏览器不会整块丢失。
 */
const fallbackSegments = (text: string): string[] => {
  const out: string[] = []
  let last = 0
  for (const match of text.matchAll(CJK_RUN)) {
    out.push(...text.slice(last, match.index).split(NON_WORD).filter(Boolean))
    const run = match[0]
    if (run.length <= 2) out.push(run)
    else out.push(...run)
    last = match.index + run.length
  }
  out.push(...text.slice(last).split(NON_WORD).filter(Boolean))
  return out
}

const segmentText = (text: string, lang: string): string[] => {
  const segmenter = getSegmenter(lang)
  if (!segmenter) return fallbackSegments(text)
  return [...segmenter.segment(text)].map(({segment}) => segment)
}

/**
 * 把一段文本拆成「非中文段」与「连续中文段」；中文段带自己的 Segmenter 词。
 * 空白只作为分隔，不进任何一侧。
 */
const walkSegments = (
  text: string,
  lang: string,
  onPlain: (segment: string) => void,
  onRun: (run: string, words: string[]) => void,
): void => {
  let run = ''
  let words: string[] = []

  const flush = (): void => {
    if (!run) return
    onRun(run, words)
    run = ''
    words = []
  }

  for (const segment of segmentText(text, lang)) {
    if (!segment.trim()) {
      flush()
      continue
    }
    if (isCJK(segment)) {
      run += segment
      words.push(segment)
      continue
    }
    flush()
    onPlain(segment)
  }
  flush()
}

const bigramsOf = (text: string): string[] => {
  if (text.length <= 1) return [text]
  const out: string[] = []
  for (let index = 0; index + 1 < text.length; index += 1) {
    out.push(text.slice(index, index + 2))
  }
  return out
}

/** 按功能单字把词序列切成块（功能字本身丢掉）。 */
const splitChunks = (words: string[]): string[][] => {
  const chunks: string[][] = []
  let current: string[] = []
  for (const word of words) {
    if (word.length === 1 && FUNCTION_SINGLES.has(word)) {
      if (current.length) chunks.push(current)
      current = []
    } else {
      current.push(word)
    }
  }
  if (current.length) chunks.push(current)
  return chunks
}

/**
 * 长块内的分组：多字词保持独立；连续单字按二元组单独成组；
 * 孤立的单字并入相邻词（优先并入前一个词，开头则并入后一个词）。
 */
const groupLongChunk = (input: string[]): string[] => {
  const words = [...input]
  const groups: string[] = []
  let index = 0

  while (index < words.length) {
    const word = words[index]
    if (word.length >= 2) {
      groups.push(word)
      index += 1
      continue
    }

    let end = index
    while (end < words.length && words[end].length === 1) end += 1
    const run = words.slice(index, end).join('')

    if (run.length >= 2) {
      groups.push(run)
      index = end
      continue
    }

    // run 只有一个单字
    if (groups.length > 0) {
      groups[groups.length - 1] += run
      index = end
      continue
    }
    if (end < words.length) {
      words[end] = run + words[end]
      index = end
      continue
    }
    groups.push(run)
    index = end
  }

  return groups
}

/**
 * 索引侧分词：Segmenter 词 + 连续中文段的全部二元组。
 *
 * 例如「可重复读」→ `可 / 重复 / 读 / 可重 / 重复 / 复读`；单字段
 * （`fieldName === 'id'`）不切。
 */
export function tokenizeSearchText(text: string, fieldName?: string): string[] {
  if (fieldName === 'id') return [text]

  const tokens: string[] = []
  walkSegments(
    text,
    'zh-CN',
    (segment) => tokens.push(segment),
    (run, words) => {
      tokens.push(...words)
      // 单字没有二元组可加；它已经作为 word 保留在 words 里。
      for (let i = 0; i + 1 < run.length; i += 1) tokens.push(run.slice(i, i + 2))
    },
  )
  return tokens
}

/**
 * 查询侧切词：按块产生二元组 / 词，并去掉功能单字噪声。
 *
 * 「可重复读」→ `可重 / 重复 / 复读`；
 * 「事务隔离级别」→ `事务 / 隔离 / 级别`；
 * 「锁的类型」→ `锁 / 类型`；
 * 「前缀和」→ `前缀 / 缀和`；
 * 「两阶段提交」→ `两阶 / 阶段 / 提交`；
 * 「布隆过滤器」→ `布隆 / 过滤 / 滤器`。
 */
export function splitSearchQuery(query: string, lang = 'zh-CN'): string[] {
  const tokens: string[] = []

  const pushChunk = (words: string[]): void => {
    if (!words.length) return
    const text = words.join('')

    if (words.length === 1 && words[0].length === 1) {
      tokens.push(words[0])
      return
    }

    const hasSingle = words.some((word) => word.length === 1)
    if (!hasSingle) {
      for (const word of words) tokens.push(...bigramsOf(word))
      return
    }

    if (text.length <= AMBIGUOUS_MAX) {
      tokens.push(...bigramsOf(text))
      return
    }

    for (const group of groupLongChunk(words)) {
      tokens.push(...bigramsOf(group))
    }
  }

  walkSegments(
    query,
    lang,
    (segment) => tokens.push(segment),
    (_run, words) => {
      for (const chunk of splitChunks(words)) pushChunk(chunk)
    },
  )

  // 去重保序：重复 token 不会带来额外命中，但会干扰 BM25 词频
  return [...new Set(tokens.filter((token) => token.trim()))]
}
