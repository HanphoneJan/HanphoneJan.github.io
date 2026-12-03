import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/**
 * 归档条目页（`/tag/<名>/`、`/category/<名>/`）的口径测试。
 *
 * 这几页由主题的 `CategoryPage` 渲染，`config.ts` 用 vite alias 把它换成了
 * `.vuepress/components/ArchiveTypePage.vue`。换与不换**构建都不会失败**，
 * 所以只能在产物上钉住：
 *
 * 1. **条目页有标题。** 主题原来整页没有 h1，读者在 225 颗标签里看不出自己
 *    在看哪一个 —— 唯一线索是当前那颗 chip 的 `scale(1.05)`。标题丢了，
 *    页面照样能看，只是又退回到「不知道在哪」。
 * 2. **全站清单只在索引页。** 条目页头顶那张表是 225 个标签（桌面 973px、
 *    手机 1956px），第一篇文章被挤到视口外。它要是哪天爬回条目页，
 *    页面上看不出任何报错。
 * 3. **文章列表还在。** 标题和清单是同一个组件的输出，改坏的时候很容易
 *    连列表一起丢掉 —— 那才是真正的空页。
 *
 * 运行：`pnpm test:archive`（先 `pnpm build`；没有 dist 时只打一行跳过）
 */

let passed = 0

function check(name: string, run: () => void): void {
  run()
  passed++
  console.log(`  ✔ ${name}`)
}

const dist = path.resolve(process.cwd(), '.vuepress/dist')

/** 读 `<dist>/<dir>/index.html`，目录页不是 `.html` 形式 */
function readPage(...parts: string[]): string | null {
  const file = path.join(dist, ...parts, 'index.html')
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
}

function h1List(html: string): string[] {
  return [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((match) =>
    match[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

function titleOf(html: string): string {
  return html.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? ''
}

/** `dist/<sub>/` 下带 index.html 的子目录名（索引页自己的 index.html 不算） */
function entryDirs(sub: string): string[] {
  const dir = path.join(dist, sub)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        fs.existsSync(path.join(dir, entry.name, 'index.html')),
    )
    .map((entry) => entry.name)
}

if (!fs.existsSync(path.join(dist, 'tag'))) {
  console.log('  ○ 没有 .vuepress/dist，跳过产物校验（先 pnpm build）')
} else {
  for (const [sub, kind, label, minCount] of [
    ['tag', 'tag', '标签', 200],
    ['category', 'category', '分类', 20],
  ] as const) {
    check(`${label}条目页：每页都有标题，且标题就是这一项的名字`, () => {
      const dirs = entryDirs(sub)
      assert.ok(
        dirs.length >= minCount,
        `/ ${sub}/ 下只找到 ${dirs.length} 个条目页`,
      )

      const bad: string[] = []
      for (const dir of dirs) {
        const html = readPage(sub, dir) ?? ''
        const h1 = h1List(html)
        const title = titleOf(html)
        // 目录名是 sanitizeFileName 之后的（`AdamW` → `adamw`、`0/1背包` → `01背包`），
        // 跟真实名字对不上，所以拿**同一页的 <title>** 交叉校验：
        // 主题给条目页写的标题是「标签: 动态规划 | 站点名」。
        if (h1.length !== 1 || !h1[0] || !title.includes(h1[0])) {
          bad.push(`${dir}：h1 = ${JSON.stringify(h1)}，title = ${JSON.stringify(title)}`)
        }
      }
      assert.deepEqual(
        bad.slice(0, 5),
        [],
        `${bad.length}/${dirs.length} 页的标题不对 —— alias 没顶掉主题的 CategoryPage？`,
      )
    })

    check(`${label}条目页：不再带全站清单，文章列表还在`, () => {
      const bad: string[] = []
      for (const dir of entryDirs(sub)) {
        const html = readPage(sub, dir) ?? ''
        const name = decodeURIComponent(dir)
        if (html.includes('vp-tag-list') || html.includes('vp-category-list')) {
          bad.push(`${name}：又渲染了全站清单`)
        } else if (!html.includes('id="article-list"')) {
          bad.push(`${name}：没有文章列表`)
        }
      }
      assert.deepEqual(bad.slice(0, 5), [], `${bad.length} 页有问题`)
    })
  }

  check('标签索引页：清单还在，且没有文章列表', () => {
    const html = readPage('tag')
    assert.ok(html, '/tag/ 不存在')
    assert.ok(html!.includes('vp-tag-list'), '/tag/ 没有标签清单')
    assert.ok(
      !html!.includes('id="article-list"'),
      '/tag/ 不该有文章列表（它只列全站标签）',
    )
    assert.deepEqual(h1List(html!), ['标签'])
  })

  check('分类索引页：清单还在，且没有文章列表', () => {
    const html = readPage('category')
    assert.ok(html, '/category/ 不存在')
    assert.ok(html!.includes('vp-category-list'), '/category/ 没有分类清单')
    assert.ok(
      !html!.includes('id="article-list"'),
      '/category/ 不该有文章列表（它只列全站分类）',
    )
    assert.deepEqual(h1List(html!), ['分类'])
  })

  check('右栏信息面板还在', () => {
    const first = entryDirs('tag')[0]
    const html = (first ? readPage('tag', first) : null) ?? ''
    assert.ok(html.includes('vp-blog-info-wrapper'), '右栏信息面板不见了')
  })
}

console.log(`\n归档页口径：${passed} 项通过`)
