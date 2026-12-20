<template>
  <div class="vp-search-modal-wrapper" role="dialog" aria-modal="true" aria-labelledby="vp-search-label">
    <div class="vp-search-mask" @click="closeSearch" />
    <div class="vp-search-modal">
      <div class="vp-search-box">
        <form @submit.prevent>
          <label id="vp-search-label" for="vp-search-input" :aria-label="locale.search">
            <svg
              class="search-icon"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 1024 1024"
              fill="currentColor"
              aria-hidden="true"
            >
              <path :d="SEARCH_ICON_PATH" />
            </svg>
          </label>
          <input
            ref="inputEl"
            id="vp-search-input"
            v-model="rawInput"
            type="search"
            class="vp-search-input"
            :placeholder="locale.placeholder"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            :name="`${siteLocale.title}-search`"
            aria-controls="vp-search-results"
            :aria-busy="isLoading"
            @compositionstart="onCompositionStart"
            @compositionend="onCompositionEnd"
            @input="onInput"
          />
          <button
            v-if="rawInput"
            type="button"
            class="vp-search-clear-button"
            :title="locale.clear"
            :aria-label="locale.clear"
            v-html="CLOSE_ICON"
            @click="clearInput"
          />
        </form>
        <button type="button" class="vp-search-close-button" @click="closeSearch">
          {{ locale.cancel }}
        </button>
      </div>

      <div
        id="vp-search-results"
        ref="resultsEl"
        class="vp-search-result-wrapper"
        :class="{ empty: isEmptyView }"
      >
        <!-- 输入为空：搜索历史 -->
        <template v-if="!hasInput">
          <template v-if="enableHistory">
            <template v-if="hasHistory">
              <div v-if="queryHistoryEnabled" class="vp-search-records">
                <div class="vp-search-record">
                  <div class="vp-search-record-title">
                    <span>{{ locale.queryHistory }}</span>
                    <button
                      type="button"
                      class="site-search-clear-history"
                      :title="locale.clearHistory"
                      :aria-label="locale.clearHistory"
                      v-html="TRASH_ICON"
                      @click.stop="clearHistory"
                    />
                  </div>
                  <ul class="vp-search-record-contents" role="listbox">
                    <li
                      v-for="(item, historyIndex) in queryHistories"
                      :key="item"
                      class="vp-search-record-matches"
                      :class="{ active: activeHistoryIsQuery && activeHistoryIndex === historyIndex }"
                      role="option"
                      :aria-selected="activeHistoryIsQuery && activeHistoryIndex === historyIndex"
                      @click="chooseHistoryQuery(item)"
                    >
                      <div>
                        <svg
                          class="vp-search-record-type"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 1024 1024"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path :d="HISTORY_ICON_PATH" />
                        </svg>
                        <div class="vp-search-record-content">{{ item }}</div>
                        <button
                          type="button"
                          class="vp-search-remove-icon"
                          :title="locale.remove"
                          :aria-label="locale.remove"
                          v-html="CLOSE_ICON"
                          @click.stop="removeQueryHistory(historyIndex)"
                        />
                      </div>
                    </li>
                  </ul>
                </div>
              </div>

              <ul v-if="resultHistoryEnabled" class="vp-search-records">
                <li class="vp-search-record">
                  <div class="vp-search-record-title">{{ locale.resultHistory }}</div>
                  <ul class="vp-search-record-contents" role="listbox">
                    <li
                      v-for="(item, historyIndex) in resultHistories"
                      :key="`${item.link}-${historyIndex}`"
                      class="vp-search-record-matches"
                      :class="{ active: !activeHistoryIsQuery && activeHistoryIndex === historyIndex }"
                      role="option"
                      :aria-selected="!activeHistoryIsQuery && activeHistoryIndex === historyIndex"
                    >
                      <RouteLink :to="item.link" @click="closeSearch">
                        <svg
                          class="vp-search-record-type"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 1024 1024"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path :d="HISTORY_ICON_PATH" />
                        </svg>
                        <div class="vp-search-record-content">
                          <div
                            v-if="item.header"
                            class="vp-search-record-content-header"
                          >
                            {{ item.header }}
                          </div>
                          <div>
                            <template
                              v-for="(content, contentIndex) in item.display"
                              :key="contentIndex"
                            >
                              <template
                                v-for="(part, partIndex) in highlightParts(content)"
                                :key="partIndex"
                              >
                                <mark v-if="part.mark">{{ part.text }}</mark>
                                <template v-else>{{ part.text }}</template>
                              </template>
                            </template>
                          </div>
                        </div>
                        <button
                          type="button"
                          class="vp-search-remove-icon"
                          :title="locale.remove"
                          :aria-label="locale.remove"
                          v-html="CLOSE_ICON"
                          @click.stop.prevent="removeResultHistory(historyIndex)"
                        />
                      </RouteLink>
                    </li>
                  </ul>
                </li>
              </ul>
            </template>
            <div v-else class="site-search-status">{{ locale.emptyHistory }}</div>
          </template>
          <div v-else class="site-search-status">{{ locale.emptyResult }}</div>
        </template>

        <!-- 正在输入法组词 / 等待防抖 / worker 返回中 -->
        <div v-else-if="isLoading" class="site-search-status">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="32"
            height="32"
            preserveAspectRatio="xMidYMid"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            <circle cx="28" cy="75" r="11" fill="currentColor">
              <animate attributeName="fill-opacity" begin="0s" dur="1s" keyTimes="0;0.2;1" repeatCount="indefinite" values="0;1;1" />
            </circle>
            <path fill="none" stroke="#88baf0" stroke-width="10" d="M28 47a28 28 0 0 1 28 28">
              <animate attributeName="stroke-opacity" begin="0.1s" dur="1s" keyTimes="0;0.2;1" repeatCount="indefinite" values="0;1;1" />
            </path>
            <path fill="none" stroke="#88baf0" stroke-width="10" d="M28 25a50 50 0 0 1 50 50">
              <animate attributeName="stroke-opacity" begin="0.2s" dur="1s" keyTimes="0;0.2;1" repeatCount="indefinite" values="0;1;1" />
            </path>
          </svg>
          {{ locale.searching }}
        </div>

        <!-- Worker 加载/运行失败 -->
        <div v-else-if="searchError" class="site-search-status site-search-error">
          <p>搜索服务加载失败，请检查网络后重试。</p>
          <button type="button" class="site-search-retry" @click="retrySearch">重试</button>
        </div>

        <!-- 搜索结果 -->
        <div
          v-else-if="results.length"
          class="vp-search-records"
          role="listbox"
          aria-labelledby="vp-search-label"
        >
          <div
            v-for="(result, resultIndex) in results"
            :key="`${result.title}-${resultIndex}`"
            class="vp-search-record"
            :class="{ active: activeResultIndex === resultIndex }"
            role="group"
            :aria-selected="activeResultIndex === resultIndex"
          >
            <div class="vp-search-record-title">
              {{ result.title || locale.defaultTitle }}
            </div>
            <ul class="vp-search-record-contents">
              <li
                v-for="(item, contentIndex) in result.contents"
                :key="contentIndex"
                class="vp-search-record-matches"
                :class="{
                  active:
                    activeResultIndex === resultIndex &&
                    activeContentIndex === contentIndex,
                }"
                role="option"
                :aria-selected="
                  activeResultIndex === resultIndex &&
                  activeContentIndex === contentIndex
                "
              >
                <RouteLink :to="getResultPath(item)" @click="onResultClick(item)">
                  <svg
                    v-if="item.type !== 'text'"
                    class="vp-search-record-type"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 1024 1024"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path :d="resultTypeIconPath(item.type)" />
                  </svg>
                  <div class="vp-search-record-content">
                    <div
                      v-if="item.type === 'text' && item.header"
                      class="vp-search-record-content-header"
                    >
                      {{ item.header }}
                    </div>
                    <div>
                      <div
                        v-for="(content, displayIndex) in item.display"
                        :key="displayIndex"
                      >
                        <template
                          v-for="(part, partIndex) in highlightParts(content)"
                          :key="partIndex"
                        >
                          <mark v-if="part.mark">{{ part.text }}</mark>
                          <template v-else>{{ part.text }}</template>
                        </template>
                      </div>
                    </div>
                  </div>
                </RouteLink>
              </li>
            </ul>
          </div>
        </div>

        <div v-else class="site-search-status">{{ locale.emptyResult }}</div>
      </div>

      <div class="vp-search-hints">
        <span class="vp-search-hint">
          <kbd v-html="ENTER_KEY_ICON" />
          {{ locale.select }}
        </span>
        <span class="vp-search-hint">
          <kbd v-html="UP_KEY_ICON" />
          <kbd v-html="DOWN_KEY_ICON" />
          {{ locale.navigate }}
        </span>
        <span class="vp-search-hint">
          <kbd v-html="ESC_KEY_ICON" />
          {{ locale.exit }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 搜索弹窗（站点自管，原文子串 worker 的结果展示）。替换第三方
 * search-helper 的 SearchModal + SearchResult。
 *
 * 为什么不直接用 helper 的组件：
 * 1. 中文输入法：helper 在 composition 期间照样 onInput 发搜索、全局 keydown
 *    不判断 isComposing —— 回车确认候选词会跳结果/把输入框替换成历史记录，
 *    Esc 取消候选也会直接把弹窗关掉。这里所有键盘处理都先挡掉 composition。
 * 2. 状态：查询一变就先清掉旧结果并进入 loading，键盘不会操作过期结果；每个
 *    请求带序号，乱序/被取消的响应不落地；worker 失败显示错误与重试，不会
 *    永远停在「搜索中」。
 * 3. 历史：保存用户原始输入（rawInput），不再存切词后的 `queries.join(' ')`。
 * 4. 显示：沿用 .vp-search-* 类名与 styles/search.scss，观感和原弹窗一致。
 *
 * 查询直接交给站点自己的搜索 worker（原文子串匹配，不做中文分词）；
 * `worker-client.ts` 管理共享 worker 的创建、空闲销毁与失败重建。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouteLink, useData, useRouter, useSiteLocale } from 'vuepress/client'
