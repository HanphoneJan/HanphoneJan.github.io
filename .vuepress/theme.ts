import { hopeTheme } from 'vuepress-theme-hope'
import type { PageInfoType } from 'vuepress-theme-hope'
import { getDirname, path } from 'vuepress/utils'
import { BUILD_ID } from './build-id.js'
import navbar from './navbar.js'
import { tokenizeSearchText } from './search-tokenize.js'
import { docsSidebar, trainingSidebar } from './sidebar.js'

const __dirname = getDirname(import.meta.url)
const sourceDir = path.resolve(__dirname, '..')

/**
 * 博客插件只负责**分类 / 标签 / 时间轴 / 文章列表**四类归档页面，
 * 不引入博客正文板块（真正写文章的地方是 hanphone.cn）。
 *
 * JavaGuide 的 `/category/`、`/tag/`、`/timeline/` 就是 hope 的这套东西，
 * 而它们只统计「文章」：默认过滤掉了没有 `filePathRelative` 的生成页
 * （`/code-training/category/*`、`/code-training/tags` 那些）与首页。
 * 这里再收窄到两个内容目录，`stars.md` / `projects.md` 两个 React 孤岛
 * 就不会混进文章列表。
 *
 * 分类 / 标签 / 日期由 `.vuepress/plugins/taxonomy.ts` 在页面创建前写进
 * frontmatter，见那个文件头。
 */
const CONTENT_PREFIXES = ['docs/', 'code-training/docs/']

const isArchivePage = (page: {
  filePathRelative?: string | null
  frontmatter: Record<string, unknown>
}): boolean =>
  Boolean(page.filePathRelative) &&
  CONTENT_PREFIXES.some((prefix) => page.filePathRelative!.startsWith(prefix)) &&
  !page.frontmatter.home

