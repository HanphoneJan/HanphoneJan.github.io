<template>
  <div class="home-mount">
    <main :class="$style.page">
      <header :class="$style.hero">
        <h1 :class="$style.title">{{ title }}</h1>
        <p :class="$style.subtitle">{{ tagline }}</p>
        <button
          type="button"
          :class="$style.search"
          aria-label="打开站内搜索"
          @click="openSearch"
        >
          <svg
            :class="$style.searchIcon"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 1024 1024"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M192 480a256 256 0 1 1 512 0 256 256 0 0 1-512 0m631.776 362.496-143.2-143.168A318.464 318.464 0 0 0 768 480c0-176.736-143.264-320-320-320S128 303.264 128 480s143.264 320 320 320a318.016 318.016 0 0 0 184.16-58.592l146.336 146.368c12.512 12.48 32.768 12.48 45.28 0 12.48-12.512 12.48-32.768 0-45.28"
            />
          </svg>
          <span :class="$style.searchText">搜索文档、题解、算法模式…</span>
          <span :class="$style.searchKeys" aria-hidden="true">
            <kbd :class="$style.kbd">Ctrl</kbd>
            <kbd :class="$style.kbd">K</kbd>
          </span>
        </button>
      </header>

      <section
        v-if="recent.length > 0"
        :class="$style.section"
        aria-labelledby="home-recent-title"
      >
        <h2 id="home-recent-title" :class="$style.sectionTitle">最近更新</h2>
        <ul :class="$style.recentList">
          <li v-for="item in recent" :key="item.path" :class="$style.recentItem">
            <a :href="item.path" :class="$style.recentLink">
              <span :class="$style.recentTitle">{{ item.title }}</span>
              <span :class="$style.recentMeta">
                <span v-if="item.category" :class="$style.recentCategory">
                  {{ item.category }}
                </span>
                <time :class="$style.recentDate">{{ item.date }}</time>
              </span>
            </a>
          </li>
        </ul>
      </section>

      <section
        v-if="continueReady"
        :class="$style.section"
        aria-labelledby="home-continue-title"
      >
        <h2 id="home-continue-title" :class="$style.sectionTitle">接着学</h2>
        <div v-if="hasQuiz || hasPractice" :class="$style.continueGrid">
          <div v-if="hasQuiz" :class="$style.continueCard">
            <div :class="$style.continueHead">
              <h3 :class="$style.continueTitle">自测</h3>
              <span :class="$style.continueStat">
                已掌握 {{ quizSummary.known }} · 还不会 {{ quizSummary.unknown }}
              </span>
            </div>
            <ul v-if="quizUnknownPages.length > 0" :class="$style.learnList">
              <li
                v-for="page in quizUnknownPages.slice(0, 5)"
                :key="page.path"
              >
                <a :href="page.path" :class="$style.learnLink">
                  <span :class="$style.learnTitle">{{ page.title }}</span>
                  <span :class="$style.learnMeta">
                    {{ page.count }} 题 · 回看 →
                  </span>
                </a>
              </li>
            </ul>
            <p v-else-if="quizSummary.unknown === 0" :class="$style.continueNote">
              没有待复习的题。
            </p>
            <p v-else :class="$style.continueNote">
              待复习的自测页已不在站内。
            </p>
          </div>

          <div v-if="hasPractice" :class="$style.continueCard">
            <div :class="$style.continueHead">
              <h3 :class="$style.continueTitle">练习草稿</h3>
              <span :class="$style.continueStat">{{ draftCount }} 份</span>
            </div>
            <ul v-if="practiceDrafts.length > 0" :class="$style.learnList">
              <li
                v-for="item in practiceDrafts.slice(0, 3)"
                :key="item.practicePath"
              >
                <a :href="item.practicePath" :class="$style.learnLink">
                  <span :class="$style.learnTitle">{{ item.title }}</span>
                  <span :class="$style.learnMeta">继续 →</span>
                </a>
              </li>
            </ul>
            <p v-else :class="$style.continueNote">
              草稿对应的题目已不在题库里。
            </p>
          </div>
        </div>
        <p v-else :class="$style.continueGuide">
          还没有自测或练习记录。去
          <a href="/docs.html" :class="$style.inlineLink">文档</a>
          做自测，或到
          <a
            href="/code-training/category/题库.html"
            :class="$style.inlineLink"
            >题库</a
          >
          开一道练习。
        </p>
      </section>

      <section :class="$style.section" aria-labelledby="home-entries-title">
        <div :class="$style.entriesHead">
          <h2 id="home-entries-title" :class="$style.sectionTitle">
            入口速览
          </h2>
          <dl v-if="stats.length > 0" :class="$style.stats">
            <div v-for="stat in stats" :key="stat.label" :class="$style.stat">
              <dt :class="$style.statLabel">{{ stat.label }}</dt>
              <dd :class="$style.statValue">{{ stat.value }}</dd>
            </div>
          </dl>
        </div>
        <div :class="$style.entries">
          <a
            v-for="entry in ENTRIES"
            :key="entry.to"
            :href="entry.to"
            :class="$style.entry"
          >
            <span :class="$style.entryTop">
              <span :class="$style.entryTitle">{{ entry.title }}</span>
              <span :class="$style.entryArrow" aria-hidden="true">→</span>
            </span>
            <span :class="$style.entryDesc">{{ entry.desc }}</span>
          </a>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
