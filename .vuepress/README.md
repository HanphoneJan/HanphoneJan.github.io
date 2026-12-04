# VuePress 迁移说明

2026-10 把站点从 Docusaurus 3.9 迁到 **VuePress 2 + vuepress-theme-hope**
（主题参照 JavaGuide 的配置）。

这份文档只写**迁移本身**：为什么这么拆、哪些地方一改就坏、还没做完的是什么。
站点功能（题解、可视化、题库、Pyodide）的说明在根目录 `AGENTS.md`。

## 一眼看懂

| | 迁移前 | 迁移后 |
|---|---|---|
| 框架 | Docusaurus 3.9（React / MDX） | VuePress 2 rc.31（Vue 3） |
| 主题 | `@docusaurus/preset-classic` + 自写 CSS | `vuepress-theme-hope` rc.110 |
| 构建 | `docusaurus build` → `build/` | `vuepress build .` → `.vuepress/dist/` |
| 内容 | `docs/` + `code-training/docs/` | 原样不动 |
| 交互件 | React（swizzle 注入） | React（Vue 壳子里挂 React root） |
| 搜索 | `@easyops-cn/docusaurus-search-local` | `@vuepress/plugin-slimsearch`（全文） |
| 评论 | 自写 `GiscusComments` | hope 的 `comment` 插件（同一套 Giscus 配置） |
| 数学 | `remark-math` + `rehype-katex` | `@vuepress/plugin-markdown-math`（KaTeX） |
| 图片放大 | 无 | PhotoSwipe（`plugins.photoSwipe`） |
| 沉浸模式 | 无 | hope `focus`（滚动进正文后自动隐藏导航/侧栏） |
| PWA | `@docusaurus/plugin-pwa`（全量 precache） | `@vuepress/plugin-pwa`（precache 外壳 2.8MB + 运行时缓存 + `/settings.html` 离线包） |
| 归档 | 仅 code-training 的分类/标签页 | `/article/`、`/category/`、`/tag/`、`/timeline/`（hope blog 插件） |
| 部署 | 上传 `build/` | 上传 `.vuepress/dist/` |

## 内容一行没改

456 篇 md 的正文、frontmatter、`:::note`、代码块、图片链接全部保留。
Docusaurus 的 `sidebar_position` / `id` / `slug` 也照旧读，没有批量改写。

唯一动过的正文是两处**构建就会炸**的写法在 markdown 层被兜住（见下），
不是逐篇改文件。

## URL：必须与旧站一致

`.vuepress/paths.ts` 负责把 md 映射成 URL，规则是从旧站产物里反推的
（522 篇逐条比对，0 条不符）：

```
docs/前端/Vue基础.md                                  -> /docs/前端/Vue基础.html
docs/intro.md                    (slug: /)           -> /docs.html
code-training/docs/intro.md      (slug: /)           -> /code-training.html
problems/leetcode/0001_two_sum.md (id: 1)            -> /code-training/problems/leetcode/1.html
problems/nowcoder/华为机试/HJ48.从…节点.md (id: HJ48)  -> /code-training/problems/nowcoder/华为机试/HJ48.html
```

最后一段：`frontmatter.slug` > `frontmatter.id` > 文件名。

### 为什么必须带 `.html`

`@vuepress/shared` 的 `inferRoutePath()` 会把任何不以 `.html` 结尾的路径
补成 `.html` 再查路由表。如果 `page.path` 是 `/docs`，客户端会去找
`/docs.html` —— 路由表里只有 `/docs`，于是**每一页都渲染成 404**
（实测 452 页全中，页面标题只有站名）。

所以 `paths.ts` 的输出一律带 `.html`，`page.path` 与产物文件名同时正确。

### 旧的无后缀 URL 还能用吗

能。GitHub Pages 对 `X` 会去找 `X.html`（Docusaurus 的 `trailingSlash: false`
本来就依赖这个行为）。旧书签、外链、搜索结果都指向无后缀地址，不需要重定向。

文件名里的 `+` 是个例外：VuePress 会把 `HTML+CSS+JS` 消毒成 `HTML_CSS_JS`，
旧 URL `/docs/前端/HTML+CSS+JS` 由 `theme.ts` 的 `redirect` 配置补一条。

## 外观与阅读体验

- **首页**：沿用迁移前 Docusaurus 的设计，但实现是 **Vue SFC 服务端渲染** ——
  `.vuepress/components/HomePage.vue`（样式是原 `index.module.css` 搬过去的
  CSS Module），`index.md` 只留 `home: true` + `<HomePage />`，主题自带的
  hero 用 CSS 藏掉（首页自带 hero）。统计数字取自注入的 `doc-permalinks` /
  `visualizers` / `self-test` 三张清单，构建期真算，内容增删会自动跟着变。
  **不要改回 React 孤岛**：实测慢网络下 app bundle 没下载完时，React 版
  首页只显示导航栏，读者会以为「首页内容没加载」；Vue SSR 的内容直接在
  HTML 里，和 JS 无关。
- **字体**：`.vuepress/styles/palette.scss` 的 `$vp-font` / `$vp-font-heading`
  是一组自带等高数字的系统衬线（Cambria / Noto Serif / Times New Roman +
  苹方/思源宋体/雅黑，不加载 Web Font）；**字母与数字必须在同一族字体里**，
  别再按 `unicode-range` 给数字单挂一层，那会把「2D」这类词拆成两种字体。
  `index.scss` 里把 >=960px 的根字号提到 17px（JavaGuide 是 16px），
  正文行高 1.75。
