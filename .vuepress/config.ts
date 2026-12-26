import { defineUserConfig } from 'vuepress'
import { viteBundler } from '@vuepress/bundler-vite'
import { getDirname, path } from 'vuepress/utils'
import type { App, PageOptions } from 'vuepress/core'
import theme from './theme.js'
import { legacyPathFor } from './paths.js'
import { markdownEnhancePlugin } from './plugins/markdown-enhance.js'
import { trainingPlugin } from './plugins/training.js'
import { practicePlugin } from './plugins/practice.js'
import { catalogsPlugin } from './plugins/catalogs.js'
import { taxonomyPlugin } from './plugins/taxonomy.js'
import { pageUpdatedPlugin } from './plugins/page-updated.js'
import { offlinePackagePlugin } from './plugins/offline-package.js'
import {
  buildMemoryPlugin,
  serializeViteBuildsPlugin,
} from './plugins/build-memory.js'
import {
  searchDevWorkerMiddleware,
  searchIndexPlugin,
} from './plugins/search-index.js'

/**
 * 构建与预览一律按北京时区渲染日期。
 *
 * 归档页的时间轴/文章日期、每页页脚的「最近更新」都来自 git 提交时间，而
 * 格式化用的是**构建机的本地时区**：CI 是 UTC，本地是 +08:00。同一篇文档
 * 线上显示 `2026/10/5 16:19`、本地显示 `2026/10/6 00:19`；时间轴上同一批
 * 文章会差一天（实测线上 11/3、本地 11/4）。两边产物的 HTML 因此互相算
 * 「内容更新」，离线包也就跟着整站重下。
 *
 * Node 16+ 支持运行时改 `process.env.TZ`（会触发 V8 的时区重载），这里在
 * 配置模块求值时钉一次，之后 SSR 渲染与 plugin-git 的日期都按 +08:00 走。
 */
process.env.TZ = 'Asia/Shanghai'

const __dirname = getDirname(import.meta.url)

/**
 * 保留旧 Docusaurus 站点的 URL。
 *
 * 直接让 VuePress 按文件路径生成 URL 的话，`code-training/docs/problems/...`
 * 会多出一层 `/docs`，力扣题解的 `0001_two_sum` 也不会被压成 `1`。
 * 那意味着**所有已经在线上存在的链接全部 404**（书签、搜索引擎、站内
 * 知识图谱的跳转都指着旧地址）。
 *
 * VuePress 的 `extendsPageOptions` 允许在页面创建前改写 `options.path`，
 * 而 `options.path` 优先级最高（见 @vuepress/core 的 resolvePagePath），
 * 于是 `page.path` 与产物 HTML 路径会一起跟着走，不需要再补一层重定向。
 */
const legacyPermalinks = (app: App) => ({
  name: 'legacy-permalinks',
  extendsPageOptions(options: PageOptions) {
    if (!options.filePath) return
    const target = legacyPathFor(app.dir.source(), options.filePath)
    if (target) options.path = target
  },
})