import {
  CLOSE_ICON,
  DOWN_KEY_ICON,
  ENTER_KEY_ICON,
  ESC_KEY_ICON,
  TRASH_ICON,
  UP_KEY_ICON,
} from '../search/icons'
import { SEARCH_OPTIONS, getSearchLocale } from '../search/config'
import {
  clearAllSearchHistory,
  useQueryHistory,
  useResultHistory,
} from '../search/history'
import { getResultPath } from '../search/types'
import type { MatchedContent, MatchedItem, SearchResult } from '../search/types'
import {
  cancelWorkerIdleTermination,
  getSearchWorker,
  isWorkerTerminatedError,
  scheduleWorkerIdleTermination,
} from '../search/worker-client'

import { closeSearch } from '../search/state'

const { routeLocale } = useData()
const router = useRouter()
const siteLocale = useSiteLocale()

const locale = computed(() => getSearchLocale(routeLocale.value))

const {
  enabled: queryHistoryEnabled,
  queryHistories,
  addQueryHistory,
  removeQueryHistory,
} = useQueryHistory()
const {
  enabled: resultHistoryEnabled,
  resultHistories,
  addResultHistory,
  removeResultHistory,
} = useResultHistory()
const enableHistory = queryHistoryEnabled || resultHistoryEnabled