- **导航栏阴影**：hope 默认 `0 2px 8px`，这里压成 `0 1px 2px rgb(0 0 0/4%)`
  加一条 `--vp-c-divider` 分隔线。
- **导航栏字体**：`theme.ts` 的 `navbarTitle: 'MapleField'` 只替换导航栏
  wordmark，中文站名仍在 `<title>` / 首页 / 页脚。`index.scss` 把字体统一
  设在 `.vp-navbar` 上并复用 `--vp-font`（系统字体、衬线优先），搜索框显式
  `font-family: inherit`；桌面导航高度 `3.5rem`、导航项 `0.9375rem`、
  wordmark `1rem`。
- **Giscus 字体**：评论在 iframe 里，站点 CSS 改不到。`static/giscus/`
  下的 `light.css` / `dark.css` 是 hope 模板主题 CSS + 末尾字体覆盖，
  `theme.ts` 的 `lightTheme` / `darkTheme` 指向线上绝对 URL。升级 hope 时
  要同步更新这两个文件。
- **stars / projects 整宽布局**：两个 md 的 `containerClass` 分别挂
  `stars-page` / `projects-page`；`index.scss` 把 `[vp-content]` 的
  `--content-width` 限制放开并去掉主题页面标题（React 头部自带 h1）。
  卡片网格在桌面端 4 列，卡片内边距和行高都收紧过。两个 md 还设了
  `externalLinkIcon: false`，否则主题自动加的外链 ↗ 会和卡片标题里的
  图标重复。Stars / 项目卡片标题都跳 GitHub 仓库，文档入口是 meta 行
  末尾的书籍小图标（列表视图是右侧「文档」按钮）。
- **归档右侧面板切换**：主题 `InfoList` 的 `DropTransition` 在切换
  「文章 / 分类 / 标签 / 时间轴」时旧面板的 leave 过渡不结束，旧内容会
  留在 DOM 里、新面板停在 `opacity: 0`。`index.scss` 里改成按当前激活
  图标只显示对应 wrapper；那条规则不要删。
- **状态栏颜色**（移动端浏览器 / PWA）：浅色 `#ffffff`、深色 `#1b1b1f`。
  VuePress 的 head 去重按 `<meta name>` 判重，**写两条带 media 的
  theme-color 会丢掉第二条**；所以是「一条静态白 + 首屏脚本按系统偏好改黑
  + `client.ts` 的 MutationObserver 跟随站点里手动切换」三层。
- **沉浸阅读**：`.vuepress/components/LayoutToggle.vue`（JavaGuide 的
  `LayoutToggle` 同款）—— 右下角悬浮按钮切换 `html.layout-hidden`，
  隐藏导航/侧栏/目录并把正文放宽到 1000px 居中；状态存 localStorage，
  `config.ts` 的 head 里有一段首屏前脚本提前加 class，避免刷新闪一下。
  移动端不显示按钮，窄屏会自动退出（否则导航被藏掉又没有入口）。
  对应样式在 `index.scss` 的 `html.layout-hidden` 段。

## 三个接缝

### 1. 前端交互件：React 孤岛

`src/components/**` 是 React，代码量一万行以上（Pyodide 执行协议、
题库）。核心逻辑与框架无关，只有渲染层是 React，所以**没有重写**，
而是让它们跑在自己的 React root 里。

```
Vue 页面
  └── <SelfTestMount doc-id="…">        (.vuepress/components/)
        └── onMounted -> import('src/components/training/selftest/index.tsx')
              └── createRoot(div).render(<SelfTest … />)
```

- 组件源码里的 `@docusaurus/Link`、`@theme/Heading`、`usePluginData`
  等导入，由 `src/vuepress/compat/*` 提供替身，并在
  `.vuepress/config.ts` 的 Vite `alias` 里接上 —— **组件源码没改**
- 替身都是最小实现：`Link` 就是 `<a>`，`Heading` 就是 `<h2>`，
  `usePluginData('pattern-graph')` 读构建期 `define` 注入的
  `__SITE_DATA__`
- React 只在浏览器挂载（`onMounted`），所以这些区块**不在 SSR 产物里**。
  它们本来也都是「点开才算」的交互件，对 SEO 没有影响

### 2. 组件注入：markdown-it token 流

旧站点用 swizzle（`CodeBlock/Layout`、`MDXComponents` 的 h2、`DocItem/Layout`）
在固定位置插组件。VuePress 没有这套接缝，改成在 markdown-it 的 token 流里
插组件标签 —— VuePress 会把 markdown 渲染结果当 Vue 模板编译。

`.vuepress/plugins/training.ts`：

| 位置 | 组件 |
|---|---|
| 每个「能跑」的 python 代码块之后 | `SnippetBarMount` |
| 「完整代码实现」块 | `SnippetBarMount`（额外带 `judge-id`，渲染提交评测） |
| 正文末尾 | `PatternGraphMount`、`SelfTestMount` |

`PatternGraphMount` 只在文档**没有自己写** `## 相关题目` 时注入 ——
现有 11 篇模式页都手写了这一节，所以页面上看到的通常是手写列表，
不会出现两个同名小节。

数据由 `.vuepress/data/training-data.ts` 在构建期算好：复用旧的
`plugins/py-samples` 抽取函数、题库清单、`patterns` 反向索引。**只把
「模式 -> 相关题目」这一张表**用 Vite `define` 注入客户端；题库
（`/quiz/bank.json`）仍然按需 fetch。

