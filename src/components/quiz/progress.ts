/**
 * 自测题的稳定 ID 与本地进度存储。
 *
 * 题目本身写在文档里的 `::: quiz 题面` 容器中，组件和构建期脚本共用这里的
 * 规则：ID 只依赖「页面相对路径 + 归一化后的题面」，不含题号/序号。
 * 所以在文档里插入或删除别的题，不会让已有题目的进度串位。
 *
 * 进度只存在浏览器 localStorage，没有后端。键带版本前缀：将来改了存储
 * 结构时换 v2，旧数据自然失效，不需要写迁移。
 */

export type QuizStatus = 'known' | 'unknown'

export interface QuizStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  key?(index: number): string | null
  readonly length?: number
}

/** localStorage 键前缀。首页「接着学」汇总和组件读写共用这一个值。 */
export const QUIZ_STORAGE_PREFIX = 'hanphone:quiz:v1:'

export interface QuizSummary {
  known: number
  unknown: number
  /** 页面相对路径（如 docs/xxx.md）-> 该页标记为「还不会」的题数 */
  unknownByPage: Record<string, number>
}

/** 合并连续空白并去掉首尾空白，避免只是多打了一个空格就换一道题。 */
export function normalizeQuizQuestion(question: string): string {
  return question.replace(/\s+/g, ' ').trim()
}

/**
 * cyrb53：53 位非加密哈希，返回 base36 字符串。
 * 不用 `node:crypto`，因为这段代码也会在浏览器里执行。
 */
function hashText(text: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

export function makeQuizId(pagePath: string, question: string): string {
  const page = pagePath.replace(/\\/g, '/').trim()
  const normalized = normalizeQuizQuestion(question)
  return `${page}#${hashText(`${page}\n${normalized}`)}`
}

export function quizStorageKey(quizId: string): string {
  return `${QUIZ_STORAGE_PREFIX}${quizId}`
}

/**
 * 汇总 localStorage 里的自测进度（首页「接着学」用）。
 *
 * 只读不写、不依赖具体页面的标题表：键拆成「页面#题哈希」后按页面计数。
 * 任何存储异常（隐私模式禁用 storage、无遍历能力）都退化成空进度，不能
 * 让首页报错；传入 null 时也不抛（SSR 或 `window.localStorage` 访问失败）。
 */
export function summarizeQuizProgress(
  storage: QuizStorage | null | undefined,
): QuizSummary {
  const summary: QuizSummary = { known: 0, unknown: 0, unknownByPage: {} }
  if (!storage) return summary
  try {
    if (typeof storage.key !== 'function' || typeof storage.length !== 'number') {
      return summary
    }
    const keys: string[] = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && key.startsWith(QUIZ_STORAGE_PREFIX)) keys.push(key)
    }
    for (const key of keys) {
      const quizId = key.slice(QUIZ_STORAGE_PREFIX.length)
      const separator = quizId.lastIndexOf('#')
      if (separator <= 0) continue
      const page = quizId.slice(0, separator)
      const status = readQuizStatus(storage, quizId)
      if (status === 'known') {
        summary.known += 1
      } else if (status === 'unknown') {
        summary.unknown += 1
        summary.unknownByPage[page] = (summary.unknownByPage[page] ?? 0) + 1
      }
    }
  } catch {
    // 遍历/读取过程中 storage 抛异常时，当作没有任何进度
  }
  return summary
}

function isQuizStatus(value: unknown): value is QuizStatus {
  return value === 'known' || value === 'unknown'
}

export function readQuizStatus(
  storage: QuizStorage | null | undefined,
  quizId: string,
): QuizStatus | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(quizStorageKey(quizId))
    return isQuizStatus(raw) ? raw : null
  } catch {
    return null
  }
}

export function writeQuizStatus(
  storage: QuizStorage | null | undefined,
  quizId: string,
  status: QuizStatus | null,
): void {
  if (!storage) return
  try {
    const key = quizStorageKey(quizId)
    if (status === null) storage.removeItem(key)
    else storage.setItem(key, status)
  } catch {
    // 隐私模式或配额满时 localStorage 会抛异常，自测功能不该让页面报错
  }
}