const SEARCH_ICON_PATH =
  'M192 480a256 256 0 1 1 512 0 256 256 0 0 1-512 0m631.776 362.496-143.2-143.168A318.464 318.464 0 0 0 768 480c0-176.736-143.264-320-320-320S128 303.264 128 480s143.264 320 320 320a318.016 318.016 0 0 0 184.16-58.592l146.336 146.368c12.512 12.48 32.768 12.48 45.28 0 12.48-12.512 12.48-32.768 0-45.28'
const HISTORY_ICON_PATH =
  'M512 1024a512 512 0 1 1 512-512 512 512 0 0 1-512 512zm0-896a384 384 0 1 0 384 384 384 384 0 0 0-384-384zm192 448H512a64 64 0 0 1-64-64V320a64 64 0 1 1 128 0v128h128a64 64 0 0 1 0 128z'
const TYPE_ICON_PATHS: Record<string, string> = {
  title:
    'M512 256c70.656 0 134.656 28.672 180.992 75.008A254.933 254.933 0 0 1 768 512c0 83.968-41.024 157.888-103.488 204.48C688.96 748.736 704 788.48 704 832c0 105.984-86.016 192-192 192-105.984 0-192-86.016-192-192h128a64 64 0 1 0 128 0 64 64 0 0 0-64-64 255.19 255.19 0 0 1-181.056-75.008A255.403 255.403 0 0 1 256 512c0-83.968 41.024-157.824 103.488-204.544C335.04 275.264 320 235.584 320 192A192 192 0 0 1 512 0c105.984 0 192 85.952 192 192H576a64.021 64.021 0 0 0-128 0c0 35.328 28.672 64 64 64zM384 512c0 70.656 57.344 128 128 128s128-57.344 128-128-57.344-128-128-128-128 57.344-128 128z',
  heading:
    'M250.4 704.6H64V595.4h202.4l26.2-166.6H94V319.6h214.4L352 64h127.8l-43.6 255.4h211.2L691 64h126.2l-43.6 255.4H960v109.2H756.2l-24.6 166.6H930v109.2H717L672 960H545.8l43.6-255.4H376.6L333 960H206.8l43.6-255.4zm168.4-276L394 595.4h211.2l24.6-166.6h-211z',
  customField:
    'M1024 358.156C1024 195.698 892.3 64 729.844 64c-86.362 0-164.03 37.218-217.844 96.49C458.186 101.218 380.518 64 294.156 64 131.698 64 0 195.698 0 358.156c0 444.518 37.218 522.186 96.49 576H96l320 320c32 32 64 64 96 64s64-32 96-64l320-320h-.49c59.272-53.814 96.49-131.482 96.49-217.844zM841.468 481.232 517.49 805.49a2981.962 2981.962 0 0 1-5.49 5.48c-1.96-1.95-3.814-3.802-5.49-5.48L182.532 481.234C147.366 449.306 128 405.596 128 358.156 128 266.538 202.538 192 294.156 192c47.44 0 91.15 19.366 123.076 54.532L512 350.912l94.768-104.378C638.696 211.366 682.404 192 729.844 192 821.462 192 896 266.538 896 358.156c0 47.44-19.368 91.15-54.532 123.076z',
}