「完整代码实现」块额外带 `judge-id`（`src/components/training/judge/id.ts` 归一化
`platform + id`），`SnippetBar` 里的 `JudgePanel` 再按需请求
`https://hanphone.cn/judge-api/v1/problems`。评测服务不在构建期依赖里，
服务不可用时提交入口静默隐藏；服务端代码在 `hanphone-blog/judge-server/`。

### 3. 构建期生成页面：`createPage`

`/code-training/category/{题库,机器学习,数据结构,算法模式,复习系统}` 与
`/code-training/tags`、`/code-training/tags/<tag>`（162 个）在旧站是
Docusaurus 自动生成的。VuePress 不会生成，而板块落地页的正文直接链到它们，
所以 `.vuepress/plugins/catalogs.ts` 在 `onInitialized` 里自己 `createPage`。

### 4. 归档页：分类 / 标签 / 时间轴

`/article/`、`/category/`、`/tag/`、`/timeline/` 不在上面那套 `createPage` 里，
而是 **hope blog 插件**生成的（`theme.ts` 的 `plugins.blog`）。JavaGuide 的
同名页面就是这套东西 —— 所以观感、分页、右侧的作者/计数面板都是现成的，
不用自己写。

站点仍然没有博客正文板块：插件只负责归档，`isArchivePage` 把文章限定在
`docs/` 与 `code-training/docs/`，`stars.md` / `projects.md` / 首页都不进。

分类/标签/日期的口径只有一处（`.vuepress/taxonomy.ts`）：

| 维度 | 规则 |
|---|---|
| 分类 | 取目录：`docs/前端/...` → 前端；题解取 `platform`（缺失回退目录名） |
| 标签 | frontmatter `tags` 优先；没有时按标题关键词（`DOC_TAG_RULES`）推导 |
| 日期 | `date` > `date_added` > `last_updated`；都没有用 git 首次提交时间 |

`.vuepress/plugins/taxonomy.ts` 在 `extendsPageOptions` 里把这些写进
frontmatter。**必须在这个钩子做**：blog 插件的 `extendsPage` 读
`frontmatter.category/tags/date` 生成 `routeMeta`，而 `extendsPageOptions`
是页面创建之前唯一能改 frontmatter 的接缝。

两个容易忽略的点：

- 归档页是**目录形式**（`/timeline/` → `timeline/index.html`），不经过
  `paths.ts`，也别给它补 `.html`。GitHub Pages 会自动找 `index.html`。
- 从私人笔记迁移来的 `docs/**` 里有不少文件**既没有 `title` 也没有 H1**，
  页面标题原本是空字符串，时间轴上就是一条空白。`taxonomy.ts` 统一用
  文件名兜底（`intro` / `index` 例外，它们靠正文 H1）。

`theme.ts` 里三个非默认选项都不是随手写的：`excerpt: false`（600 页不抽摘要）、
`star: false`（没有星标文章）、`sidebar: { '/': false }`（归档页不属于任何
板块，兜底空侧栏，否则每个标签页都会打一条 missing sidebar 警告）。

改推导规则后跑 `pnpm test:taxonomy`（11 项纯函数断言，钉住分类/标签/日期）。

星标不是按钮：在 md 的 frontmatter 写 `star: 1`（数字越大越靠前），重新
构建后出现在 `/star/`，归档页的「星标」标签和侧栏星标列表会自动出现。
没有星标时这两处由 CSS 隐藏，不再显示「星标 为空」。

### 5. 每页页脚的「最近更新」

hope 自带 `@vuepress/plugin-git`，页脚的时间只按**页面 md** 的
`git log --follow` 算。可站上有相当一批页面的正文不在 md 里：`settings.md`
整页是 `<CacheSettings />`，自测题来自 `static/quiz/bank.json` 的条目。

`.vuepress/updated-time.ts` 算依赖集合，`.vuepress/plugins/page-updated.ts`
把它接进两条现成的链路：

- **文件依赖** → `extendsPageOptions` 里写 frontmatter 的 `gitInclude`
  （plugin-git 官方开关，会在 `extendsPage` 时合并这些文件的提交历史）。
- **题库条目** → `onInitialized` 里抬 `page.data.git.updatedTime`。条目不是
  独立文件，`gitInclude` 表达不了「这几行」；这个钩子在页面数据序列化之前，
  改了就算数。

依赖口径、为什么不算共享渲染管线、为什么题库要按行 blame，都写在
`.vuepress/updated-time.ts` 的文件头。改完跑 `pnpm test:updated`。

两个环境上的前提：`fetch-depth: 0`（blame 要完整历史），以及**开发服务器里
页脚不显示这个时间** —— hope 只在构建时挂 git 插件，`pnpm start` 下
`page.data.git` 为空，不是坏了。

## 踩过的坑（都不要再踩）

### Vue 模板会解析正文里的尖括号

VuePress 把渲染结果当模板再编译一遍，正文里的 `LR(0)<SLR(1)`、
`/scenarios/<id>/`、`<class 'int'>` 会被当成未闭合标签，构建直接失败
（`Element is missing end tag`）。

`.vuepress/markdown/escape-stray-html.ts` 在 markdown-it 层只放行真正的
HTML 标签，其余 `<` 一律转义成 `&lt;`。**不要改成逐篇改正文** —— 同步脚本
下次写入还会带回来。

