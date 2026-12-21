import assert from 'node:assert/strict'
import path from 'node:path'
import {
  PRACTICE_DOC_IDS,
  buildPracticeSpecs,
  practicePathMap,
  renderPracticeContent,
  splitProblemAndOutline,
} from '../.vuepress/practice-data'
import { trainingData } from '../.vuepress/data/training-data'

const sourceDir = process.cwd()

// 1. 题面与思路概要的分界：思路概要在前时，题面必须从它之前截断
const withOutline = splitProblemAndOutline(
  [
    '# 标题',
    '',
    '## 题目描述',
    '',
    '题面内容',
    '',
    '## 思路概要',
    '',
    '只看方向，不写解法。',
    '',
    '## 解题思路',
    '',
    '这里是完整解法。',
  ].join('\n'),
)
assert(withOutline, '应能切出题面')
assert(!withOutline.statement.includes('只看方向'), '题面不能包含思路概要')
assert(withOutline.outline === '只看方向，不写解法。', '应单独抽出思路概要')
assert(!withOutline.statement.includes('完整解法'), '题面不能包含解题思路')

// 2. 没有思路概要时 outline 为 null，题面照常到解题思路为止
const noOutline = splitProblemAndOutline(
  '# 标题\n\n## 题目描述\n\n题面\n\n## 解题思路\n\n解法\n',
)
assert(noOutline && noOutline.outline === null, '没有思路概要时应返回 null')

// 3. 10 道试点的结构
const specs = buildPracticeSpecs(sourceDir)
assert.equal(specs.length, 10, '试点应生成 10 个练习页')
assert.deepEqual(
  specs.map((s) => s.docId),
  [...PRACTICE_DOC_IDS],
  '试点顺序与名单一致',
)
assert.equal(new Set(specs.map((s) => s.practicePath)).size, 10, '练习地址不能重复')

const outlineIds = new Set(specs.filter((s) => s.outline).map((s) => s.docId))
assert.equal(outlineIds.size, 8, '8 道应有思路概要')
assert(!outlineIds.has('problems/leetcode/0020_valid_parentheses.md'))
assert(!outlineIds.has('problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md'))

const byId = new Map(specs.map((s) => [s.docId, s]))
const kindOf = (id: string) => byId.get(id)?.kind
assert.equal(kindOf('problems/leetcode/0001_two_sum.md'), 'call')
assert.equal(kindOf('problems/leetcode/0146_lru_cache.md'), 'design')
assert.equal(kindOf('problems/leetcode/0208_implement_trie_prefix_tree.md'), 'design')
assert.equal(kindOf('problems/leetcode/0295_find_median_from_data_stream.md'), 'design')
assert.equal(kindOf('problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md'), 'stdin')
assert.equal(kindOf('problems/nowcoder/华为机试/HJ24.合唱队.md'), 'stdin')

const data = trainingData(sourceDir)
for (const spec of specs) {
  const py = data.pySamples[spec.docId]
  assert(py, `${spec.docId} 应能找到样例`)

  // 练习页正文里绝不能出现题解正文或完整代码
  assert(!spec.statement.includes('## 解题思路'), `${spec.docId} 题面不应包含解题思路`)
  assert(!spec.statement.includes('## 完整代码实现'), `${spec.docId} 题面不应包含完整代码小节`)
  assert(!spec.statement.includes(py.code.trim()), `${spec.docId} 题面不应包含完整代码正文`)
  assert(!spec.starter.includes(py.code.trim()), `${spec.docId} 初始模板不能复制解法`)
  assert(spec.starter.includes('pass'), `${spec.docId} 初始模板只保留骨架`)
  if (spec.outline) {
    assert(!spec.statement.includes(spec.outline), `${spec.docId} 题面不应吞进思路概要`)
  }

  // 用与插件相同的渲染入口验证生成的页面内容（这里用恒等渲染器即可：
  // 重点在 base64 里的 HTML 来源只有题面与概要，没有完整代码）
  const rendered = renderPracticeContent(spec, (source) => source)
  assert(rendered.includes('<PracticePage'), `${spec.docId} 应挂 PracticePage`)
  assert(!rendered.includes('PracticePanelMount'))
  const htmlOf = (attr: string): string => {
    const m = new RegExp(`${attr}="([^"]*)"`).exec(rendered)
    assert(m, `${spec.docId} 缺少 ${attr}`)
    return Buffer.from(m[1], 'base64').toString('utf8')
  }
  const problemHtml = htmlOf('problem-html-b64')
  const outlineHtml = htmlOf('outline-html-b64')
  assert.equal(problemHtml, spec.statement)
  assert.equal(outlineHtml, spec.outline ?? '')
  assert(!problemHtml.includes(py.code.trim()), `${spec.docId} 页面题面不能带解法`)
  assert(!outlineHtml.includes(py.code.trim()), `${spec.docId} 页面概要不能带解法`)

  // 入口与样例只带一种，避免误用
  const counts = spec.samples as {
    samples: unknown[]
    stdinSamples: unknown[]
    designSamples: unknown[]
  }
  if (spec.kind === 'call') {
    assert.deepEqual(Object.keys(spec.samples).filter((k) => (counts as unknown as Record<string, unknown[]>)[k].length > 0), ['samples'])
    assert(counts.samples.length > 0)
    assert(rendered.includes('kind="call"'))
  } else if (spec.kind === 'design') {
    assert.deepEqual(
      Object.keys(spec.samples).filter((k) => (counts as unknown as Record<string, unknown[]>)[k].length > 0),
      ['designSamples'],
    )
    assert(counts.designSamples.length > 0)
    assert(rendered.includes('kind="design"'))
  } else {
    assert.deepEqual(
      Object.keys(spec.samples).filter((k) => (counts as unknown as Record<string, unknown[]>)[k].length > 0),
      ['stdinSamples'],
    )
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

// 4. 入口链接映射与生成 URL 一致
const map = practicePathMap(sourceDir)
for (const spec of specs) assert.equal(map[spec.docId], spec.practicePath)

// 5. 初始模板保留入口签名
assert(byId.get('problems/leetcode/0001_two_sum.md')?.starter.includes('def twoSum(self, nums: List[int], target: int) -> List[int]:'))
assert(byId.get('problems/leetcode/0146_lru_cache.md')?.starter.includes('class LRUCache:'))
assert(byId.get('problems/leetcode/0146_lru_cache.md')?.starter.includes('def put(self, key: int, value: int) -> None:'))
assert(byId.get('problems/leetcode/0295_find_median_from_data_stream.md')?.starter.includes('class MedianFinder:'))
assert(byId.get('problems/nowcoder/华为机试/HJ1.字符串最后一个单词的长度.md')?.starter.includes('def solve():'))
assert(!byId.get('problems/leetcode/0146_lru_cache.md')?.starter.includes('def get_node'))

console.log(`✔ test:practice 通过（${specs.length} 道试点，8 道带思路概要）`)
