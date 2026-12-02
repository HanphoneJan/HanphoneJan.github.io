import assert from 'node:assert/strict'
import {EditorState} from '@codemirror/state'
import {python} from '@codemirror/lang-python'
import {
  BUILTIN_NAMES,
  collectColorTokens,
  collectSyntaxDiagnostics,
} from '../src/components/training/pyrunner/syntax'
import {needsExternalSync} from '../src/components/training/pyrunner/snippet'

const stateOf = (doc: string) =>
  EditorState.create({doc, extensions: [python()]})

// ── 语法红线 ───────────────────────────────────────────────────────────────
const broken = [
  'def f(:',
  'x = (1 +\n',
  'x = "abc\n',
  'for i in range(10)\n    print(i)\n',
]

const good = [
  'class A:\n    def f(self):\n        return 1\n',
  'x = [1, 2, 3]\n',
  'from typing import List\n\ndef f(nums: List[int]) -> int:\n    return len(nums)\n',
]

for (const doc of broken) {
  const diagnostics = collectSyntaxDiagnostics(stateOf(doc))
  assert.ok(diagnostics.length > 0, `没有标出错误：${JSON.stringify(doc)}`)
  for (const d of diagnostics) {
    assert.ok(d.from < d.to, `${JSON.stringify(doc)}：零宽范围 ${d.from}-${d.to}`)
    assert.ok(d.to <= doc.length, `${JSON.stringify(doc)}：范围越界`)
    assert.ok(d.message.length > 0, `${JSON.stringify(doc)}：没有说明`)
  }
}

for (const doc of good) {
  const diagnostics = collectSyntaxDiagnostics(stateOf(doc))
  assert.equal(
    diagnostics.length,
    0,
    `合法代码被标红：${JSON.stringify(doc)} -> ${diagnostics
      .map((d) => d.message)
      .join(' / ')}`,
  )
}

// 空文档不产生诊断（linter 在空编辑器上不该闪红）
assert.deepEqual(collectSyntaxDiagnostics(stateOf('')), [])

// ── 外部 value 是否灌回编辑器 ──────────────────────────────────────────────
// 只差文末换行不算外部改动：否则「末尾回车 / 删掉最后一行」会整篇替换，
// 光标和滚动条一起跳回块顶。
const syncCases: Array<[string, string, boolean, string]> = [
  ['a\nb', 'a\nb', false, '自己刚敲的那一版不该回灌'],
  ['a\nb\n', 'a\nb\n', false, '结尾换行同样是自己的输入'],
  ['a\nb\n', 'a\nb', false, '只差一个文末换行'],
  ['a\nb\n\n', 'a\nb', false, '多个文末空行也不该回灌'],
  ['', '', false, '空文档'],
  ['a\nc', 'a\nb', true, '还原：内容真的变了'],
  ['', 'a', true, '从空文档灌入源码'],
]

for (const [current, incoming, expected, why] of syncCases) {
  assert.equal(
    needsExternalSync(current, incoming),
    expected,
    `${why}：needsExternalSync(${JSON.stringify(current)}, ${JSON.stringify(
      incoming,
    )}) 应为 ${expected}`,
  )
}

// ── 按词着色 ───────────────────────────────────────────────────────────────
const colored = stateOf(
  [
    'def twoSum(self, nums: List[int], target: int = 0) -> List[int]:',
    '    hashtable = dict()',
    '    for i, num in enumerate(nums):',
    '        pass',
    '    return len(nums)',
    '',
    'try:',
    '    pass',
    'except ValueError:',
    '    pass',
    '',
  ].join('\n'),
)

const tokens = collectColorTokens(colored)
const text = (kind: string) =>
  tokens
    .filter((t) => t.kind === kind)
    .map((t) => colored.sliceDoc(t.from, t.to))

assert.deepEqual(text('self'), ['self'], 'self 没按 self 色标')
assert.deepEqual(
  text('param'),
  ['nums', 'target'],
  `参数色不对：${text('param').join(', ')}`,
)
assert.ok(text('builtin').includes('dict'), 'dict 没按内建函数标')
assert.ok(text('builtin').includes('len'), 'len 没按内建函数标')
assert.ok(text('builtin').includes('enumerate'), 'enumerate 没按内建函数标')
assert.ok(text('builtin').includes('int'), '类型标注里的 int 没按内建函数标')
assert.deepEqual(
  text('exception'),
  ['ValueError'],
  `异常类色不对：${text('exception').join(', ')}`,
)
assert.ok(
  !text('builtin').includes('List'),
  'List 是 typing 的类，不该按内建函数染青',
)

// 集合本身：四处常用名字要在，异常类不能混进内建函数
for (const name of ['dict', 'enumerate', 'len', 'int', 'print']) {
  assert.ok(BUILTIN_NAMES.has(name), `BUILTIN_NAMES 缺 ${name}`)
}
assert.ok(!BUILTIN_NAMES.has('ValueError'), '异常类混进了 BUILTIN_NAMES')

console.log(
  `✔ test:editor 通过（${broken.length} 个坏例子 / ${good.length} 个好消息，` +
    `${tokens.length} 个着色词，${syncCases.length} 条同步判定）`,
)