### hope 不会自动加载 `.vuepress/styles/index.scss`

rc.110 里 `userStyle` 没有被接进 sass-palette，主题色与自定义样式都不生效
（表现是导航高亮一直是默认的绿色）。修法：

- 主题色 / 布局变量放进 `.vuepress/styles/config.scss`、`palette.scss`
- 自定义规则放进 `.vuepress/styles/index.scss`，并在 `.vuepress/client.ts`
  **显式 `import './styles/index.scss'`**

### 搜索：只能用 slimsearch，且版本不能退

**`@vuepress/plugin-search` 只索引标题。** 它的索引项是
`{title, headers, path, pathLocale, extraFields}`，正文一个字都不进索引 ——
搜一个只出现在段落里的词永远是空结果。2026-11 之前站点用的就是它，
`search: true` 在 `theme.ts` 里已经换成 `plugins.slimsearch`。

**为什么曾经退回 plugin-search**：slimsearch rc.128 的 `dist/worker/build.js`
是 ESM（文件头 `import … from "vuepress/shared"`），而生产客户端用
`new Worker(url)`（经典脚本）加载，线上直接报
`Cannot use import statement outside a module`。rc.129 打成自包含脚本，
但末尾留了 `export{}`，经典脚本照样 SyntaxError；**rc.130 起 worker 变成
IIFE**（`(function(){…})()`）才真正能加载。所以现在整套是 core rc.31 +
插件 rc.137，**不要再把 `vuepress` 单独降到 rc.28/插件 rc.128** ——
搜索会在构建、SSR、所有单测都正常的情况下于线上静默失效。

索引口径与归档一致（`filter: isArchivePage`），只索引 `docs/` 与
`code-training/docs/`；`/tag/`、`/article/`、`/timeline/` 是标题罗列页，
索引进去只是噪音。索引约 **10.8MB**（正文 250 万字符，`pre` 不进索引，
其中约 2.8MB 是中文二元组），GitHub Pages gzip 后约 8MB，**只在点开搜索时
加载**，不进预缓存。

**中文索引要补二元组。** `Intl.Segmenter` 会把 ICU 不认识的词拆成单字：
「可重复读」→ `可 / 重复 / 读`，索引里没有整词，只按单字 AND 仍会命中
「开发与兼容」「ARM 处理器」这类无关页。`theme.ts` 的
`slimsearch.indexOptions.tokenize` 因此用 `.vuepress/search-tokenize.ts` 的
`tokenizeSearchText`：Segmenter 词之外，再给连续中文补全部二元组。客户端
`querySplitter` 用同一文件的 `splitSearchQuery` 分流：≤4 字且被拆出单字的
中文段发二元组（`可重复读` → `可重 重复 复读`），更长的查询仍按词
（`事务隔离级别` → `事务 隔离 级别`），长词召回不退。**索引与查询的规则必须
一起改**，否则查询词在索引里不存在。查询历史存的是切词后的串
（`queries.join(' ')`），「可重复读」会显示成「可重 重复 复读」；只影响历史
条目的文字。

几个不显眼但一改就坏的地方：

- **worker 名字带 `BUILD_ID`、放在 `assets/` 下**：文件名变了才允许
  `CacheFirst`；放 `assets/` 是为了让离线包的「共享脚本」板块自动带上它，
  离线也能搜。它和 HTML 里的路径没有引用关系，prune 靠清单里的
  `/assets/` 条目保留。
- **worker 请求的 `request.destination` 是 `worker`，不是 `script`**：
  `theme.ts` 里必须有一条单独的 SW 路由（缓存桶 `search`，`maxEntries: 2`）。
  并进 `assets` 的话旧索引（每次部署一份 10MB）会越堆越多。
- **客户端用 `defineSearchConfig` 改了查询语义**（`.vuepress/client.ts`）：
  `querySplitter: splitSearchQuery`（见上）、`combineWith: 'and'`。默认 `or`
  太宽（二元组之前「页缓存」在 OR 下命中 400 页、2788 条），AND 之后还要
  配合二元组才够精确。另外把结果截到前 20 页、每页 5 条，否则全量渲染会
  卡住弹窗。
- **`suggestion: false`**：slimsearch 的 `createSearchWorker()` 每调一次就
  新建一个 Worker、各自解压一份索引；开着输入联想时弹窗里会同时存在
  「联想」「结果」两个 Worker，10MB 下两遍、解两遍。关掉后只剩结果那一个，
  输入照样即时出结果。
- **回归测试 `pnpm test:search`**：在 Node 里用 `self` shim 真跑产物里的
  worker，断言「页缓存」命中「数据库理论」的 `text`（正文）而不是标题；
  同时钉 `splitSearchQuery` 的短词/长词分流、`可重复读` 的精度和
  `事务隔离级别` 的召回。worker 变回 ESM 时这里会先报错，不用等线上。

### VuePress 2 没有 `vuepress serve`

CLI 只有 `dev` / `build` / `info`。预览用
`python3 -m http.server 3000 --directory .vuepress/dist`
（URL 都带 `.html`，不需要无扩展名解析）。

### Vite 8 默认不转 JSX

`vuepress build` 会报 `PARSE_ERROR: Unexpected JSX expression`。需要显式打开：

```ts
oxc: { jsx: { runtime: 'automatic' } }
```