/**
 * 站点首页（**服务端渲染**，不是 React 孤岛）。
 *
 * 原来这里是 `HomeMount.vue` + `src/pages/index.tsx`：内容由 React 在
 * `onMounted` 之后动态挂载，SSR 产物里的 `.home-mount` 是空的。
 * 现在整页直接渲染进 HTML：最近更新、入口与数字首屏就在，不依赖 JS；
 * 只有「接着学」读浏览器本地的自测进度与练习草稿，挂载后才出现
 * （SSR 与首帧都是不渲染，避免 hydration 不一致）。
 *
 * 数据来自构建期注入的 `__SITE_DATA__['home-data']`（见
 * `.vuepress/home-data.ts`），只含清单，不含正文与题面。
 */
import { computed, onMounted, ref } from 'vue'
import { useSiteData } from 'vuepress/client'
import { usePluginData } from '../../src/vuepress/compat/useGlobalData'
import {
  summarizeQuizProgress,
  type QuizSummary,
} from '../../src/components/quiz/progress'
import { listPracticeDraftKeys } from '../../src/components/training/practice/storage'
import type {
  HomeData,
  HomePracticeItem,
} from '../../src/components/home/types'
import { openSearch } from '../search/state'

interface Entry {
  to: string
  title: string
  desc: string
}

const site = useSiteData()
const title = computed(() => site.value.title)
const tagline = '技术文档与算法训练场'

/**
 * 入口链接**一律带 `.html`**：VuePress 的路由就是 `/docs.html` 这种带后缀的
 * 路径（见 `paths.ts`），写 `/docs` 不会命中路由，点击会退化成整页导航 ——
 * 在安装版 PWA 里等于「点了没反应，等一整次文档加载」。
 */
const ENTRIES: Entry[] = [
  {
    to: '/docs.html',
    title: '技术文档',
    desc: '前端、后端、嵌入式、机器学习、Agent 与计算机基础',
  },
  {
    to: '/code-training/category/题库.html',
    title: '题库',
    desc: '按平台刷题，可跑样例、提交评测',
  },
  {
    to: '/code-training/category/算法模式.html',
    title: '算法模式',
    desc: '套路总结与关键帧图解',
  },
  {
    to: '/code-training/category/复习系统.html',
    title: '复习系统',
    desc: '错题与速查，按节奏回顾',
  },
]

const home = usePluginData<HomeData>('home-data')
const recent = home?.recent ?? []
const quizPages = home?.quizPages ?? {}
const practiceMap = home?.practice ?? {}
const counts = home?.counts ?? { docs: 0, problems: 0, patterns: 0 }