export default defineUserConfig({
  lang: 'zh-CN',
  title: '寒枫的开荒地',
  description:
    '技术文档与算法训练场：前端、后端、嵌入式、机器学习、AI Agent，以及可运行、可回放的算法题解。',

  head: [
    // 沉浸阅读：首屏前就把上次的状态贴到 <html> 上，避免刷新时先闪一下
    // 导航栏/侧边栏（LayoutToggle.vue 负责按钮与切换）。
    [
      'script',
      {},
      `try{if(window.innerWidth>=960&&localStorage.getItem('hanphone-layout-hidden')==='true'){document.documentElement.classList.add('layout-hidden')}}catch(e){}`,
    ],
    // 域名重定向：www.hanphone.top → hanphone.cn
    [
      'script',
      {},
      `(function(){if(window.location.hostname!=="www.hanphone.top")return;var r,path=window.location.pathname,search=window.location.search,hash=window.location.hash,rules=[{from:"/tool",to:"/tools"},{from:"/tools",to:"/tools"},{from:"/game",to:"/games"},{from:"/games",to:"/games"},{from:"/play",to:"/play"}];for(var i=0;i<rules.length;i++){r=rules[i];if(path===r.from||path.indexOf(r.from+"/")===0){window.location.replace("https://hanphone.cn"+r.to+path.slice(r.from.length)+search+hash);return}}})();`,
    ],
    ['meta', { name: 'robots', content: 'all' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    // iOS 添加到主屏幕时用的名字（插件不会生成这条）
    [
      'meta',
      { name: 'apple-mobile-web-app-title', content: '寒枫的开荒地' },
    ],
    ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
    // 冷启动时应用外壳（2.3MB）还没执行完，此刻点站内链接，浏览器会做
    // **整页导航**：目标页 HTML 走 NetworkFirst，等于再等一次网络 + 再解析
    // 一遍外壳。这就是「刚打开 PWA 时点哪都慢、过一会儿正常」里最刺眼的
    // 一段。这里把 `dataset.appReady` 之前的站内点击先扣下，等 client.ts
    // 在 `router.isReady()` 之后取回走 SPA；应用始终没起来时 2.5 秒后按
    // 原地址整页跳转，不改变「JS 坏了也能点」。
    [
      'script',
      {},
      `(function(){var pending=null,timer=0;window.__hanphoneTakePendingNav=function(){var h=pending;pending=null;clearTimeout(timer);return h};document.addEventListener('click',function(e){if(document.documentElement.dataset.appReady==='1')return;if(e.defaultPrevented||e.button!==0)return;if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;if(a.target&&a.target!=='_self')return;if(a.hasAttribute('download'))return;var h=a.getAttribute('href');if(!h||h.charAt(0)!=='/'||h.indexOf('//')===0)return;e.preventDefault();pending=h;clearTimeout(timer);timer=setTimeout(function(){if(pending===h){pending=null;location.assign(h)}},2500)},true)})();`,
    ],
    // 状态栏颜色：浅色白、深色黑。
    //
    // 不能写两条带 media 的 theme-color —— VuePress 的 head 去重按
    // `<meta name>` 判重，第二条会被直接丢掉（实测只剩 light 那条）。
    // 所以：保留一条静态 meta 作为无 JS 的兜底，下面这段首屏脚本按
    // 系统偏好先改一次，client.ts 再按站点实际主题（含手动切换）持续同步。
    ['meta', { name: 'theme-color', content: '#ffffff' }],
    [
      'script',
      {},
      `try{var m=document.querySelector('meta[name="theme-color"]');if(m&&window.matchMedia('(prefers-color-scheme: dark)').matches)m.setAttribute('content','#1b1b1f')}catch(e){}`,
    ],
  ],

  bundler: viteBundler({
    viteOptions: {
      // 客户端 + SSR 两份 Vite 构建默认并发；这个插件把编译阶段串行化，
      // 让构建内存峰值从「两份之和」降到「较大的一份」。见 plugins/build-memory.ts。
      plugins: [serializeViteBuildsPlugin(), searchDevWorkerMiddleware()],
      // Vite 8 的 oxc 默认保留 JSX，交给框架插件处理；站点里没有
      // @vitejs/plugin-react，这里显式打开 React 17+ 的 automatic runtime。
      oxc: {
        jsx: { runtime: 'automatic' },
      },
      build: {
        // Vite 的 dynamic-import-vars 插件会用**不支持 JSX** 的解析器
        // 去扫所有含 `import(` 的文件，`.tsx` 一律解析失败并中断构建。
        // 我们没有任何「变量路径」的动态导入，直接把它从扫描范围里排除。
        dynamicImportVarsOptions: {
          exclude: [/\.tsx?$/, /\.vue$/],
        },
      },
      resolve: {
        alias: {
          // 旧代码里大量 `@site/...` 导入，保持可用
          '@site': path.resolve(__dirname, '..'),
          // 交互组件是 React 写的，这里把它们的 Docusaurus 依赖指到替身，
          // 组件源码一行都不用改（见 src/vuepress/compat/）
          '@docusaurus/Link': path.resolve(__dirname, '../src/vuepress/compat/Link.tsx'),
          '@docusaurus/useBaseUrl': path.resolve(
            __dirname,
            '../src/vuepress/compat/useBaseUrl.ts',
          ),
          '@docusaurus/useGlobalData': path.resolve(
            __dirname,
            '../src/vuepress/compat/useGlobalData.ts',
          ),
          '@docusaurus/useDocusaurusContext': path.resolve(
            __dirname,
            '../src/vuepress/compat/useDocusaurusContext.ts',
          ),
          '@docusaurus/BrowserOnly': path.resolve(
            __dirname,
            '../src/vuepress/compat/BrowserOnly.tsx',
          ),
          '@docusaurus/ExecutionEnvironment': path.resolve(
            __dirname,
            '../src/vuepress/compat/ExecutionEnvironment.ts',
          ),
          '@docusaurus/theme-common/internal': path.resolve(
            __dirname,
            '../src/vuepress/compat/themeCommonInternal.ts',
          ),
          '@docusaurus/theme-common': path.resolve(
            __dirname,
            '../src/vuepress/compat/themeCommon.ts',
          ),
          '@theme/Heading': path.resolve(__dirname, '../src/vuepress/compat/Heading.tsx'),
          '@theme/Layout': path.resolve(__dirname, '../src/vuepress/compat/Layout.tsx'),
          // 归档条目页（/tag/<名>/、/category/<名>/）。主题的 CategoryPage 会在
          // 每一页最前面画一张**全站**清单，整页却没有标题（见组件文件头）。
          // 只在 `theme.ts` 的 `hopeTheme(..., { custom: true })` 开着时有效：
          // 那时客户端才从预打包的 bundle 换成带 `@theme-hope/...` 的源模块。
          // 别名本身更具体、排在主题前缀别名之前（vite 8.3.5 实测）。
          '@theme-hope/components/blog/CategoryPage': path.resolve(
            __dirname,
            'components/ArchiveTypePage.vue',
          ),
          // 题解页标题旁的「练习」小按钮：包一层主题 PageTitle，普通页面渲染保持不变
          '@theme-hope/components/base/PageTitle': path.resolve(
            __dirname,
            'components/PageTitle.ts',
          ),
        },
      },
    },
  }),

  theme,

  // 静态资源仍然放在仓库根目录的 static/（图片、Pyodide）
  public: path.resolve(__dirname, '../static'),

  pagePatterns: [
    'index.md',
    'settings.md',
    'docs/**/*.md',
    'code-training/docs/**/*.md',
    '!**/node_modules/**',
  ],

  plugins: [
    legacyPermalinks,
    markdownEnhancePlugin,
    trainingPlugin,
    practicePlugin,
    catalogsPlugin,
    taxonomyPlugin,
    pageUpdatedPlugin,
    // 搜索 worker 必须在 onGenerated 里先于 offline-package 写出，
    // 否则离线清单收集 assets 时看不到它（shared 脚本板块会漏搜索索引）
    searchIndexPlugin,
    offlinePackagePlugin,
    // 放最后：onGenerated 时打印整次构建的 RSS 峰值，供校准内存预算
    buildMemoryPlugin,
  ],

  shouldPrefetch: false,
  shouldPreload: false,
})