同时 Vite 的 `dynamic-import-vars` 会用不支持 JSX 的解析器扫 `.tsx`，
要把它排除：`build.dynamicImportVarsOptions.exclude: [/\.tsx?$/, /\.vue$/]`。

### hope 的侧边栏 key 要跟着 `.html` 走

`sidebar` 的键是路径前缀。`page.path` 变成 `/docs.html` 之后，只配 `/docs/`
会报 `missing its sidebar config`，两个键都要给。

## PWA

`plugins.pwa` 已启用，构建产物里有 `manifest.webmanifest` 与 `service-worker.js`，
首屏加载后自动注册并接管页面。

几条刻意的取舍（每条都对应一个线上症状，改之前先看注释里的因果）：

- **只 precache 应用外壳**（`index.html` / `404.html` / `app-*.js` / `style-*.css`
  与两张 logo，rc.31 下约 2.8MB）。默认行为会把 600 多个页面 chunk（39MB）全部塞进
  precache，首次安装要下 42MB —— 文档站不需要「一次装完所有页面」。其余资源走
  Workbox 运行时缓存：页面 `NetworkFirst`、JS/CSS `CacheFirst`（文件名带
  内容哈希，不可变，见下）、图片 `CacheFirst`、题库单独分桶。
- **`generateSWConfig.directoryIndex: 'index.html'` —— 预缓存的 `index.html`
  应答 `/`。** 这一条改过两次，两次的理由都记在这里：
  - 最初是默认值 `'index.html'`：`start_url` 是 `/`，预缓存又是 cache-first，
    安装版 PWA 于是可能长期跑**首次安装时那份外壳**；新部署删掉旧 chunk 后
    站内跳转失败。当时的修法是置空（`null`），让 `/` 也走 `NetworkFirst`。
  - 置空的代价是**每次冷启动都为启动页等一次真实网络往返**：`NetworkFirst`
    没有超时，手机刚唤醒时 DNS/TCP/TLS 全是冷的，缓存了整站也要等 ——
    这就是「打开 PWA 后要暖机一阵」的主要来源。
  - 现在设回 `'index.html'`：`/` 从预缓存出，而预缓存里的 `index.html` 与
    `assets/app-*.js` 是**同一个 SW 版本的一对**（同时安装、同时换版），
    不存在「新 HTML 配旧外壳」。剩下的「外壳旧一个版本」由三件事兜住：
    `client.ts` 的 `router.onError` 把失败的站内跳转改成**整页打开目标
    地址**（目标页仍走 NetworkFirst，拿到新外壳后自愈）；离线包 prune 保留
    被缓存 HTML 引用的旧外壳/旧 chunk；深路径（书签、搜索、整页跳转）没有
    变，仍在线取新 HTML。
- **JS/CSS 用 `CacheFirst`，不是 `StaleWhileRevalidate`。** `assets/` 下的
  文件名都带内容哈希，缓存到的永远不会是「旧内容」；而 SWR 每次命中都会
  再发一次网络请求 —— 切一页要过好几个 chunk，冷启动时这些后台请求正和
  首屏抢带宽，弱网下每个都挂到超时。改成 CacheFirst 后命中就返回，一条
  网络请求都不发。默认的 cacheability 插件只缓存 200，404 不会被记住。

- **图片路由必须限定来源、并且用 CORS 去取。** Workbox 直接 `fetch(request)`
  拿跨域图会得到 **opaque** 响应，而浏览器会给 opaque 响应**加随机填充**：
  实测一张 39KB 的外链图占 **6.02MB** 配额，417 张吃掉 **2.87GB** —— 读者把
  编译原理 / 嵌入式那几页翻一遍就能把存储撑爆，而限流、配额和「缓存失效」
  都会跟着来。所以这条路由只匹配同源图与 `hanphone.top` 的图，并配

  ```ts
  fetchOptions: {mode: 'cors', credentials: 'omit'}
  ```

  `hanphone.top` 的代理带 `Access-Control-Allow-Origin: *`（**只在请求带
  `Origin` 时才发**，`curl -I` 不带 Origin 是看不到的，别据此判断「没有 CORS」）。
  带 cors 取回来的是正常响应：真实大小（同图 41KB）、真实状态码、
  `content-length` 都读得到。`credentials: 'omit'` 不能省 —— 跨域 `<img>`
  的请求默认带 credentials，而 `ACAO: *` 与 credentials 不能共存，少了它每条
  都被 CORS 挡掉（`net::ERR_FAILED`）。其它跨域图（头像之类）不进这条路由，
  也就不进缓存。

- **HTML 的 `NetworkFirst` 不能设 `networkTimeoutSeconds`。** 设了之后
  Workbox 在超时（原来的 3 秒）就回退到缓存 HTML，而 HTML 引用的
  `assets/app-<hash>.js` 每次部署都会换名 —— 旧 HTML 指向的 chunk 已不存在，
  页面会卡在 `Failed to fetch dynamically imported module`。首页曾经因此
  「首次进入只有导航栏」：React 首页本来就靠 JS 挂载，chunk 拉不到就是空白。
  现在网络慢也等真实 HTML，只有真正离线才用缓存；缓存名改成 `html-v2`，
  让旧缓存失效一次。
- **chunk 加载失败要自愈**：`.vuepress/client.ts` 在 `router.onError` 里拦
  `Failed to fetch dynamically imported module` 这一类错误，**整页打开目标地址**
  （HTML 是服务端渲染的，内容一定在），而不是留一个点不动的页面。同一目标
  60 秒内只救一次，防止「跳转 → 新文档又失败」的刷新循环。