const stats = [
  { value: counts.problems, label: '篇题解' },
  { value: counts.patterns, label: '个算法模式' },
  { value: counts.docs, label: '篇文档' },
].filter((stat) => stat.value > 0)

const continueReady = ref(false)
const quizSummary = ref<QuizSummary>({
  known: 0,
  unknown: 0,
  unknownByPage: {},
})
const draftKeys = ref<string[]>([])

const hasQuiz = computed(
  () => quizSummary.value.known + quizSummary.value.unknown > 0,
)
const draftCount = computed(() => draftKeys.value.length)
const hasPractice = computed(() => draftCount.value > 0)

const quizUnknownPages = computed(() => {
  return Object.entries(quizSummary.value.unknownByPage)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
    .flatMap(([page, count]) => {
      const info = quizPages[page]
      return info ? [{ ...info, count }] : []
    })
})

const practiceDrafts = computed<HomePracticeItem[]>(() => {
  return draftKeys.value
    .map((key) => practiceMap[key])
    .filter((item): item is HomePracticeItem => Boolean(item))
})

onMounted(() => {
  try {
    const storage = window.localStorage
    quizSummary.value = summarizeQuizProgress(storage)
    draftKeys.value = listPracticeDraftKeys(storage)
  } catch {
    // 隐私模式 / 存储被禁用：保留空进度，仍显示引导文案
  }
  continueReady.value = true
})
</script>

<style module>
.page {
  padding-bottom: 64px;
}

/* ===== 顶部：压矮的 hero + 搜索入口 ===== */
.hero {
  max-width: 760px;
  margin: 0 auto;
  padding: 56px 24px 36px;
  text-align: center;
}

.title {
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1.2;
  margin: 0 0 0.5rem;
  color: var(--ifm-font-color-base);
}

.subtitle {
  font-size: 1.05rem;
  color: var(--ifm-color-content-secondary);
  margin: 0 0 1.5rem;
}

.search {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: min(100%, 620px);
  margin: 0 auto;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--ifm-color-emphasis-300);
  border-radius: 10px;
  background: var(--ifm-background-surface-color);
  color: var(--ifm-color-content-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.search:hover {
  border-color: var(--ifm-color-primary);
  box-shadow: 0 4px 14px rgb(0 0 0 / 6%);
}

.searchIcon {
  width: 1.1rem;
  height: 1.1rem;
  flex: none;
  color: var(--ifm-color-content-secondary);
}

.searchText {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.93rem;
}

.searchKeys {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex: none;
}

.kbd {
  padding: 0.05rem 0.38rem;
  border: 1px solid var(--ifm-color-emphasis-300);
  border-radius: 4px;
  background: var(--ifm-color-emphasis-100);
  color: var(--ifm-color-content-secondary);
  font-family: inherit;
  font-size: 0.72rem;
  line-height: 1.5;
}

/* ===== 通用分节 ===== */
.section {
  max-width: 1100px;
  margin: 0 auto 36px;
  padding: 0 24px;
}

.sectionTitle {
  margin: 0 0 0.9rem;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--ifm-font-color-base);
}

/* ===== 最近更新 ===== */
.recentList {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem 0.75rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.recentItem {
  min-width: 0;
}

.recentLink {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.62rem 0.85rem;
  border: 1px solid var(--ifm-color-emphasis-200);
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.2s ease;
}

.recentLink:hover {
  border-color: var(--ifm-color-primary);
  color: inherit;
  text-decoration: none;
}

.recentTitle {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.92rem;
  font-weight: 500;
  color: var(--ifm-font-color-base);
}

.recentLink:hover .recentTitle {
  color: var(--ifm-color-primary);
}

.recentMeta {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex: none;
  font-size: 0.76rem;
  color: var(--ifm-color-content-secondary);
}

.recentCategory {
  padding: 0.05rem 0.42rem;
  border-radius: 999px;
  background: var(--ifm-color-emphasis-100);
  line-height: 1.6;
}

.recentDate {
  font-variant-numeric: tabular-nums;
}

/* ===== 接着学 ===== */
.continueGrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 0.8rem;
}

