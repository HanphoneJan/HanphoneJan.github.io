<template>
  <button
    type="button"
    class="vp-search-button"
    :aria-label="locale.search"
    @click="openSearch"
  >
    <svg
      class="search-icon"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M192 480a256 256 0 1 1 512 0 256 256 0 0 1-512 0m631.776 362.496-143.2-143.168A318.464 318.464 0 0 0 768 480c0-176.736-143.264-320-320-320S128 303.264 128 480s143.264 320 320 320a318.016 318.016 0 0 0 184.16-58.592l146.336 146.368c12.512 12.48 32.768 12.48 45.28 0 12.48-12.512 12.48-32.768 0-45.28"
      />
    </svg>
    <div class="vp-search-placeholder">{{ locale.search }}</div>
    <div v-if="controlKeys" class="vp-search-key-hints">
      <kbd v-for="(key, index) in controlKeys" :key="index" class="vp-search-key">{{ key }}</kbd>
    </div>
  </button>
</template>

<script setup lang="ts">
/**
 * 导航栏搜索触发器。
 *
 * 在 client.ts 的 enhance 里注册为全局组件（希望主题 Navbar 通过
 * `resolveComponent('SearchBox')` 使用）。按钮样式、类名与快捷键提示沿用
 * `.vp-search-button` / `.vp-search-key-hints`，这样 `styles/index.scss` 里对
 * 导航栏搜索框的桌面端样式继续生效。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouteLocale } from 'vuepress/client'

import { SEARCH_OPTIONS, getSearchLocale } from '../search/config'
import type { SearchHotKey } from '../search/config'
import { openSearch, searchOpen } from '../search/state'

type HotKey = SearchHotKey

const routeLocale = useRouteLocale()

const locale = computed(() => getSearchLocale(routeLocale.value))

const normalizeHotKey = (hotKey: string | HotKey | undefined): HotKey | null => {
  if (!hotKey) return null
  return typeof hotKey === 'string' ? {key: hotKey} : hotKey
}

// SSR 与首次 hydration 必须先渲染同一份内容，Mac 上的符号键在 onMounted
// 之后再替换，避免服务端（无 navigator）与客户端首帧不一致。
const isAppleDevice = ref(false)

const controlKeys = computed(() => {
  const primary = normalizeHotKey(SEARCH_OPTIONS.hotKeys[0])
  if (!primary) return null
  const modifiers = ['ctrl', 'shift', 'alt', 'meta'] as const
  const labels = isAppleDevice.value
    ? ['⌃', '⇧', '⌥', '⌘']
    : ['Ctrl', 'Shift', 'Alt', 'Win']
  return [
    ...labels.filter((_, index) => Boolean(primary[modifiers[index]])),
    primary.key.toUpperCase(),
  ]
})

const onWindowKeydown = (event: KeyboardEvent): void => {
  if (searchOpen.value) return
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return
  const target = event.target as HTMLElement | null
  if (
    target &&
    (target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT')
  ) {
    return
  }
  const hotKeys = SEARCH_OPTIONS.hotKeys
  const matched = hotKeys.some((raw) => {
    const hotKey = normalizeHotKey(raw)
    if (!hotKey) return false
    return (
      event.key.toLowerCase() === hotKey.key.toLowerCase() &&
      event.ctrlKey === Boolean(hotKey.ctrl) &&
      event.shiftKey === Boolean(hotKey.shift) &&
      event.altKey === Boolean(hotKey.alt) &&
      event.metaKey === Boolean(hotKey.meta)
    )
  })
  if (!matched) return
  event.preventDefault()
  openSearch()
}

onMounted(() => {
  isAppleDevice.value =
    /Mac|iPhone|iPad|iPod/i.test(
      `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`,
    )
  window.addEventListener('keydown', onWindowKeydown)
})
onUnmounted(() => window.removeEventListener('keydown', onWindowKeydown))
</script>