- **回到前台时查一次 SW 更新**（`visibilitychange`，30 分钟节流，时间戳落
  `localStorage`）。安装版 PWA 很少整页导航，浏览器就不会去检查
  `service-worker.js`；主动查一次，新版本才会通过插件自带的「新内容已就绪」
  按钮生效。时间戳持久化 + **冷启动后前 30 秒不查**：`registration.update()`
  一旦发现新版本就要下约 2.8MB 预缓存，不能在首屏还在解析外壳时跟它抢带宽。
- **安装版里申请持久存储**（`navigator.storage.persist()`）。离线包有 160MB，
  而 CacheStorage 默认是 best-effort：磁盘紧张或长期不用会被整桶回收，之后
  「缓存过的页面」又要逐页重新走网络，表现和暖机一模一样。只在
  `display-mode: standalone` 下自动申请（网页里 Firefox 会弹权限框，设置页
  留了手动按钮）。
- **冷启动期间的站内点击先扣下**（`config.ts` 的 head 脚本 + `client.ts` 的
  `router.isReady()`）。外壳 2.3MB 执行完之前，`<a>` 还是普通链接，点一下就是
  **整页导航**：目标页 HTML 走 NetworkFirst，再解析一遍外壳 —— 这是「刚打开
  PWA 时点哪都慢、过一会儿正常」里最刺眼的一段。head 脚本在
  `documentElement.dataset.appReady` 之前 `preventDefault()` 并记下 href，
  初始路由就绪后交给客户端路由；应用 2.5 秒还没起来就按原地址整页跳转，
  JS 坏了也点得动。
- **`register-service-worker` 必须在 `load` 之前求值**。这个包的模块顶层就
  挂了 `addEventListener('load')`，而插件是在 `onMounted` 里**动态 import**
  它的；动态 import 落到 load 之后，那个 Promise 永远不会 resolve，
  Service Worker 静默不注册（本机 headless 稳定复现）。所以
  `.vuepress/client.ts` 里静态 `import 'register-service-worker'` 了一次，
  并在 `package.json` 里把它提成直接依赖。
- **站内链接必须带 `.html`**：`/docs`、`/stars` 这类无后缀地址不会命中
  VuePress 的路由（路由是 `/docs.html`，见 `paths.ts`），点击会退化成
  **整页导航**。首页的按钮与卡片曾经就是这种写法（`HomePage.vue`），
  在 PWA 里表现为「点了没反应 / 白等」—— 现在全部带 `.html`。
- **`maxSize` 是 `4096`，别改回 `2048`。** 它是 Workbox 的
  `maximumFileSizeToCacheInBytes`（单位 KB），不是「整个预缓存的上限」。
  应用外壳 `assets/app-*.js` 曾经长到 **2.04MB**（rc.31 之后是 1.16MB），越 2MB 线之后会被
  **静默跳过**：构建日志一切正常，而 `service-worker.js` 的预缓存清单里
  只剩 index / 404 / style / 两张 logo（约 1.6MB）。后果是全新安装（或清过
  站点数据）之后第一次断网，`start_url` 拿不到外壳 → 浏览器离线错误页；
  网页端靠 `assets` 路由在**第二次**访问时补上，所以平时看不出来。4MB 下预缓存合计
  3.68MB（外壳 2.04 + 两张 logo 1.38 + 样式 0.24），rc.31 之后是 2.77MB。

### 离线包与缓存管理（`/settings.html`）

`settings.md` + `.vuepress/components/CacheSettings.vue` 提供「像手机 App
设置页」的三件事：把内容下到本地、手动检查/应用 Service Worker 更新、
手动清除。**没有新增任何 SW 路由**，全部落在已有的缓存桶上：

| 内容 | 缓存桶 | 策略 |
|---|---|---|
| 页面 HTML | `html-v2` | `NetworkFirst`（在线永远是新的，离线回退缓存） |
| 页面 chunk | `assets` | `CacheFirst`（文件名带内容哈希，不可变） |
| 共享脚本（懒加载 chunk） | `assets` | 同上 |
| 自测题库 | `quiz` | `StaleWhileRevalidate` |
| Python 运行时（Pyodide 12.9MB） | `pyodide-runtime-v1` | 页面内 fetch 拦截（见 `pyrunner/runtime.ts`） |

- **「共享脚本」是必需的，别当成可有可无的 3MB。** 页面 chunk 之外还有一批
  懒加载 chunk：跑代码的 `SnippetBar-*.js` / `runner-*.js`、主代码块的
  `CodeEditor-*.js`、mermaid 与 KaTeX 的几十个小 chunk。它们不属于任何一条
  路由（路由表里没有），只下载页面 + 页面 chunk 的话，索引里「预先下好的
  题解页」离线打开是**能读但运行条根本不出现** —— 这一条是实测出来的：
  只缓存 Python 运行时后断网跑样例，卡在「运行中…」，控制台报
  `Failed to fetch dynamically imported module: assets/runner-*.js`。
  清单里用「`assets/*.js` 减去页面 chunk、减去已进预缓存的外壳」筛出来，
  `scripts/test-offline.ts` 断言它不与页面 chunk 重复（重复会让页面多下一遍）。
