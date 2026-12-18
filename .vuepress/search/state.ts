import { ref } from 'vue'

/**
 * 站内搜索弹窗的开关状态（SearchBox ↔ SearchModal 共享）。
 *
 * 搜索已全部迁到站点自己的 MiniSearch 插件与弹窗组件，不再与第三方
 * search-helper 的 activeState 共享状态。
 */
export const searchOpen = ref(false)

export const openSearch = (): void => {
  searchOpen.value = true
}

export const closeSearch = (): void => {
  searchOpen.value = false
}