const rawInput = ref('')
const composing = ref(false)
const searching = ref(false)
const searchError = ref(false)
const results = shallowRef<SearchResult[]>([])

const inputEl = ref<HTMLInputElement | null>(null)
const resultsEl = ref<HTMLElement | null>(null)

const hasInput = computed(() => rawInput.value.trim().length > 0)
const isLoading = computed(
  () => searching.value || (composing.value && hasInput.value),
)

const queryHistoryCount = computed(() =>
  queryHistoryEnabled ? queryHistories.value.length : 0,
)
const resultHistoryCount = computed(() =>
  resultHistoryEnabled ? resultHistories.value.length : 0,
)
const hasHistory = computed(
  () => queryHistoryCount.value > 0 || resultHistoryCount.value > 0,
)
const isEmptyView = computed(
  () =>
    !hasInput.value &&
    (!enableHistory || !hasHistory.value),
)

const activeResultIndex = ref(0)
const activeContentIndex = ref(0)
const activeResult = computed(
  () => results.value[activeResultIndex.value] ?? null,
)
const activeItem = computed(
  () => activeResult.value?.contents[activeContentIndex.value] ?? null,
)

const activeHistoryIsQuery = ref(true)
const activeHistoryIndex = ref(0)

const clamp = (value: number, max: number): number =>
  Math.min(Math.max(value, 0), max)

const clampNavigation = (): void => {
  if (!results.value.length) {
    activeResultIndex.value = 0
    activeContentIndex.value = 0
    return
  }
  activeResultIndex.value = clamp(
    activeResultIndex.value,
    results.value.length - 1,
  )
  const contentsLength =
    results.value[activeResultIndex.value].contents.length
  activeContentIndex.value = contentsLength
    ? clamp(activeContentIndex.value, contentsLength - 1)
    : 0
}

const scrollActiveIntoView = (): void => {
  resultsEl.value
    ?.querySelector('.vp-search-record.active .vp-search-record-matches.active')
    ?.scrollIntoView(false)
}

watch(results, () => {
  clampNavigation()
  void nextTick(scrollActiveIntoView)
})

watch(
  [activeResultIndex, activeContentIndex],
  () => {
    void nextTick(scrollActiveIntoView)
  },
  { flush: 'post' },
)

const nextResult = (): void => {
  clampNavigation()
  if (!results.value.length) return
  const contentsLength =
    results.value[activeResultIndex.value]?.contents.length ?? 0
  if (contentsLength && activeContentIndex.value < contentsLength - 1) {
    activeContentIndex.value += 1
  } else {
    activeResultIndex.value =
      (activeResultIndex.value + 1) % results.value.length
    activeContentIndex.value = 0
  }
}

const prevResult = (): void => {
  clampNavigation()
  if (!results.value.length) return
  if (activeContentIndex.value > 0) {
    activeContentIndex.value -= 1
  } else {
    activeResultIndex.value =
      (activeResultIndex.value - 1 + results.value.length) %
      results.value.length
    activeContentIndex.value = Math.max(
      (results.value[activeResultIndex.value]?.contents.length ?? 0) - 1,
      0,
    )
  }
}

const getHistoryCount = (isQuery: boolean): number =>
  isQuery ? queryHistoryCount.value : resultHistoryCount.value

