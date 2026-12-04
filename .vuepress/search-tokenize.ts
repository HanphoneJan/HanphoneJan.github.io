/**
 * 中文全文搜索的切词口径：**索引补二元组，查询按「短词二元组 / 长词按词」分流**。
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
 * 1. **索引**（`tokenizeSearchText`，构建期由 `theme.ts` 的
 *    `indexOptions.tokenize` 调用）：保留 Segmenter 的词，再给每段连续中文
 *    补上全部二元组。二元组不依赖 ICU 词典，所以「可重复读」有 `可重 /
 *    重复 / 复读`，「网页缓存」也有 `页缓 / 缓存`，查询总能按相邻两字找到它。
 * 2. **查询**（`splitSearchQuery`，浏览器里由 `client.ts` 的
 *    `querySplitter` 调用）：不超过 4 个字、且被 Segmenter 拆出单字的中文段，
 *    说明 ICU 很可能不认识这个词，发二元组；更长的查询仍按词发。这样
 *    「事务隔离级别」还是 `事务 / 隔离 / 级别`，不会因为正文写成「隔离级别」
 *    而漏掉整页。
 *
 * 为什么是 4 个字：中文术语/固定说法大多不超过四字，被拆成单字的也正是这一
 * 类；五字以上的查询通常是几个词组成的短语，回到词级匹配召回更稳。为什么
 * 单字里要排除「的 / 了 / 着」这些功能字：它们出现在查询里通常意味着这是
 * 一句话而不是一个词（「锁的类型」应该按 `锁 + 类型` 查），不该按二元组。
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

/** 超过这个长度的中文段不再按二元组查，回到词级匹配。 */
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

/**
 * 索引侧分词：Segmenter 词 + 连续中文段的全部二元组。
 *
 * 例如「可重复读」→ `可 / 重复 / 读 / 可重 / 重复 / 复读`；单字段
 * （`fieldName === 'id'`）不切，保持 slimsearch 的约定。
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
 * 查询侧切词：短且被拆成单字的中文段发二元组，其余按词。
 *
 * 「可重复读」→ `可重 / 重复 / 复读`（4 字，含单字 `可`/`读`）；
 * 「事务隔离级别」→ `事务 / 隔离 / 级别`（没有单字，按词）；
 * 「锁的类型」→ `锁 / 类型`（有功能字「的」，按词并丢掉「的」）；
 * 「前缀和」→ `前缀 / 缀和`（3 字，含单字「和」，但「和」不是功能字）。
 */
export function splitSearchQuery(query: string, lang = 'zh-CN'): string[] {
  const tokens: string[] = []

  walkSegments(
    query,
    lang,
    (segment) => tokens.push(segment),
    (run, words) => {
      if (run.length === 1) {
        tokens.push(run)
        return
      }

      const hasSingle = words.some((word) => word.length === 1)
      const hasFunctionSingle = words.some((word) => word.length === 1 && FUNCTION_SINGLES.has(word))

      if (run.length <= AMBIGUOUS_MAX && hasSingle && !hasFunctionSingle) {
        for (let i = 0; i + 1 < run.length; i += 1) tokens.push(run.slice(i, i + 2))
        return
      }

      tokens.push(...words.filter((word) => !(word.length === 1 && FUNCTION_SINGLES.has(word))))
    },
  )

  return tokens
}
