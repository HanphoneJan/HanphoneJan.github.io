/**
 * 可索引 / 可归档页面的统一口径：只包含 docs/ 与 code-training/docs/ 下
 * 非首页的文档页。
 *
 * theme.ts 的博客归档 filter 与搜索索引插件共用这一处，避免两边目录前缀
 * 口径漂移。搜索插件另外跳过 `frontmatter.search === false` 的页面。
 */
export const CONTENT_PREFIXES = ['docs/', 'code-training/docs/']

export const isArchivePage = (page: {
  filePathRelative?: string | null
  frontmatter: Record<string, unknown>
}): boolean =>
  Boolean(page.filePathRelative) &&
  CONTENT_PREFIXES.some((prefix) => page.filePathRelative!.startsWith(prefix)) &&
  !page.frontmatter.home
