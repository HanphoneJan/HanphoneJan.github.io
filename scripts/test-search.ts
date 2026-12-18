import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { splitSearchQuery, tokenizeSearchText } from '../.vuepress/search-tokenize'

/**
 * 全文搜索产物测试（跑在构建产物上）。
 *
 * 这里钉几件**错了不会让构建失败**的事：
 *
 * 1. **worker 是经典脚本。** 客户端用 `new Worker(url)` 加载，不传
 *    `{type: 'module'}`，所以生产产物必须能被普通脚本解析。
 * 2. **MiniSearch 索引真的能用。** 搜「页缓存」必须命中「数据库理论」的正文，
 *    说明构建期生成的页面级索引、编码/解码、worker 查询链路都通了。
 * 3. **标题与小节标题仍能搜。** 标题、正文里的词都要命中。
 * 4. **中文二元组口径两边一致。** 索引侧 `tokenizeSearchText` 与查询侧
 *    `splitSearchQuery` 同时决定能否命中；短词按二元组、长词按词。
 * 5. **页面级 AND。** 查询词分散在页面不同小节时也要命中（如
 *    `量化交易 RSI`：量化交易在标题/正文，RSI 在另一小节），这是迁移到
 *    整页 MiniSearch 文档的核心收益。
 * 6. **标题排序**：查询「动态规划」「滑动窗口」时标题页至少出现在结果里
 *    （worker 侧排序；客户端还会做精确标题重排）。
 *
 * `self` 是 worker 里唯一用到的宿主 API（`addEventListener` /
 * `postMessage`），用 shim 在 Node 里就能真跑一遍：索引在 worker 文件里是
 * fflate zlib + base64 内嵌的 MiniSearch JSON，解析、查询、摘要都走产物里
 * 那份代码。
 *
 * 运行：`pnpm test:search`（先 `pnpm build`）
 */

let passed = 0

function check(name: string, run: () => void): void {
  run()
  passed++
  console.log(`  ✔ ${name}`)
}

const dist = path.resolve(process.cwd(), '.vuepress/dist')
const assetsDir = path.join(dist, 'assets')

const workerFile = (): string | null => {
  if (!fs.existsSync(assetsDir)) return null
  const file = fs.readdirSync(assetsDir).find((name) => /^slimsearch\..*\.js$/.test(name))
  return file ? path.join(assetsDir, file) : null
}

interface ResultContent {
  type: string
  path: string
  anchor?: string
  header?: string
  display: Array<{text: string; highlights: number[]}>
}

interface SearchResult {
  title: string
  path: string
  contents: ResultContent[]
}

/** 在 Node 里按经典脚本跑 worker，返回一个同步的 `search` */
function openWorker(src: string): {search: (query: string) => SearchResult[]} {
  let onMessage: ((event: {data: unknown}) => void) | null = null
  const posted: unknown[] = []

  const self = {
    addEventListener: (type: string, callback: (event: {data: unknown}) => void) => {
      if (type === 'message') onMessage = callback
    },
    postMessage: (message: unknown) => posted.push(message),
  }

  new Function('self', src)(self)
  assert.ok(onMessage, 'worker 没有注册 message 监听')

  return {
    search(query: string) {
      posted.length = 0
      const tokens = splitSearchQuery(query).filter(Boolean)
      // 与 SearchModalPanel 的请求同形：raw query 用于摘要短语，tokens 用于匹配
      onMessage!({
        data: {
          type: 'search',
          id: 1,
          query,
          tokens,
        },
      })
      const response = posted[0] as {
        type: string
        id: number
        results: SearchResult[]
        error?: string
      }
      assert.equal(response?.type, 'search', 'worker 回的不是 search 响应')
      assert.equal(response?.id, 1, 'worker 响应的请求 id 对不上')
      assert.equal(response?.error, undefined, `worker 返回错误：${response?.error}`)
      return response.results
    },
  }
}

const file = workerFile()

