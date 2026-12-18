import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/**
 * 全文搜索产物测试（跑在构建产物上）。
 *
 * 搜索 worker 是离线的原文子串检索：页面原文以 zlib + base64 内嵌在 worker 里，
 * 查询直接按 term 做连续子串匹配，不再经过中文分词器/二元组索引。这里钉住：
 *
 * 1. worker 是经典脚本，能按普通脚本解析；
 * 2. 原文子串精确匹配：「窗口函数」命中 SQL 速记/数据库理论，不会被拆成
 *    「窗口 + 函数」带出滑动窗口/CNN 等无关页；
 * 3. 精确结果不足时拆词兜底：「事务隔离级别」仍能找到数据库理论；
 * 4. 不存在的组合不硬兜底：「三阶段提交」返回空，而不是散落词命中的噪声；
 * 5. 正文、题解、标题排序、摘要高亮和路径都正常。
 *
 * `self` 是 worker 里唯一用到的宿主 API（`addEventListener`/`postMessage`），
 * 用 shim 在 Node 里就能按经典脚本真跑一遍产物里的代码。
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
  const file = fs
    .readdirSync(assetsDir)
    .find((name) => /^slimsearch\..*\.js$/.test(name))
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
      onMessage!({
        data: {
          type: 'search',
          id: 1,
          query,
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

  check('原文精确匹配：窗口函数不再散成 窗口 + 函数', () => {
    const results = worker.search('窗口函数')
    const titles = results.map((item) => item.title)
    assert.ok(
      titles.some((title) => title.includes('SQL 速记')),
      `「窗口函数」没有命中 SQL 速记；实际：${titles.join('、')}`,
    )
    assert.ok(
      titles.some((title) => title.includes('数据库理论')),
      `「窗口函数」没有命中 数据库理论；实际：${titles.join('、')}`,
    )
    for (const noise of ['滑动窗口模式', 'CNN神经网络', '架构与任务链路', 'Python学习笔记']) {
      assert.ok(
        !titles.some((title) => title.includes(noise)),
        `「窗口函数」仍命中 ${noise}；实际：${titles.join('、')}`,
      )
    }
    assert.ok(results.length <= 5, `「窗口函数」返回过多噪声：${results.length} 条`)
  })

  check('碰撞词隔离：接口函数不会命中窗口函数文档', () => {
    const results = worker.search('接口函数')
    assert.ok(
      !results.some((item) => item.title.includes('SQL 速记')),
      `「接口函数」误命中 SQL 速记；实际：${results.map((i) => i.title).join('、')}`,
    )
    for (const item of results) {
      const matched = item.contents.some((content) =>
        content.display.some((display) => display.highlights.length >= 2),
      )
      assert.ok(matched, `「接口函数」的 ${item.title} 没有原文命中高亮`)
    }
  })

  check('短词精度：可重复读命中数据库理论且不散命中无关页', () => {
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

  check('兜底召回：事务隔离级别仍命中数据库理论', () => {
    const results = worker.search('事务隔离级别')
    assert.ok(
      results.some((item) => item.title.includes('数据库理论')),
      `「事务隔离级别」没有命中「数据库理论」；实际：${results
        .map((item) => item.title)
        .slice(0, 6)
        .join('、')}`,
    )
  })

  check('精确命中少也不硬兜底：三阶段提交只返回原文页', () => {
    const results = worker.search('三阶段提交')
    const titles = results.map((item) => item.title)
    assert.ok(
      titles.some((title) => title.includes('数据库系统设计')),
      `「三阶段提交」没有命中数据库系统设计；实际：${titles.join('、')}`,
    )
    for (const noise of ['多云成本分摊', '文档摄取', '检索与问答']) {
      assert.ok(
        !titles.some((title) => title.includes(noise)),
        `「三阶段提交」把散落词当相关页带出 ${noise}；实际：${titles.join('、')}`,
      )
    }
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

  check('混合查询：量化交易 RSI 命中对应文章', () => {
    const results = worker.search('量化交易 RSI')
    assert.ok(
      results.some((item) => item.title.includes('Python 量化交易')),
      `「量化交易 RSI」没有命中 Python 量化交易；实际：${results
        .map((item) => item.title)
        .slice(0, 5)
        .join('、')}`,
    )
  })

  check('标题排序：动态规划标题页排第一', () => {
    const results = worker.search('动态规划')
    assert.ok(results.length > 0, '「动态规划」一个结果都没有')
    assert.equal(
      results[0]?.title,
      '动态规划',
      `「动态规划」Top1 不是标题页；实际：${results[0]?.title}`,
    )
  })

  check('标题排序：滑动窗口命中滑动窗口模式', () => {
    const results = worker.search('滑动窗口')
    assert.ok(
      results.some((item) => item.title.includes('滑动窗口模式')),
      `「滑动窗口」没有命中滑动窗口模式；实际：${results
        .map((item) => item.title)
        .slice(0, 5)
        .join('、')}`,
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

  check('小节结果带 anchor，且构建 HTML 里存在对应 id', () => {
    const results = worker.search('窗口函数')
    const hit = results.find((item) => item.title.includes('SQL 速记'))
    assert.ok(hit, '「窗口函数」没有命中 SQL 速记')
    const anchored = hit!.contents.find(
      (item) =>
        item.anchor &&
        (item.anchor.includes('窗口函数') ||
          item.header?.includes('窗口函数') ||
          item.display.some((display) => display.text.includes('窗口函数'))),
    )
    assert.ok(
      anchored,
      `SQL 速记 的结果没有窗口函数小节 anchor：${JSON.stringify(hit!.contents)}`,
    )
    assert.ok(
      anchored!.anchor!.includes('窗口函数'),
      `anchor 不是窗口函数小节：${anchored!.anchor}`,
    )
    const hasHeaderOrHeading = hit!.contents.some(
      (item) =>
        item.anchor === anchored!.anchor &&
        (item.header?.includes('窗口函数') ||
          item.type === 'heading'),
    )
    assert.ok(
      hasHeaderOrHeading,
      `窗口函数小节没有 header/heading：${JSON.stringify(hit!.contents)}`,
    )
    const htmlPath = path.join(dist, decodeURIComponent(hit!.path))
    const html = fs.readFileSync(htmlPath, 'utf8')
    assert.ok(
      html.includes(`id="${anchored!.anchor}"`),
      `构建 HTML 里找不到 id="${anchored!.anchor}"`,
    )
  })

  check('摘要高亮带路径并可按路径跳转', () => {
    const results = worker.search('窗口函数')
    const hit = results.find((item) => item.title.includes('SQL 速记'))
    assert.ok(hit?.path.endsWith('.html'), '结果 path 不是页面地址')
    const marked = hit!.contents.some((item) =>
      item.display.some((content) => content.highlights.length >= 2),
    )
    assert.ok(marked, '命中的摘要没有任何高亮区间')
    assert.ok(
      hit!.contents.some((item) =>
        item.display.some((content) =>
          content.text.includes('窗口函数'),
        ),
      ),
      '摘要里没有出现完整的「窗口函数」',
    )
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
