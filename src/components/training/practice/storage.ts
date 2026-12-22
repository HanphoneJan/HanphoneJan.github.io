/**
 * 练习草稿的 localStorage 键口径。
 *
 * 草稿按题目（`problemKey`）存：`hanphone:practice-draft:<problemKey>`。
 * PracticePanel 读写完整源码，首页「接着学」只需要知道有哪些草稿，
 * 所以前缀与安全遍历函数放在这里共用；首页不读草稿正文。
 */
export const PRACTICE_DRAFT_PREFIX = 'hanphone:practice-draft:'

export interface DraftKeyStorage {
  key?(index: number): string | null
  readonly length?: number
}

/** 列出 localStorage 里有草稿的 problemKey；存储不可用或异常时返回空数组。 */
export function listPracticeDraftKeys(
  storage: DraftKeyStorage | null | undefined,
): string[] {
  if (!storage) return []
  try {
    if (typeof storage.key !== 'function' || typeof storage.length !== 'number') {
      return []
    }
    const total = storage.length
    const keys: string[] = []
    for (let i = 0; i < total; i += 1) {
      const key = storage.key(i)
      if (!key || !key.startsWith(PRACTICE_DRAFT_PREFIX)) continue
      const problemKey = key.slice(PRACTICE_DRAFT_PREFIX.length)
      if (problemKey) keys.push(problemKey)
    }
    return keys
  } catch {
    // 隐私模式 / 配额或权限异常：按没有草稿处理
    return []
  }
}