export default hopeTheme({
  hostname: 'https://docs.hanphone.cn',
  logo: '/img/logo.svg',
  logoDark: '/img/logo-dark.svg',
  favicon: '/img/favicon.ico',
  // 导航栏用英文 wordmark；中文站名仍保留在 <title>、首页 hero 和页脚里。
  navbarTitle: 'MapleField',
  repo: 'https://github.com/HanphoneJan/HanphoneJan.github.io',

  // 旧站点是深色优先、跟随系统
  darkmode: 'switch',

  // JavaGuide 那套「干净」的观感：纯内容、无边框装饰
  pure: true,
  // 不用 hope 的自动 focus：它是「滚动进正文后自动隐藏」，
  // 读者没法主动进入/退出。沉浸阅读由 LayoutToggle.vue 的显式开关负责。
  focus: false,
  fullscreen: true,
  print: false,
  breadcrumb: false,
  themeColor: true,

  navbar,
  /**
   * 导航栏右侧多两个图标链接（个人主页 / 设置）。
   *
   * **必须走 `navbarLayout`，不要再用 rootComponent + `onMounted` 往 DOM 里插。**
   * 布局项是组件名，Navbar 用 `hasGlobalComponent` 解析（注册在 `client.ts`），
   * 所以它们随 Navbar 一起渲染、SSR 就写进 HTML，且在「归档页的 Blog 布局」
   * 与「默认 Layout」之间切换（会把整个 Navbar 卸载重挂）之后依然在。
   *
   * 顺序就是显示顺序：个人主页、设置、[语言]、GitHub、外观、搜索。
   * `Language` 在未开 i18n 时是 noop，保留它是为了与主题默认布局一致。
   */
  navbarLayout: {
    start: ['Brand'],
    center: ['Links'],
    end: [
      'NavbarHomeLink',
      'NavbarSettingsLink',
      'Language',
      'Repo',
      'Outlook',
      'Search',
    ],
  },
  sidebar: {
    '/docs/': docsSidebar(sourceDir),
    '/docs.html': docsSidebar(sourceDir),
    '/code-training/': trainingSidebar(sourceDir),
    '/code-training.html': trainingSidebar(sourceDir),
    // 归档页（/article/、/category/*、/tag/*、/timeline/）不属于任何
    // 板块，没有 sidebar 配置时主题会为 200 多个标签页各打一条
    // "missing its sidebar config" 警告。给一个兜底空侧栏即可。
    '/': false,
  },

  // 每页正文信息：日期、分类、难度、标签、字数、阅读时间。
  // 分类与标签会链接到下面 blog 插件生成的 `/category/<名>/`、`/tag/<名>/`。
  //
  // **`'Difficulty'` 不是 hope 的内置项**：`PageInfo` 对每一项做
  // `resolveComponent(`${item}Info`)`，所以 `client.ts` 里全局注册的
  // `DifficultyInfo`（读 `frontmatter.difficulty`）就能顶上去。类型是封闭的
  // union，只能断言；删掉那个注册的话这一项会**静默消失**（开发时一行
  // 警告，构建照常成功），`pnpm test:difficulty` 会先把这条契约钉住。
  pageInfo: [
    'Date',
    'Category',
    'Difficulty',
    'Tag',
    'Word',
    'ReadingTime',
  ] as unknown as PageInfoType[],

  footer: '寒枫的开荒地 · 技术文档与算法训练场',
  displayFooter: true,

  markdown: {
    // 中文加粗的容错来自 markdown-ext 的 `cjkFriendly`：它按 `lang: 'zh-CN'`
    // **自动开启**，兜住 `**端口号（Port）**完成`（闭合符后面直接跟汉字）
    // 这一类。改成非 CJK 的 lang 会让 40 多处正文退化成字面 `**`，
    // 回归测试 `pnpm test:bold` 会先红。它兜不住 `**` 后跟空格那种，只能改正文。
    align: true,
    codeTabs: true,
    mermaid: true,
    gfm: true,
    tasklist: true,
    figure: true,
    imgLazyload: true,
    imgSize: true,
    math: { type: 'katex' },
    // 站内链接写错时只警告，不阻塞构建（旧站点是 throw，
    // 但迁移期跨板块链接较多，先以日志暴露问题）
    linksCheck: { build: 'warn' },
  },

  plugins: {
    /**
     * 归档：`/article/` 文章列表、`/category/` 分类、`/tag/` 标签、
     * `/timeline/` 时间轴。站点**没有博客正文板块**，这里只用它的
     * 归档能力（JavaGuide 的这三类页面也是这么来的）。
     *
     * `excerpt: false` 是必要的：600 多页全部抽摘要会让构建多做一遍
     * 正文渲染，而归档页只需要标题 + 日期 + 分类/标签。
     * `star: '/star/'` 开启星标页；没有页面写 `star` frontmatter 时，
     * 归档侧栏和标签会被 CSS 自动隐藏，不会出现「星标 为空」。
     */
    blog: {
      filter: isArchivePage,
      excerpt: false,
      article: '/article/',
      category: '/category/',
      categoryItem: '/category/:name/',
      tag: '/tag/',
      tagItem: '/tag/:name/',
      timeline: '/timeline/',
      star: '/star/',
    },
    // 图片点击放大（PhotoSwipe：滚轮缩放 / 拖拽 / 手势）
    photoSwipe: true,
    /**
     * 全文搜索：`@vuepress/plugin-slimsearch`。
     *
     * **不能用 `search: true`。** 那是 `@vuepress/plugin-search`，索引项只有
     * `{title, headers, path, extraFields}`：正文一个字都不进索引，搜一个只
     * 出现在段落里的词永远是空结果（`extraFields` 本站还是空数组）。
     *
     * 为什么以前是它：slimsearch rc.128 的 worker 是 ESM（文件头
     * `import {...} from "vuepress/shared"`），而客户端在生产环境用
     * `new Worker(url)`（经典脚本）加载，线上直接
     * `Cannot use import statement outside a module`，搜索框打不开。
     * rc.129 打包成自包含脚本，但末尾留了 `export{}`，经典脚本照样
     * SyntaxError；**rc.130 起 worker 变成 IIFE**（`(function(){...})()`），
     * 普通脚本可以直接跑。所以现在整套升到 core rc.31 + 插件 rc.137，
     * 不再需要站点侧给 worker 打补丁。
     *
     * 索引口径与归档一致（`isArchivePage`）：只索引 `docs/` 与
     * `code-training/docs/` 两个内容目录。`/tag/*`、`/article/`、`/timeline/`
     * 是标题罗列页，正文就是别的页面的标题，索引进来只是噪音。
     *
     * **中文索引额外补二元组**（`indexOptions.tokenize`，实现与原因见
     * `.vuepress/search-tokenize.ts`）。`Intl.Segmenter` 会把「可重复读」
     * 切成 `可 / 重复 / 读`，索引里没有整词，只按单字 AND 会命中大量
     * 无关页；补完二元组后查询才能按「可重 / 重复 / 复读」匹配。代价是
     * worker 从约 7.2MB 涨到约 10.8MB。
     *
     * 体积：worker 文件约 10.8MB（索引以 zlib + base64 内嵌，正文 250 万字符，
     * 代码块与 `pre` 不进索引），GitHub Pages 上 gzip 后约 8MB。它只在
     * **打开搜索时**才加载，不进预缓存、不进首屏。`worker` 名字带 `BUILD_ID`，与离线包同一套版本口径：
     * 文件名变了才允许 CacheFirst，同一天 CI 用同一 SHA 重建不会让读者
     * 重下。放在 `assets/` 下，离线包的「共享脚本」板块会自动带上它，
     * 所以离线也能搜。
     */
    slimsearch: {
      indexContent: true,
      filter: isArchivePage,
      // Segmenter 词 + 连续中文二元组。查询侧的分流在
      // `.vuepress/search-tokenize.ts` 的 `splitSearchQuery`，两边必须同一套
      // 规则，否则「可重复读」的查询词在索引里找不到。
      indexOptions: {
        tokenize: tokenizeSearchText,
      },
      // 关掉输入联想。slimsearch 的 `createSearchWorker()` **每调一次就新建一个
      // Worker**、每个 Worker 都会把索引解压进内存；开着联想时弹窗里会同时有
      // 「联想」和「结果」两个 Worker，10MB 的索引就要下两遍、解两遍。
      // 关掉之后只剩结果那一个，输入照样即时出结果。
      suggestion: false,
      worker: `assets/slimsearch.${BUILD_ID}.js`,
    },
    // 评论：沿用原来的 Giscus 配置
    comment: {
      provider: 'Giscus',
      repo: 'HanphoneJan/HanphoneJan.github.io',
      repoId: process.env.GISCUS_REPO_ID || 'R_kgDOQn_P0g',
      category: 'Docs Comments',
      categoryId: process.env.GISCUS_CATEGORY_ID || 'DIC_kwDOQn_P0s4C3pOL',
      lang: 'zh-CN',
      // Giscus 在 iframe 里，外站样式进不去；用自定义主题 CSS 把它的
      // font-family 改成与正文一致（文件在 static/giscus/，已带 GitHub 主题
      // 的完整变量，只在末尾追加字体规则）。Giscus 要求 https 绝对地址。
      lightTheme: 'https://docs.hanphone.cn/giscus/light.css',
      darkTheme: 'https://docs.hanphone.cn/giscus/dark.css',
    },
    // PWA：可安装 + Service Worker 预缓存静态资源。
    // 12.9MB 的 Pyodide 运行时会被 maxSize 自动排除（它本来就靠运行时的
    // fetch + Cache API 缓存，见 pyrunner/runtime.ts）；894 个 HTML 页面
    // 也不进预缓存（cacheHTML: false），否则首次安装要下 69MB。
    // 读者离线时能打开已缓存过的页面，其余请求走网络；
    // 「把整个板块预先下下来」由 `/settings.html` 的离线包负责
    // （清单见 `.vuepress/plugins/offline-package.ts`）。
    pwa: {
      showInstall: false,
      themeColor: '#ffffff',
      update: 'available',
      // `maxSize` 就是 Workbox 的 `maximumFileSizeToCacheInBytes`（单位 KB），
      // 它同时管预缓存与图片，**不是**「整个预缓存的大小上限」。
      //
      // **别改回 2048。** 应用外壳 `assets/app-<hash>.js` 曾经是 2.1MB
      // （2,115,209 B；升到 rc.31 之后是 1.16MB，但构建产物会随依赖变化），
      // 越过 2MB 线就会被 Workbox **静默跳过**：
      // 构建日志一切正常，而 `service-worker.js` 的预缓存清单里只有
      // index.html / 404.html / style / 两张 logo（约 1.6MB，因为它们自己的
      // 体积都远小于 2MB）。
      // 后果是全新安装、或者清过站点数据之后第一次就断网，`start_url`（`/`）
      // 拿不到外壳 → 浏览器离线错误页；线上靠 `assets` 路由的
      // StaleWhileRevalidate 在**第二次**访问时才把它补进缓存，所以平时
      // 看不出来。4MB 时预缓存合计 3.68MB（外壳 2.04 + 两张 logo 1.38 +
      // 样式 0.24；rc.31 之后是 2.77MB），与设计预期一致。
      maxSize: 4096,
      cacheHTML: false,
      cacheImage: false,
      // 默认的 precache 会把 **1047 个 js/css/svg（46MB）** 全塞进来，
      // 首次安装先下 46MB —— 文档站不需要「一次装完所有页面」。
      // 这里只预缓存应用外壳（rc.31 下约 2.8MB，外壳 1.16 + 两张 logo 1.42 +
      // 样式 0.25），其余按需缓存：访问过的页面离线可看，没访问过的走网络。
      generateSWConfig: {
        // **让预缓存里的 index.html 应答 `/`（manifest 的 `start_url`）。**
        //
        // 这里曾经是 `null`，理由是「预缓存是 cache-first，`/` 会一直命中
        // 首次安装时那份 HTML」。代价是安装版 PWA 每次冷启动都要为启动页
        // 等一次**真实网络往返**（document 走下面的 NetworkFirst，且没有
        // 超时）：手机刚唤醒时 DNS / TCP / TLS / HTTP/2 全是冷的，那几百
        // 毫秒到几秒就是读者感知到的「暖机」——缓存了整站也一样，因为
        // 缓存只在网络**失败**时才被读。
        //
        // 设回 `'index.html'` 之后 `/` 直接从预缓存出。关键是：预缓存里的
        // `index.html` 与 `assets/app-*.js` 是**同一个 SW 版本的一对**，
        // 不可能出现「新 HTML 配旧外壳」。
        //
        // 剩下的风险只有「外壳比线上旧一个版本」：旧外壳去 import 已经被
        // 删掉的页面 chunk。这一条现在有兜底——
        //   - `client.ts` 的 `router.onError` 把这次导航改成**整页打开**
        //     目标地址，目标页的 HTML 仍走 NetworkFirst，拿到新外壳后自愈；
        //   - 离线包的 prune 会保留被缓存 HTML 引用的旧外壳/旧 chunk；
        //   - 深路径（书签、搜索结果、站内整页跳转）没有变，仍是
        //     NetworkFirst，在线永远拿新 HTML。
        // 所以只有「PWA 的启动页」走了预缓存，其余照旧。
        directoryIndex: 'index.html',
        globPatterns: [
          'index.html',
          '404.html',
          'assets/app-*.js',
          'assets/style-*.css',
          'img/**/*.svg',
        ],
        // 离线包（`/settings.html`）直接往下面这两条路由的缓存里写：
        // HTML -> `html-v2`，页面 chunk -> `assets`。所以**不需要为它新增
        // SW 路由**，而且语义正好：`html-v2` 是 NetworkFirst，在线永远拿新的、
        // 离线才回退到包里那份；chunk 名带哈希，进了缓存就是不可变文件。
        //
        // 顺带一个容易踩的点：`ExpirationPlugin` 只按 IndexedDB 里记的
        // 时间戳淘汰**它自己写进去的**条目（见 workbox-expiration 的
        // `CacheExpiration.expireEntries`），页面用 `cache.put()` 直接塞的
        // 那 800 多条不在它的账上 —— 所以 `maxEntries: 200` 不会把离线包
        // 挤掉，也不需要为了离线包把它调大。要清理请走设置页的「清除」。
        runtimeCaching: [
          {
            urlPattern: ({request}: {request: Request}) =>
              request.destination === 'document',
            handler: 'NetworkFirst' as const,
            options: {
              // 不要写 `networkTimeoutSeconds`。写了之后 Workbox 在 3 秒内
              // 拿不到网络响应就回退到缓存里的 HTML；而 HTML 引用的
              // `assets/app-<hash>.js` 是**带构建哈希**的 —— 部署一次就换名，
              // 旧缓存 HTML 指向的 chunk 已经不存在，整站会卡在
              // `Failed to fetch dynamically imported module`（首页尤其明显：
              // 内容原本全靠 JS 挂载，页面上只剩导航栏）。
              // 不设超时 = 网络慢也等真实的 HTML，只有真正离线才用缓存。
              cacheName: 'html-v2',
              expiration: {maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30},
            },
          },
          {
            // 搜索索引 worker（`plugins.slimsearch.worker`）。
            //
            // **`request.destination` 是 `worker`，不是 `script`**：上面那条
            // script/style 路由接不住它。漏了这条，每次点开搜索都要重下
            // 12MB（GitHub Pages 对静态资源发的是 no-cache）。
            //
            // 单独一个 `search` 桶而不是并进 `assets`：索引文件名带
            // `BUILD_ID`，每次部署换一份 12MB，几百条的 `assets` 上限会让
            // 旧索引越堆越多；这里只留最近两份。
            urlPattern: /\/assets\/slimsearch\..*\.js$/,
            handler: 'CacheFirst' as const,
            options: {
              cacheName: 'search',
              expiration: {maxEntries: 2},
            },
          },
          {
            urlPattern: ({request}: {request: Request}) =>
              request.destination === 'script' ||
              request.destination === 'style',
            // **CacheFirst，不是 StaleWhileRevalidate。**
            //
            // `assets/` 下的文件名全部带内容哈希（`app-CPr9befZ.js`、
            // `Python语法与算法速查-DVU0rnNB.js`），内容变了名字就变，不存在「缓存
            // 到旧内容」的问题。SWR 的代价是每次命中都再发一次网络请求：
            // 切一页要过好几个 chunk，冷启动时这些后台请求正和首屏抢
            // 带宽，弱网下每个都要挂到超时。CacheFirst 直接返回缓存，
            // 一条网络请求都不发。
            handler: 'CacheFirst' as const,
            options: {
              cacheName: 'assets',
              expiration: {maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60},
            },
          },
          {
            // **只碰同源图和 hanphone.top 的图，且一律用 CORS 去取。**
            //
            // 背景：SW 直接 `fetch(no-cors request)` 拿回来的是 opaque 响应，
            // 浏览器会给 opaque 响应加随机填充 —— 实测一张 39KB 的跨域图占
            // 6.02MB 配额，417 张吃掉 2.87GB。读者翻几页就能把存储撑爆。
            // 而 `hanphone.top` 的代理**带 `Access-Control-Allow-Origin: *`**
            // （请求带 Origin 时才发，用 curl 不带 Origin 是看不到的），
            // 所以这里带 `fetchOptions.mode = 'cors'` 去取：响应类型是
            // `cors` 而不是 `opaque`，按真实大小入缓存（同图实测 41KB），
            // 出厂状态、状态码、`content-length` 也都读得到。
            //
            // 其它跨域图（头像之类）不进 SW：既不缓存，也就没有填充问题；
            // 它们本来也不在离线包的清单里。
            urlPattern: ({request, url}: {request: Request; url: URL}) =>
              request.destination === 'image' &&
              (url.origin === self.location.origin || url.hostname === 'hanphone.top'),
            handler: 'CacheFirst' as const,
            options: {
              cacheName: 'images',
              // 530 张外链图 + 51 张站内图，300 条会被 LRU 挤掉一半
              expiration: {maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 90},
              // `credentials: 'omit'` 不能省：跨域 <img> 的请求默认带
              // credentials，而 ACAO: * 与 credentials 不能共存 —— 少了这一项
              // 每次都被 CORS 挡掉（net::ERR_FAILED）。图不需要 cookie。
              fetchOptions: {mode: 'cors', credentials: 'omit'},
            },
          },
          {
            // 自测题库：一次下载，全站复用
            urlPattern: /\/quiz\/.*\.json$/,
            handler: 'StaleWhileRevalidate' as const,
            options: {cacheName: 'quiz'},
          },
        ],
      },
      apple: {
        icon: '/img/pwa/apple-touch-icon.png',
      },
      manifest: {
        name: '寒枫的开荒地',
        // 安装到桌面时优先用 short_name，之前只写「寒枫」，
        // 应用列表里跟站点名对不上
        short_name: '寒枫的开荒地',
        description: '技术文档与算法训练场：前端、后端、嵌入式、机器学习、AI Agent。',
        lang: 'zh-CN',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'any',
        categories: ['education', 'books', 'productivity'],
        icons: [
          {src: '/img/pwa/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
          {src: '/img/pwa/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
          {src: '/img/pwa/maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable'},
          {src: '/img/pwa/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
        ],
      },
    },
    seo: {},
    sitemap: { changefreq: 'weekly' },
    // 没有博客板块（归档用的 blog 插件在上面单独配置）
    catalog: false,
    feed: false,
    copyright: false,
  },
}, {
  /**
   * 打开主题的「自定义」模式：它给 `@theme-hope` 注册别名、把客户端从预打包的
   * `dist/bundle/*` 换成 `dist/client/*` 的源模块，并在条件里加上 `hope-custom`
   * （见 vuepress-theme-hope 的 package exports）。
   *
   * 关着的时候用的是**提前打包**好的那份 bundle，组件名已经被内联掉，
   * `config.ts` 里把 `@theme-hope/components/blog/CategoryPage` 别名到
   * `ArchiveTypePage.vue` 根本不命中 —— 页面上还是「225 颗标签的墙 + 没有标题」。
   * 开着才换得掉，`pnpm test:archive` 钉住这件事。
   */
  custom: true,
})
