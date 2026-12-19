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
}

const STORAGE_PREFIX = 'hanphone:quiz:v1:'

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
  return `${STORAGE_PREFIX}${quizId}`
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