const syncHistory = (): void => {
  if (!hasHistory.value) {
    activeHistoryIsQuery.value = true
    activeHistoryIndex.value = 0
    return
  }
  if (!getHistoryCount(activeHistoryIsQuery.value)) {
    activeHistoryIsQuery.value = !activeHistoryIsQuery.value
  }
  activeHistoryIndex.value = clamp(
    activeHistoryIndex.value,
    getHistoryCount(activeHistoryIsQuery.value) - 1,
  )
}

watch([queryHistoryCount, resultHistoryCount], syncHistory, { immediate: true })

const prevHistory = (): void => {
  syncHistory()
  if (!hasHistory.value) return
  if (activeHistoryIndex.value > 0) {
    activeHistoryIndex.value -= 1
    return
  }
  const previousIsQuery = !activeHistoryIsQuery.value
  const previousCount = getHistoryCount(previousIsQuery)
  if (previousCount > 0) {
    activeHistoryIsQuery.value = previousIsQuery
    activeHistoryIndex.value = previousCount - 1
  } else {
    activeHistoryIndex.value =
      getHistoryCount(activeHistoryIsQuery.value) - 1
  }
}

const nextHistory = (): void => {
  syncHistory()
  if (!hasHistory.value) return
  const currentCount = getHistoryCount(activeHistoryIsQuery.value)
  if (activeHistoryIndex.value < currentCount - 1) {
    activeHistoryIndex.value += 1
    return
  }
  const nextIsQuery = !activeHistoryIsQuery.value
  if (getHistoryCount(nextIsQuery) > 0) {
    activeHistoryIsQuery.value = nextIsQuery
  }
  activeHistoryIndex.value = 0
}

let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0

const cancelTimer = (): void => {
  if (timer !== undefined) {
    clearTimeout(timer)
    timer = undefined
  }
}

const titleRank = (title: string, query: string): number => {
  const normalizedTitle = title.trim().toLowerCase()
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) return 0
  if (normalizedTitle === normalizedQuery) return 3
  if (normalizedTitle.startsWith(normalizedQuery)) return 2
  if (normalizedTitle.includes(normalizedQuery)) return 1
  return 0
}

const rerankAndTrim = (
  items: SearchResult[],
  rawQuery: string,
): SearchResult[] =>
  items
    .map((item, index) => ({item, index}))
    .sort(
      (a, b) =>
        titleRank(b.item.title, rawQuery) - titleRank(a.item.title, rawQuery) ||
        a.index - b.index,
    )
    .slice(0, 20)
    .map(({item}) => ({
      ...item,
      contents: item.contents.slice(0, 5),
    }))

const executeSearch = async (
  rawQuery: string,
  mySequence: number,
): Promise<void> => {
  try {
    const items = await getSearchWorker().search(rawQuery)
    if (mySequence !== sequence) return
    results.value = rerankAndTrim(items, rawQuery)
    searching.value = false
  } catch (error) {
    if (mySequence !== sequence) return
    searching.value = false
    if (isWorkerTerminatedError(error)) {
      results.value = []
      return
    }
    console.warn(error)
    searchError.value = true
    results.value = []
  }
}

const startSearch = (immediate = false): void => {
  cancelTimer()
  sequence += 1
  const mySequence = sequence
  searchError.value = false
  activeResultIndex.value = 0
  activeContentIndex.value = 0

  const rawQuery = rawInput.value
  const text = rawQuery.trim()
  if (!text) {
    results.value = []
    searching.value = false
    return
  }

  searching.value = true
  results.value = []

  const run = (): void => {
    if (mySequence !== sequence || composing.value) return
    void executeSearch(rawQuery, mySequence)
  }

  if (immediate) {
    run()
    return
  }

  timer = setTimeout(() => {
    timer = undefined
    run()
  }, Math.max(0, SEARCH_OPTIONS.searchDelay))
}

const retrySearch = (): void => {
  startSearch(true)
}

const onCompositionStart = (): void => {
  composing.value = true
  cancelTimer()
  sequence += 1
  searching.value = false
}

const onCompositionEnd = (event: CompositionEvent): void => {
  composing.value = false
  rawInput.value = (event.target as HTMLInputElement).value
  startSearch()
}

const onInput = (event: Event): void => {
  rawInput.value = (event.target as HTMLInputElement).value
  // IME 组词期间的 input 事件不触发搜索；等 compositionend 再统一搜一次。
  if (composing.value || (event as InputEvent).isComposing) return
  startSearch()
}

