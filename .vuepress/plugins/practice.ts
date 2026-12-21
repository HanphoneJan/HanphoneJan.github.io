import type { App, Page } from 'vuepress/core'
import { createPage } from '@vuepress/core'
import type { Markdown } from 'vuepress/markdown'
import { buildPracticeSpecs, practicePathMap, renderPracticeContent } from '../practice-data'
import { docIdOf } from '../data/training-data'

/**
 * 练习页：构建期为所有带 Python 完整实现的题解生成独立页面。
 *
 * 为什么不是题解页里的 CSS 隐藏：题解正文已经进了 HTML，刷新时会闪、
 * 查看源码或搜索都能看到答案。这里的生成页只带题面、可选的思路概要和
 * 编辑器面板，完整代码只用来提取一个入口签名骨架。
 *
 * 生成页没有 filePathRelative，因此不会进归档、分类/标签、时间轴和
 * 全文搜索（`isArchivePage` 的两个口径都要求 filePathRelative）。
 * 它们会随离线包下载（属于训练板块），离线时草稿仍可用。
 */
export const practicePlugin = (app: App) => {
  let markdown: Markdown | null = null

  return {
    name: 'site-practice',

    // 题解页标题旁的「练习」按钮读这个字段；只给名单里的题写。
    extendsPage(page: Page) {
      const docId = docIdOf(page.filePathRelative)
      if (!docId) return
      const target = practicePathMap(app.dir.source())[docId]
      if (target) page.frontmatter.practicePath = target
    },

    // 等所有插件的 extendsMarkdown 都注册完，onInitialized 里再用它渲染
    // 题面和概要，代码高亮 / 数学 / 容器规则才与普通页面一致。
    extendsMarkdown(md: Markdown) {
      markdown = md
    },

    async onInitialized() {
      if (!markdown) {
        throw new Error('practice: markdown 实例尚未就绪')
      }
      const sourceDir = app.dir.source()
      const render = (source: string): string => markdown!.render(source)
      for (const spec of buildPracticeSpecs(sourceDir)) {
        app.pages.push(
          await createPage(app, {
            path: spec.practicePath,
            content: renderPracticeContent(spec, render),
            frontmatter: {
              title: `${spec.title} · 练习`,
              containerClass: 'practice-page',
              toc: false,
              pageInfo: false,
              comment: false,
              breadcrumb: false,
              editLink: false,
              sidebar: false,
              lastUpdated: false,
              contributors: false,
              // 同一份题面在题解页已经存在，练习页不需要搜索引擎再收录一份
              head: [['meta', { name: 'robots', content: 'noindex, nofollow' }]],
            },
          }),
        )
      }
    },
  }
}