if (!file) {
  if (!fs.existsSync(assetsDir)) {
    console.log('  ○ 没有 .vuepress/dist，跳过产物校验（先 pnpm build）')
  } else {
    console.log('  ✖ dist/assets 里没有 slimsearch.<BUILD_ID>.js —— 搜索 worker 没生成')
    process.exitCode = 1
  }
} else {
  const src = fs.readFileSync(file, 'utf8')
  const worker = openWorker(src)

  check('worker 是经典脚本（不含 import/export 语法）', () => {
    assert.doesNotThrow(
      () => new Function(src),
      `${path.basename(file)} 解析失败：worker 必须能按经典脚本加载`,
    )
  })

  check('索引与查询同一套切词：短词二元组、长词按词/合并单字', () => {
    const indexed = tokenizeSearchText('可重复读')
    for (const token of ['可', '重复', '读', '可重', '复读']) {
      assert.ok(indexed.includes(token), `索引里缺少「${token}」：${indexed.join(' ')}`)
    }

    assert.deepEqual(splitSearchQuery('可重复读'), ['可重', '重复', '复读'])
    assert.deepEqual(splitSearchQuery('页缓存'), ['页缓', '缓存'])
    assert.deepEqual(splitSearchQuery('前缀和'), ['前缀', '缀和'])
    assert.deepEqual(splitSearchQuery('事务隔离级别'), ['事务', '隔离', '级别'])
    assert.deepEqual(splitSearchQuery('事务的隔离级别'), ['事务', '隔离', '级别'])
    assert.deepEqual(splitSearchQuery('锁的类型'), ['锁', '类型'])
    assert.deepEqual(splitSearchQuery('两阶段提交'), ['两阶', '阶段', '提交'])
    assert.deepEqual(splitSearchQuery('布隆过滤器'), ['布隆', '过滤', '滤器'])
  })

  check('短词精度：可重复读不再按单字散命中', () => {
    const results = worker.search('可重复读')
    const titles = results.map((item) => item.title)
    assert.ok(
      titles.some((title) => title.includes('数据库理论')),
      `「可重复读」没有命中「数据库理论」；实际：${titles.slice(0, 5).join('、')}`,
    )
    assert.ok(
      !titles.some((title) => title.includes('开发与兼容')),
      `「可重复读」仍命中「开发与兼容」；实际：${titles.slice(0, 8).join('、')}`,
    )
    assert.ok(
      !titles.some((title) => title.includes('ARM处理器')),
      `「可重复读」仍命中「ARM处理器」；实际：${titles.slice(0, 8).join('、')}`,
    )
  })

  check('长词召回：事务隔离级别仍命中数据库理论', () => {
    const results = worker.search('事务隔离级别')
    assert.ok(
      results.some((item) => item.title.includes('数据库理论')),
      `「事务隔离级别」没有命中「数据库理论」；实际：${results
        .map((item) => item.title)
        .slice(0, 5)
        .join('、')}`,
    )
  })

  check('正文可搜：只出现在段落里的词能命中', () => {
    const results = worker.search('页缓存')
    assert.ok(results.length > 0, '「页缓存」一个结果都没有 —— 正文没进索引')
    const hit = results.find((item) => item.title.includes('数据库理论'))
    assert.ok(
      hit,
      `「页缓存」没有命中「数据库理论」；实际命中：${results
        .map((item) => item.title)
        .slice(0, 5)
        .join('、')}`,
    )
    assert.ok(
      hit!.contents.some((item) => item.type === 'text'),
      '命中的是小节标题，不是正文（正文没有进索引？）',
    )
  })

  check('页面级 AND：跨小节词也能命中同一页', () => {
    const results = worker.search('量化交易 RSI')
    assert.ok(
      results.some((item) => item.title.includes('Python 量化交易')),
      `「量化交易 RSI」没有命中 Python 量化交易；实际：${results
        .map((item) => item.title)
        .slice(0, 5)
        .join('、')}`,
    )
  })

  check('标题排序：动态规划 / 滑动窗口标题页在结果里', () => {
    const dp = worker.search('动态规划')
    assert.ok(
      dp.some((item) => item.title === '动态规划'),
      `「动态规划」结果里没有标题页；实际：${dp.map((i) => i.title).slice(0, 5).join('、')}`,
    )
    const sw = worker.search('滑动窗口')
    assert.ok(
      sw.some((item) => item.title.includes('滑动窗口模式')),
      `「滑动窗口」结果里没有滑动窗口模式；实际：${sw.map((i) => i.title).slice(0, 5).join('、')}`,
    )
  })

  check('题解正文同样可搜', () => {
    // 「单调栈」只出现在题解正文里，标题是「84. 柱状图中最大的矩形」
    const results = worker.search('单调栈')
    assert.ok(
      results.some((item) => item.title.includes('柱状图中最大的矩形')),
      '「单调栈」没有命中「柱状图中最大的矩形」这一篇',
    )
  })

  check('标题检索没退化', () => {
    const results = worker.search('动态规划')
    assert.ok(results.length > 0, '「动态规划」一个结果都没有')
    assert.ok(
      results.some((item) => item.title === '动态规划'),
      '标题命中里没有「动态规划」这一页',
    )
  })

  check('摘要高亮带路径并可按路径跳转', () => {
    const results = worker.search('页缓存')
    const hit = results.find((item) => item.title === '数据库理论')
    assert.ok(hit?.path.endsWith('.html'), '结果 path 不是页面地址')
    const marked = hit!.contents.some((item) =>
      item.display.some((content) => content.highlights.length >= 2),
    )
    assert.ok(marked, '命中的摘要没有任何高亮区间')
  })

  check('正文词的判定前提：它不在任何标题里', () => {
    const md = fs.readFileSync(
      path.resolve(process.cwd(), 'docs/计算机基础/数据库理论.md'),
      'utf8',
    )
    const heading = md
      .split('\n')
      .filter((line) => /^#{1,6}\s/.test(line))
      .find((line) => line.includes('页缓存'))
    assert.equal(heading, undefined, '「页缓存」出现在标题里了，这条测试就不再证明正文可搜')
  })
}

if (passed > 0) console.log(`✔ test:search 通过（${passed} 项）`)