const clearInput = (): void => {
  rawInput.value = ''
  composing.value = false
  startSearch()
  void nextTick(() => inputEl.value?.focus())
}

const clearHistory = (): void => {
  clearAllSearchHistory()
  activeHistoryIsQuery.value = true
  activeHistoryIndex.value = 0
  void nextTick(() => inputEl.value?.focus())
}

const chooseHistoryQuery = (item: string): void => {
  rawInput.value = item
  startSearch(true)
  void nextTick(() => inputEl.value?.focus())
}

const chooseHistoryResult = (item: {link: string}): void => {
  closeSearch()
  void router.push(item.link).catch(() => {})
}

const recordSelection = (item: MatchedItem): void => {
  const raw = rawInput.value.trim()
  if (raw) addQueryHistory(raw)
  addResultHistory(item)
}

const onResultClick = (item: MatchedItem): void => {
  recordSelection(item)
  closeSearch()
}

const selectActiveResult = (): void => {
  const item = activeItem.value
  if (!item) return
  recordSelection(item)
  closeSearch()
  void router.push(getResultPath(item)).catch(() => {})
}

const onWindowKeydown = (event: KeyboardEvent): void => {
  // 输入法组词期间的按键全部交给输入法：回车确认候选、Esc 取消候选都不能
  // 被弹窗截走。keyCode 229 是 Safari/Chrome 在 IME 组合时的兼容信号。
  if (event.isComposing || event.keyCode === 229 || composing.value) return

  // 焦点在弹窗内的链接/按钮上时，回车和方向键交给原生交互，避免和
  // RouterLink / 删除按钮的默认行为叠加。
  const target = event.target
  if (
    target instanceof HTMLElement &&
    target !== inputEl.value &&
    target.closest('a, button, [role="option"]') &&
    ['Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)
  ) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    closeSearch()
    return
  }

  if (!hasInput.value) {
    if (!hasHistory.value) return
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      prevHistory()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      nextHistory()
    } else if (event.key === 'Enter') {
      syncHistory()
      if (activeHistoryIsQuery.value) {
        const item = queryHistories.value[activeHistoryIndex.value]
        if (item !== undefined) {
          event.preventDefault()
          chooseHistoryQuery(item)
        }
      } else {
        const item = resultHistories.value[activeHistoryIndex.value]
        if (item) {
          event.preventDefault()
          chooseHistoryResult(item)
        }
      }
    }
    return
  }

  // 正在搜索时旧结果已经清空、也没有可导航的目标
  if (isLoading.value || searchError.value || !results.value.length) return

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    prevResult()
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    nextResult()
  } else if (event.key === 'Enter' && activeItem.value) {
    event.preventDefault()
    selectActiveResult()
  }
}

const highlightParts = (
  content: MatchedContent,
): Array<{text: string; mark: boolean}> => {
  const parts: Array<{text: string; mark: boolean}> = []
  let cursor = 0
  for (let i = 0; i < content.highlights.length; i += 2) {
    const start = content.highlights[i]
    const end = content.highlights[i + 1]
    if (start > cursor) {
      parts.push({text: content.text.slice(cursor, start), mark: false})
    }
    parts.push({text: content.text.slice(start, end), mark: true})
    cursor = end
  }
  if (cursor < content.text.length) {
    parts.push({text: content.text.slice(cursor), mark: false})
  }
  return parts
}

const resultTypeIconPath = (type: MatchedItem['type']): string =>
  TYPE_ICON_PATHS[type] ?? TYPE_ICON_PATHS.title

let previousOverflow: string | null = null

const lockScroll = (): void => {
  if (typeof document === 'undefined' || previousOverflow !== null) return
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
}

const unlockScroll = (): void => {
  if (typeof document === 'undefined' || previousOverflow === null) return
  document.body.style.overflow = previousOverflow
  previousOverflow = null
}

onMounted(() => {
  lockScroll()
  cancelWorkerIdleTermination()
  try {
    // 打开弹窗就创建/预热共享 worker，第一次查询不用等索引下载
    getSearchWorker()
  } catch {
    /* 创建失败由第一次 search 的 catch 显示错误态 */
  }
  window.addEventListener('keydown', onWindowKeydown)
  void nextTick(() => inputEl.value?.focus())
})

onBeforeUnmount(() => {
  cancelTimer()
  sequence += 1
  unlockScroll()
  window.removeEventListener('keydown', onWindowKeydown)
  scheduleWorkerIdleTermination(SEARCH_OPTIONS.workerIdleTimeout)
})
</script>
