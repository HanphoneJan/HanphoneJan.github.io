import type { App } from 'vuepress/core'
import { escapeStrayHtmlPlugin } from '../markdown/escape-stray-html.js'
import { codeBlockLinesPlugin } from '../markdown/code-block-lines.js'
import { imageTagsPlugin } from '../markdown/image-tags.js'
import { selfTestPlugin } from '../markdown/self-test.js'

/**
 * 站点的 markdown 增强。
 *
 * - 转义散在正文里的尖括号（见 escape-stray-html.ts）
 * - 给代码块写下行数，供 `content-visibility` 估算高度（见 code-block-lines.ts）
 * - 给插图挂内容版本、补尺寸、外链补懒加载（见 image-tags.ts）
 * - `::: quiz 题面` 自测题容器（见 self-test.ts）
 *
 * 注入式组件（可视化、运行条、相关题目）后续也挂在这里。
 */
export const markdownEnhancePlugin = (app: App) => ({
  name: 'site-markdown-enhance',
  extendsMarkdown(md: unknown) {
    const markdown = md as Parameters<typeof escapeStrayHtmlPlugin>[0]
    escapeStrayHtmlPlugin(markdown)
    codeBlockLinesPlugin(markdown)
    imageTagsPlugin(markdown)
    selfTestPlugin(markdown)
  },
})
