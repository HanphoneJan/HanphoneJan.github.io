import { defineComponent, h, resolveComponent } from 'vue'
import PageInfo from '@theme-hope/components/info/PageInfo'
import { useData } from '@theme-hope/composables/useData'
import { usePageInfo } from '@theme-hope/composables/usePageInfo'
import '@theme-hope/styles/base/page-title.scss'

/**
 * 主题 `PageTitle` 的最小副本，只在标题右侧多一个「练习」小按钮。
 *
 * 为什么不从 `plugins/training.ts` 往正文里插入口条：正文里的入口会变成
 * 标题下方一整条横幅，存在感太强。标题本身由主题渲染，拿不到插槽，所以
 * 这里用 Vite alias 覆盖 `@theme-hope/components/base/PageTitle`（与归档
 * 条目页覆盖 CategoryPage 同一条路）。普通页面不渲染按钮时 DOM 与主题原版
 * 完全一致；按钮内容来自 `extendsPage` 写入的 frontmatter.practicePath。
 *
 * 覆盖时要保留主题原来的 CSS 副作用导入，否则标题的间距与移动端样式会丢。
 */
export default defineComponent({
  name: 'PageTitle',
  setup() {
    const { frontmatter, page, themeLocale } = useData()
    const { info, items } = usePageInfo()
    return () => {
      const practicePath =
        typeof frontmatter.value.practicePath === 'string'
          ? frontmatter.value.practicePath
          : ''
      const heading = h('h1', [
        themeLocale.value.titleIcon === false
          ? null
          : h(resolveComponent('VPIcon'), { icon: frontmatter.value.icon }),
        page.value.title,
      ])
      return h('div', { class: 'vp-page-title' }, [
        practicePath
          ? h('div', { class: 'practice-title-row' }, [
              heading,
              h(
                'a',
                {
                  class: 'practice-title-link',
                  href: practicePath,
                  title: '只看题目，自己写代码',
                },
                '练习',
              ),
            ])
          : heading,
        h(PageInfo, {
          info: info.value,
          items: items.value,
        }),
        h('hr'),
      ])
    }
  },
})
