import type { Markdown } from 'vuepress/markdown'
import {
  imageInfo,
  noteRemoteImage,
  noteUsedImage,
  versionedImageSrc,
} from '../static-images.js'

const LOCAL_PREFIX = /^\/(?:img|diagrams)\//
const REMOTE = /^(?:https?:)?\/\//i

/**
 * **能预缓存**的外链图：对方必须发 CORS 头，否则 `fetch` 只会抛
 * `TypeError: Failed to fetch`（`<img>` 不受影响，但离线包存不下来）。
 *
 * 目前只有两个：自己的图床 `file.hanphone.cn`（代理带 `ACAO: *`）和 GitHub raw。
 * 其余外链（`latex.csdn.net` 的公式图、`runoob.com` 的速查表）实测都不发
 * CORS 头，进清单只会在设置页里变成几条永远失败的条目 —— 所以只登记这两个
 * 域名，`REMOTE` 仍然负责给所有外链补 `loading="lazy"`。
 */
const CACHEABLE_REMOTE =
  /^https?:\/\/(?:www\.)?(?:file\.hanphone\.cn|raw\.githubusercontent\.com)\//i
const FILE_REMOTE = /^https?:\/\/(?:www\.)?file\.hanphone\.cn\//i

/**
 * 文档站图床缓存版本号。
 *
 * file.hanphone.cn 的本地镜像补上 `Access-Control-Allow-Origin: *` 之前，
 * Cloudflare 边缘缓存过一批不带 CORS 头的响应；即使源站已经修复，旧缓存
 * 在 TTL/回源 304 期间仍会继续返回旧头。给外链图 URL 追加版本参数可以立刻
 * 命中新的缓存键，等旧缓存自然过期后也不会产生副作用。
 */
const FILE_REMOTE_VERSION = '2'

function versionFileRemote(src: string): string {
  if (!FILE_REMOTE.test(src)) return src
  const hashIndex = src.indexOf('#')
  const base = hashIndex >= 0 ? src.slice(0, hashIndex) : src
  const hash = hashIndex >= 0 ? src.slice(hashIndex) : ''
  const sep = base.includes('?') ? '&' : '?'
  return `${base}${sep}v=${FILE_REMOTE_VERSION}${hash}`
}

/**
 * 正文里 `<img>` 的两处加工：
 *
 * 1. **版本 + 尺寸（本地图）**。`static/` 下的图文件名固定，而 Workbox 的
 *    图片路由是 `CacheFirst`（90 天）。挂了 `?v=<内容哈希>` 之后新图就是新
 *    URL，旧缓存自然不再命中；`width`/`height` 让浏览器在下载完成前按真实
 *    比例占位，滚到图时不会整页跳（CLS）。配合 `index.scss` 的
 *    `img[width][height] { height: auto }`，窄屏下仍按 `max-width: 100%` 缩。
 * 2. **懒加载（外链图）**。仓库里没有那些文件（`file.hanphone.cn` 上的 500 多张），
 *    构建期算不出哈希也拿不到尺寸，但至少可以给它们 `loading="lazy"` ——
 *    否则编译原理那种一页 40 多张图的文档会一次性把它们全排进加载队列。
 *
 * 两种写法都要管：markdown 的 `![]()` 是 image token，笔记里大量 `<img />`
 * 是 html_inline token（`escape-stray-html` 放行后仍是原样字符串）。
 */
export function imageTagsPlugin(md: Markdown): void {
  md.core.ruler.push('image-tags', (state) => {
    for (const token of state.tokens) {
      // 独占一行的 `<img ... />` 被 markdown-it 切成 html_block（不是 inline
      // 里的 html_inline）—— 笔记里那些导入的图大多长这样，必须一起管。
      if (token.type === 'html_block' && /<img\b/i.test(token.content)) {
        token.content = rewriteHtmlImg(token.content)
        continue
      }
      if (token.type !== 'inline' || !token.children) continue
      for (const child of token.children) {
        if (child.type === 'image') {
          const src = child.attrGet('src')
          if (!src) continue
          if (LOCAL_PREFIX.test(src)) {
            const info = imageInfo(src)
            if (!info) continue
            noteUsedImage(src, info)
            child.attrSet('src', versionedImageSrc(src))
            if (info.width && info.height) {
              child.attrSet('width', String(info.width))
              child.attrSet('height', String(info.height))
            }
            child.attrSet('decoding', 'async')
          } else if (REMOTE.test(src)) {
            child.attrSet('loading', 'lazy')
            child.attrSet('decoding', 'async')
            const versioned = versionFileRemote(src)
            if (versioned !== src) child.attrSet('src', versioned)
            if (CACHEABLE_REMOTE.test(versioned)) noteRemoteImage(versioned)
          }
        } else if (child.type === 'html_inline' && /<img\b/i.test(child.content)) {
          child.content = rewriteHtmlImg(child.content)
        }
      }
    }
  })
}

/**
 * 处理正文里手写的 `<img ... />`（笔记从别处导入，原样保留着）。
 *
 * 只做两件不会改变排版的事：补 `loading="lazy"` / `decoding="async"`；
 * src 指向本地静态图时挂版本号并登记进离线包清单。
 * **不试图解析属性边界之外的 HTML** —— 正则只吃 `<img ...>` 这一段。
 */
function rewriteHtmlImg(html: string): string {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = /\bsrc\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? ''
    let out = tag
    if (LOCAL_PREFIX.test(src)) {
      const info = imageInfo(src)
      if (info) {
        noteUsedImage(src, info)
        out = out.replace(/(\bsrc\s*=\s*")[^"]*(")/i, `$1${versionedImageSrc(src)}$2`)
        if (info.width && info.height && !/\bwidth\s*=/.test(out)) {
          out = out.replace(/<img\b/i, `<img width="${info.width}" height="${info.height}"`)
        }
      }
    }
    const versionedSrc = versionFileRemote(src)
    if (versionedSrc !== src) {
      out = out.replace(/(\bsrc\s*=\s*")[^"]*(")/i, `$1${versionedSrc}$2`)
    }
    if (CACHEABLE_REMOTE.test(versionedSrc)) noteRemoteImage(versionedSrc)
    if (!/\bloading\s*=/i.test(out)) out = out.replace(/<img\b/i, '<img loading="lazy"')
    if (!/\bdecoding\s*=/i.test(out)) out = out.replace(/<img\b/i, '<img decoding="async"')
    return out
  })
}