- **Python 运行时（Pyodide，12.9MB）也在离线包里**：文件清单与缓存名放在
  `src/components/training/pyrunner/runtime-files.ts`，客户端 fetch 拦截、
  构建期清单、设置页三方共用这一份 —— 只改一处就会出现「显示已缓存，点运行
  还是要下 13MB」。wasm / stdlib / lock 进自己的 `pyodide-runtime-v1`
  （fetch 拦截读它）；**两个 `.mjs` 还要额外在 `assets` 里放一份**：
  `import()` 走模块加载器、**不经过**那个 fetch 拦截，但会经过 SW 的 script
  路由（读 `assets`）。只放前一个桶时，离线跑代码卡在
  `Failed to fetch dynamically imported module: /pyodide/pyodide.mjs` ——
  wasm/zip 都命中了，就这一步过不去。`static/pyodide/` 是 gitignore 的，
  本地没 `pnpm sync:pyodide` 时这块直接不出现。
  实测（`localhost` 断网、题解页点「▶ 跑样例」）：三组样例全过。
- **清单是构建期生成的**：`.vuepress/plugins/offline-package.ts` 在
  `onGenerated` 里写 `offline-manifest.json`（1030 页 + 12.9MB
  运行时 + 约 43MB 图片 ≈ 207MB，
  `start` 2 / `stars` 1 / `projects` 1 / `shared` 88 / `pyodide` 5 /
  `quiz` 1 / `docs` 174 / `training` 590 / `archive` 262）。页面 chunk 名从产物路由表读
  （`assets/app-*.js` 里的
  `` [`/路径`,{loader:()=>import(`./xxx.js`)``），**不能靠猜**：`/tag/*`
  这类生成页没有 md 文件，不同目录还有同名 `intro.md`。`sitemap.xml` 少
  240 条（标签页、分类页、归档页），也不能当清单来源。
- **`/stars.html` 与 `/projects.html` 各自成一个板块，别并回「首页与固定页」。**
  这两页是整页 React 孤岛：HTML 里只有一个空 div，真正的组件（GitHub 数据
  **内联**在那份 JS 里）是从外壳动态 `import()` 的，路由表里找不到 ——
  所以以前它的页面代码会被算进「共享脚本」，而数据每天的定时刷新会让
  `stars-*.js` / `projects-*.js` 每天改名，于是「共享脚本」永远显示有更新、
  而这两页本身反而看不出变了。现在：
  - 页面代码按 chunk stem（`stars` / `projects`）认出来，连同它静态依赖
    那一小串（`jsx-runtime-*.js` / `Layout-*.js` / `rolldown-runtime-*.js`，
    合计约 1.4KB）写进条目的第 6 项（`[[chunk, 字节数]]`），跟着页面一起下；
    这样设置页上只点「GitHub Stars → 缓存」，断网打开就是完整页面（实测）；
  - 这些依赖**同时仍在「共享脚本」里**（其它孤岛也要用），所以清一个板块时
    `clearSection` 会跳过还被别的板块引用的脚本，否则会把别人的离线页面删坏；
  - 页面内容指纹**把孤岛 chunk 的字节也混进去**，否则只改数据不会标记成更新；
  - `pages[url].islands` 记下缓存这份 HTML 时用的那份孤岛代码，prune 时保留，
    旧 HTML + 旧外壳 + 旧孤岛代码仍然能离线打开；
  - 读不到（chunk 名不再等于页面名）时构建会 warn，设置页里那页只剩空壳。

- **`ExpirationPlugin` 不会淘汰页面用 `cache.put()` 塞进去的条目。** 它只按
  IndexedDB 里的时间戳结算**自己写进去的**那些（workbox-expiration 的
  `CacheExpiration.expireEntries`），所以 1100 条离线包待在
  `html-v2`（`maxEntries: 200`）里不会被挤掉，也不需要为它调大上限。
- **增量更新靠内容指纹，不是靠 build id。** 清单里每一条都带一个 sha1 前
  10 位（第 5 个字段，见 `plugins/offline-package.ts` 的 `hashOf`），设置页把
  「确认过的指纹」记在 localStorage：指纹一致且缓存里还在，就**一个请求都不发**
  地跳过。实测：重新部署后点「更新」，Python 运行时 5 项 / 13MB 全部跳过
  （`5 项都已是最新，没有下载（省了 12.9 MB）`，服务端零请求）。
  旧版离线包没有指纹，第一次「更新」会读缓存响应体就地算 sha1 比对
  （`cachedHash`），同样不发请求。
- **页面按「内容」判断，外加保留旧外壳。** 每个页面 HTML 都写着
  `<script src="/assets/app-<hash>.js">`，而 app 与 style 的哈希**每次构建
  都会变**（`__vite__mapDeps` 里 mermaid 那些 chunk 名不稳定），所以不能拿
  HTML 字节当内容指纹。`contentHashOfHtml()` 先把 `src|href="/assets/..."` 全部
  抹成常量再算 sha1 —— 指纹只随页面内容变。
  归档条目页（`/tag/<名>/`、`/category/<名>/`）还要再抹掉顶部那张**全站**
  列表（标签云 216 项 / 分类计数 27 项）：它随任何一篇新文档的标签、分类计数
  变化，217 张标签页的 HTML 会一起变，不抹的话设置页每次部署都报「归档页
  200+ 项内容更新」、重下 14MB。用 `id="article-list"` 区分条目页与两个索引页
  （索引页整页就是那张表，不能抹）。
  缓存一份 HTML 时，把它引用的 `app-<hash>.js`（以及它唯一的静态依赖
  `rolldown-runtime-*.js`）一起写进 `assets`，并记下「这份 HTML 配哪版外壳、
  哪个 chunk」。于是**旧 HTML + 旧 app + 旧 chunk** 三者一起留在缓存里，
  离线照常启动，也就不用为了一个新哈希把 894 页重下一遍。
  `pruneStaleAssets()` 相应改成保留「当前清单 ∪ 被缓存 HTML 引用的旧外壳与
  旧 chunk ∪ 它们的依赖」。实测：重建后点「检查」→
  `121 项都已是最新，没有下载（省了 26.3 MB）`；断网打开缓存页、站内跳转都正常。
  代价是 `assets` 里会同时躺两三份 app（每份约 2MB），按引用回收。
- **离线包必须绑构建版本。** HTML 引用的 `assets/<页面>-<hash>.js` 部署一次
  就换名。清单带 `build`（CI 只用 `GITHUB_SHA`，本地用 git HEAD，本地脏工作区
  才加时间戳 —— CI 的检出在 build 前就被 `fetch-stars.js` 写脏了，拿「脏」
  判断版本会让每天的定时重建都提示一次更新），下载成功记进 localStorage；
  两边不一致时页面标「需要更新」，
  重新缓存成功后把上一版遗留的 chunk 从 `assets` 里删掉 —— 不删的话每部署
  一次就多堆几十 MB，而 `ExpirationPlugin` 管不到它们。
- **只下 HTML 也能读，但点不动。** SSR 产物在 HTML 里，缺 chunk 时 Vue 只是
  不水合（导航会落到 `router.onError` 的整页重载）。「同时缓存页面脚本」
  不勾就是这种半残状态，页面上会显示「N 项缺脚本」。
- **删除是两步确认**：第一次点变「确认清除」，20 秒内再点才真删。**不要换成
  `window.confirm()`** —— 原生对话框会阻塞整个页面，自动化里点一下就卡死。
- **清掉预缓存桶之后要注销 SW 并重载**：预缓存只在 install 时填充，SW 脚本
  没变就不会重装，清空后它不会自己回来。
- 回归测试：`pnpm test:offline`（板块归类、路由表解析、真实产物的页面覆盖率
  与 chunk 存在性）。没有 dist 时只跑纯函数部分；两个部署 workflow 在
  build 之后都会跑它 —— 清单坏了**不会**让 build 失败。


## 依赖版本与升级

当前**精确锁定**（`package.json` 里是固定版本，不是 `^`）：

| 包 | 版本 |
|---|---|
| `vuepress` / `@vuepress/bundler-vite` / `@vuepress/core` | `2.0.0-rc.31` |
| `vuepress-theme-hope` | `2.0.0-rc.110` |
| `@vuepress/plugin-pwa` / `-slimsearch` | `2.0.0-rc.137` |
| `@vuepress/plugin-markdown-math` / `-photo-swipe` | 不单独锁，用 hope 内嵌的 rc.137（顶层再装一份是重复的） |
| `vue` | `^3.5.44` |
| `react` / `react-dom` | `^19.0.0` |

**为什么没「升到稳定版」**：VuePress 2 到目前**没有 stable 发布** —— npm 上
`vuepress` 的 `latest` 仍然是 `1.9.10`（v1），2.x 只挂在 `next` 标签
（当前 `2.0.0-rc.31`）。也就是说 rc 就是 v2 的正式形态，没有可以「等」的
稳定版。hope 的 `latest` 已经是 `2.0.0-rc.110`，我们用的就是它。

升级时注意：

1. `@vuepress/*` 的 rc 版本之间 **peer 依赖咬得很死**（hope rc.110 声明的
   peer 是 core rc.31 + 插件 rc.137 一批），不要单独升某一个包；
2. 一次把 `vuepress` + `bundler` + `core` + 全部 `@vuepress/plugin-*`
   升到同一批版本，再 `pnpm install`；
3. 我们的代码依赖了几处内部行为（`inferRoutePath` 自动补 `.html`、
   `extendsPageOptions` 改写 `page.path`、hope 的 `userStyle` 缺口），
   升 rc 前必须在分支上跑一遍：
   `pnpm build` / `pnpm typecheck` / `pnpm check:docs`。

## 还没做完 / 已知缺失

- **`pnpm check:runbar`**：依赖纯函数 + Pyodide，未在迁移后全量复跑。
- **`plugins/*` 目录**是 Docusaurus 插件的壳子，现在只有 `py-samples` 的
  抽取函数、以及几个纯类型还在被引用。后续可以把抽取逻辑搬到
  `.vuepress/data/` 下，再删掉整个目录。

## 怎么加东西

- **加一篇文档**：放进 `docs/` 或 `code-training/docs/`，写 `sidebar_position`
  （或 `id` / `slug`），侧边栏会自动出现，URL 自动按规则生成。
- **加一个算法模式**：`tags` 写进题解 frontmatter，跑 `pnpm patterns:gen`，
  `patterns/` 下那篇页面末尾会自动出现「相关题目」。
- **加一张关键帧图**：源文件放 `static/diagrams/src/<slug>.drawio`，导出
  `static/diagrams/<slug>.png`，正文按 `/diagrams/<slug>.png` 引用。
- **加一个整页 React 页面**：新建 `.vuepress/components/XxxMount.vue`（照抄
  `StarsMount.vue`），在 `.vuepress/client.ts` 注册，页面 md 里写 `<XxxMount />`。
