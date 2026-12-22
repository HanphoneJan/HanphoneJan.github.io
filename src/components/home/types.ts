/**
 * 首页构建期数据的类型（`__SITE_DATA__` 的 `home-data`）。
 *
 * 构建模块在 `.vuepress/home-data.ts`，客户端组件是
 * `.vuepress/components/HomePage.vue`，两边共用这一份结构。
 */
export interface HomeRecentItem {
  title: string
  path: string
  category: string
  /** 最近更新日期，按 Asia/Shanghai 格式化为 YYYY-MM-DD */
  date: string
}

export interface HomeQuizPage {
  title: string
  path: string
}

export interface HomePracticeItem {
  title: string
  practicePath: string
}

export interface HomeCounts {
  docs: number
  problems: number
  patterns: number
}

export interface HomeData {
  recent: HomeRecentItem[]
  /** 页面相对路径（filePathRelative）-> 含 `::: quiz` 的页面信息 */
  quizPages: Record<string, HomeQuizPage>
  /** problemKey -> 练习页信息（只发标题与地址，不发题面） */
  practice: Record<string, HomePracticeItem>
  counts: HomeCounts
}