.continueCard {
  padding: 0.85rem 1rem;
  border: 1px solid var(--ifm-color-emphasis-200);
  border-radius: 10px;
  background: var(--ifm-color-emphasis-100);
}

.continueHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.45rem;
}

.continueTitle {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ifm-font-color-base);
}

.continueStat {
  font-size: 0.8rem;
  color: var(--ifm-color-content-secondary);
  font-variant-numeric: tabular-nums;
}

.continueNote {
  margin: 0;
  font-size: 0.84rem;
  color: var(--ifm-color-content-secondary);
}

.learnList {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.learnLink {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.32rem 0.45rem;
  margin: 0 -0.45rem;
  border-radius: 6px;
  color: inherit;
  text-decoration: none;
}

.learnLink:hover {
  background: var(--ifm-color-emphasis-200);
  color: inherit;
  text-decoration: none;
}

.learnTitle {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.86rem;
  color: var(--ifm-font-color-base);
}

.learnLink:hover .learnTitle {
  color: var(--ifm-color-primary);
}

.learnMeta {
  flex: none;
  font-size: 0.76rem;
  color: var(--ifm-color-primary);
  white-space: nowrap;
}

.continueGuide {
  margin: 0;
  padding: 0.85rem 1rem;
  border: 1px dashed var(--ifm-color-emphasis-300);
  border-radius: 10px;
  font-size: 0.88rem;
  line-height: 1.7;
  color: var(--ifm-color-content-secondary);
}

.inlineLink {
  color: var(--ifm-color-primary);
  text-decoration: none;
  white-space: nowrap;
}

.inlineLink:hover {
  text-decoration: underline;
}

/* ===== 入口速览 + 数字 ===== */
.entriesHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin-bottom: 0.9rem;
}

.entriesHead .sectionTitle {
  margin: 0;
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1.1rem;
  margin: 0;
}

.stat {
  display: flex;
  align-items: baseline;
  gap: 0.25rem;
}

.statValue {
  order: -1;
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--ifm-color-primary);
  font-variant-numeric: tabular-nums;
}

.statLabel {
  font-size: 0.78rem;
  color: var(--ifm-color-content-secondary);
}

.entries {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.entry {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.8rem 0.95rem;
  border: 1px solid var(--ifm-color-emphasis-200);
  border-radius: 10px;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.2s ease;
}

.entry:hover {
  border-color: var(--ifm-color-primary);
  color: inherit;
  text-decoration: none;
}

.entryTop {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.entryTitle {
  font-size: 0.96rem;
  font-weight: 600;
  color: var(--ifm-font-color-base);
}

.entry:hover .entryTitle {
  color: var(--ifm-color-primary);
}

.entryArrow {
  flex: none;
  font-size: 0.86rem;
  color: var(--ifm-color-primary);
  transition: transform 0.15s ease;
}

.entry:hover .entryArrow {
  transform: translateX(2px);
}

.entryDesc {
  font-size: 0.8rem;
  line-height: 1.55;
  color: var(--ifm-color-content-secondary);
}

.search:focus-visible,
.recentLink:focus-visible,
.learnLink:focus-visible,
.entry:focus-visible,
.inlineLink:focus-visible {
  outline: 2px solid var(--ifm-color-primary);
  outline-offset: 2px;
}

@media (max-width: 860px) {
  .entries {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .recentList {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .hero {
    padding: 36px 20px 26px;
  }

  .title {
    font-size: 1.9rem;
  }

  .subtitle {
    font-size: 0.98rem;
    margin-bottom: 1.15rem;
  }

  .search {
    padding: 0.68rem 0.75rem;
  }

  .searchText {
    font-size: 0.86rem;
  }

  .section {
    margin-bottom: 28px;
    padding: 0 20px;
  }

  .entries {
    grid-template-columns: 1fr;
  }

  .recentMeta {
    gap: 0.35rem;
  }
}
</style>
