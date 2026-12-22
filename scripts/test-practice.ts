import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  buildPracticeSpecs,
  practicePathMap,
  extractProblemStatement,
  renderPracticeContent,
} from '../.vuepress/practice-data'
import { trainingData } from '../.vuepress/data/training-data'


function specsHaveOutline(): boolean {
  const root = path.join(process.cwd(), 'code-training/docs/problems')
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) return walk(full)
      return entry.name.endsWith('.md') ? [full] : []
    })
  return walk(root).some((file) =>
    /^##\s+思路概要\s*$/m.test(fs.readFileSync(file, 'utf8')),
  )
}

const sourceDir = process.cwd()
const data = trainingData(sourceDir)

// 1. 题面切分：只取 H1 之后、`## 解题思路` 之前的内容
const statement = extractProblemStatement(
  [
    '# 标题',
    '',
    '## 题目描述',
    '',
    '题面内容',
    '',
    '## 解题思路',
    '',
    '这里是完整解法。',
  ].join('\n'),
)
assert(statement, '应能切出题面')
assert(statement.includes('题面内容'))
assert(!statement.includes('完整解法'), '题面不能包含解题思路')
assert(extractProblemStatement('# 标题\n\n## 题目描述\n\n没有分界') === null)

// 2. 题解里不应再有 `## 思路概要`
assert(
  !specsHaveOutline(),
  '题解文档中不应残留 `## 思路概要`',
)

// 3. 覆盖全部带 Python 完整实现的题解，不再有试点名单
const specs = buildPracticeSpecs(sourceDir)
const eligibleCount = Object.keys(data.pySamples).length
assert.equal(
  specs.length,
  eligibleCount,
  '所有带 Python 完整实现的题解都应生成练习页',
)
assert(specs.length > 300, '应覆盖全部题解而不是试点名单')
assert.equal(new Set(specs.map((s) => s.practicePath)).size, specs.length, '练习地址不能重复')

const byId = new Map(specs.map((s) => [s.docId, s]))
const kindOf = (id: string) => byId.get(id)?.kind
assert.equal(kindOf('problems/leetcode/0001_two_sum.md'), 'call')
assert.equal(kindOf('problems/leetcode/0146_lru_cache.md'), 'design')
assert.equal(kindOf('problems/leetcode/0208_implement_trie_prefix_tree.md'), 'design')
assert.equal(kindOf('problems/leetcode/0295_find_median_from_data_stream.md'), 'design')
assert.equal(kindOf('problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md'), 'stdin')
assert.equal(kindOf('problems/nowcoder/华为机试/HJ24.合唱队.md'), 'stdin')
// 样例形态特殊的环形链表题没有自带样例，仍应拿到可手填参数的调用型骨架
assert.equal(kindOf('problems/leetcode/0141_linked_list_cycle.md'), 'call')
assert.equal(
  (byId.get('problems/leetcode/0141_linked_list_cycle.md')?.samples as {
    samples: unknown[]
  }).samples.length,
  0,
)

for (const spec of specs) {
  const py = data.pySamples[spec.docId]
  assert(py, `${spec.docId} 应能找到样例`)

  // 练习页正文里绝不能出现题解正文或完整代码
  assert(!spec.statement.includes('## 解题思路'), `${spec.docId} 题面不应包含解题思路`)
  assert(!spec.statement.includes('## 完整代码实现'), `${spec.docId} 题面不应包含完整代码小节`)
  assert(!spec.statement.includes(py.code.trim()), `${spec.docId} 题面不应包含完整代码正文`)
  assert(!spec.starter.includes(py.code.trim()), `${spec.docId} 初始模板不能复制解法`)
  assert(spec.starter.includes('pass'), `${spec.docId} 初始模板只保留骨架`)
  // 用与插件相同的渲染入口验证生成的页面内容（这里用恒等渲染器即可：
  // 重点在 base64 里的 HTML 来源只有题面与概要，没有完整代码）
  const rendered = renderPracticeContent(spec, (source) => source)
  assert(rendered.includes('<PracticePage'), `${spec.docId} 应挂 PracticePage`)
  const htmlOf = (attr: string): string => {
    const m = new RegExp(`${attr}="([^"]*)"`).exec(rendered)
    assert(m, `${spec.docId} 缺少 ${attr}`)
    return Buffer.from(m[1], 'base64').toString('utf8')
  }
  const problemHtml = htmlOf('problem-html-b64')
  assert.equal(problemHtml, spec.statement)
  assert(!problemHtml.includes(py.code.trim()), `${spec.docId} 页面题面不能带解法`)
  assert(!rendered.includes('outline-html-b64'), `${spec.docId} 不应再传思路概要`)
  assert(!rendered.includes('practice-outline'), `${spec.docId} 不应再渲染概要块`)

  // 入口与样例只带一种，避免误用
  const counts = spec.samples as unknown as {
    samples: unknown[]
    stdinSamples: unknown[]
    designSamples: unknown[]
  }
  if (spec.kind === 'call') {
    assert.equal(counts.stdinSamples.length, 0, `${spec.docId} 不应带 stdin 样例`)
    assert.equal(counts.designSamples.length, 0, `${spec.docId} 不应带设计样例`)
    assert(rendered.includes('kind="call"'))
  } else if (spec.kind === 'design') {
    assert.equal(counts.samples.length, 0)
    assert.equal(counts.stdinSamples.length, 0)
    assert(counts.designSamples.length > 0)
    assert(rendered.includes('kind="design"'))
  } else {
    assert.equal(counts.samples.length, 0)
    assert.equal(counts.designSamples.length, 0)
    assert(counts.stdinSamples.length > 0)
    assert(rendered.includes('kind="stdin"'))
  }

  // 返回链接指向题解页
  assert(spec.solutionPath.startsWith('/code-training/problems/'))
  assert.equal(
    spec.practicePath,
    spec.solutionPath.replace('/code-training/problems/', '/code-training/practice/'),
  )
  assert(spec.practicePath.endsWith('.html'))
}

// 4. 入口按钮映射与生成 URL 一致
const map = practicePathMap(sourceDir)
assert.equal(Object.keys(map).length, specs.length)
for (const spec of specs) assert.equal(map[spec.docId], spec.practicePath)

// 5. 初始模板保留入口签名；力扣节点类由模板补齐，避免 NameError
assert(
  byId
    .get('problems/leetcode/0001_two_sum.md')
    ?.starter.includes('def twoSum(self, nums: List[int], target: int) -> List[int]:'),
)
assert(byId.get('problems/leetcode/0146_lru_cache.md')?.starter.includes('class LRUCache:'))
assert(
  byId
    .get('problems/leetcode/0146_lru_cache.md')
    ?.starter.includes('def put(self, key: int, value: int) -> None:'),
)
assert(byId.get('problems/leetcode/0295_find_median_from_data_stream.md')?.starter.includes('class MedianFinder:'))
assert(byId.get('problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md')?.starter.includes('def solve():'))
assert(!byId.get('problems/leetcode/0146_lru_cache.md')?.starter.includes('def get_node'))
for (const [id, helper] of [
  ['problems/leetcode/0002_add_two_numbers.md', 'ListNode'],
  ['problems/leetcode/0101_symmetric_tree.md', 'TreeNode'],
  ['problems/leetcode/0138_copy_list_with_random_pointer.md', 'Node'],
] as const) {
  assert(
    byId.get(id)?.starter.includes(`class ${helper}:`),
    `${id} 的初始模板应包含 ${helper} 定义`,
  )
}

console.log(`✔ test:practice 通过（${specs.length} 道全部生成，无思路概要）`)
