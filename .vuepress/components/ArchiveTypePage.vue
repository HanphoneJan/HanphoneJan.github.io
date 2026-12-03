<script setup lang="ts">
/**
 * 归档条目页（`/tag/<名>/`、`/category/<名>/`）与索引页。
 *
 * 这个组件通过 `config.ts` 的 vite alias 顶掉了主题的
 * `@theme-hope/components/blog/CategoryPage`（别名只在 `theme.ts` 开着
 * `hopeTheme(..., { custom: true })` 时才生效，原因写在那里）。
 * 原因只有一条：主题那套会在**每一张**条目页最前面画一张**全站**清单
 * （225 个标签 / 32 个分类），而整页没有标题 —— 读者点「动态规划」进来，
 * 先得到一屏清单墙（桌面 973px，手机 1956px），页面上没有任何文字说自己看的是
 * 哪个标签，当前项只是 `scale(1.05)`。
 *
 * 所以这里把两件事拆开：条目页只留「标题 + 文章列表」，全站清单只留在
 * `/tag/`、`/category/` 两个索引页（那两页的正文本来就是清单）。
 *
 * 用的是主题自己的组件（ArticleList / CategoryList / TagList / InfoPanel），
 * 分页、排序、右栏面板的行为与替换前一致。主题升级若改了这些导入名，
 * 构建期会直接报错，不会静默降级；`pnpm test:archive` 在产物上盯这件事。
 */
import { computed } from 'vue'
import { RouteLink, useFrontmatter } from 'vuepress/client'
import ArticleList from '@theme-hope/components/blog/ArticleList'
import CategoryList from '@theme-hope/components/blog/CategoryList'
import InfoPanel from '@theme-hope/components/blog/InfoPanel'
import TagList from '@theme-hope/components/blog/TagList'
import { useCategoryMap } from '@theme-hope/composables/blog/useCategoryMap'
import { useTagMap } from '@theme-hope/composables/blog/useTagMap'

const frontmatter = useFrontmatter()
const categoryMap = useCategoryMap()
const tagMap = useTagMap()

/** 分类与标签都是 blog 插件的「category」，靠 key 区分 */
const isTag = computed(() => frontmatter.value.blog?.key === 'tag')

/** 条目页有 name，索引页没有 */
const name = computed(() => frontmatter.value.blog?.name as string | undefined)

const map = computed(() => (isTag.value ? tagMap.value.map : categoryMap.value.map))

const items = computed(() =>
  name.value ? map.value[name.value]?.items ?? null : null,
)

/** 索引页的条目总数（225 个标签 / 32 个分类） */
const total = computed(() => Object.keys(map.value).length)

const kind = computed(() => (isTag.value ? '标签' : '分类'))

const index = computed(() => (isTag.value ? '/tag/' : '/category/'))
</script>

<template>
  <div class="vp-page vp-blog">
    <div class="blog-page-wrapper">
      <main id="main-content" class="vp-blog-main">
        <header class="archive-type-header">
          <div>
            <p class="archive-type-kind">
              <template v-if="items">{{ kind }} · 共 {{ items.length }} 篇</template>
              <template v-else>共 {{ total }} 个</template>
            </p>
            <h1>{{ name ?? kind }}</h1>
          </div>
          <RouteLink v-if="name" class="archive-type-back" :to="index">
            全部{{ kind }} ›
          </RouteLink>
        </header>

        <CategoryList v-if="!name && !isTag" />
        <TagList v-else-if="!name" />
        <ArticleList v-if="items" :items="items" />
      </main>

      <InfoPanel />
    </div>
  </div>
</template>
