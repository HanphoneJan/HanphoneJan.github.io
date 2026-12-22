import assert from 'node:assert/strict'
import { createMarkdown } from 'vuepress/markdown'
import { escapeStrayHtmlPlugin } from '../.vuepress/markdown/escape-stray-html'
import { selfTestPlugin } from '../.vuepress/markdown/self-test'
import {
  makeQuizId,
  normalizeQuizQuestion,
  quizStorageKey,
  readQuizStatus,
  summarizeQuizProgress,
  writeQuizStatus,
  type QuizStorage,
} from '../src/components/quiz/progress'

/**
 * 自测题容器 `::: quiz 题面` 与进度存储的回归测试。
 *
 * 运行：`pnpm test:quiz`
 */

const md = createMarkdown({ html: true })
escapeStrayHtmlPlugin(md)
selfTestPlugin(md)

const env = { filePathRelative: 'docs/demo.md' }
const render = (src: string): string => md.render(src, env)

let passed = 0

function check(name: string, run: () => void): void {
  try {
    run()
    passed += 1
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

function extractQuizId(html: string): string {
  const match = /quiz-id="([^"]+)"/.exec(html)
  assert.ok(match, `输出里没有 quiz-id：${html}`)
  return match[1]
}

check('基本渲染：题面转成 HTML 属性、答案输出在组件内部', () => {
  const html = render('::: quiz 查看 `8080` 端口的命令\n\n`ss -tulnp | grep :8080`\n:::\n')
  assert.ok(html.startsWith('<SelfTest quiz-id="'), html)
  assert.ok(
    html.includes('question-html="查看 &lt;code v-pre&gt;8080&lt;/code&gt; 端口的命令"'),
    html,
  )
  assert.ok(html.includes('<p><code v-pre>ss -tulnp | grep :8080</code></p>'), html)
  assert.ok(html.includes('</SelfTest>'), html)
  assert.equal(extractQuizId(html), makeQuizId('docs/demo.md', '查看 `8080` 端口的命令'))
})

check('答案正文照常解析 Markdown，且 stray 尖括号只转义一次', () => {
  const html = render('::: quiz 1 + 1 等于几\n\n答案是 **2**，比较 `左 < 右`。\n:::\n')
  assert.ok(html.includes('答案是 <strong>2</strong>，比较 <code v-pre>'), html)
  assert.ok(html.includes('左 &lt; 右'), html)
  assert.ok(!html.includes('&amp;lt;'), html)
})

check('围栏代码块里的 ::: 不会截断答案', () => {
  const html = render(
    [
      '::: quiz 代码块里有结束符',
      '',
      '```markdown',
      ':::',
      '```',
      '',
      '答案还在',
      ':::',
      '',
      '后续段落',
    ].join('\n'),
  )
  assert.ok(html.includes('后续段落'), html)
  assert.ok(html.indexOf('答案还在') < html.indexOf('</SelfTest>'), html)
  assert.ok(html.indexOf('</SelfTest>') < html.indexOf('后续段落'), html)
  assert.equal(html.split('<SelfTest').length - 1, 1, html)
})

check('答案里的嵌套 ::: 容器按深度配对', () => {
  const html = render(
    [
      '::: quiz 套着容器',
      '',
      '::: tip',
      '提示',
      ':::',
      '',
      '答案完了',
      ':::',
      '',
      '外面',
    ].join('\n'),
  )
  assert.ok(html.indexOf('提示') < html.indexOf('</SelfTest>'), html)
  assert.ok(html.indexOf('答案完了') < html.indexOf('</SelfTest>'), html)
  assert.ok(html.indexOf('</SelfTest>') < html.indexOf('外面'), html)
})

check('未闭合的容器报错并带上文件与行号', () => {
  assert.throws(
    () => render('::: quiz 没有结束标记\n\n答案'),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('self-test') &&
      error.message.includes('docs/demo.md') &&
      error.message.includes('第 1 行'),
  )
})

check('空题面报错', () => {
  assert.throws(
    () => render('::: quiz   \n\n答案\n:::\n'),
    /题面不能为空/,
  )
})

check('其他 ::: 容器与相似文字不被当成自测题', () => {
  const tip = render('::: tip\n提示\n:::\n')
  assert.ok(!tip.includes('<SelfTest'), tip)
  assert.ok(tip.includes('::: tip'), tip)

  const similar = render('::: quiznot 题面\n:::\n')
  assert.ok(!similar.includes('<SelfTest'), similar)
})

check('稳定 ID：同页同题一致、空白归一、换页或换题就变', () => {
  assert.equal(
    makeQuizId('docs/a.md', '查看  8080 端口'),
    makeQuizId('docs/a.md', ' 查看 8080 端口 '),
  )
  assert.equal(normalizeQuizQuestion(' a \n b '), 'a b')
  assert.notEqual(makeQuizId('docs/a.md', '题'), makeQuizId('docs/b.md', '题'))
  assert.notEqual(makeQuizId('docs/a.md', '题 A'), makeQuizId('docs/a.md', '题 B'))
  assert.equal(makeQuizId('docs\\a.md', '题'), makeQuizId('docs/a.md', '题'))
})

check('进度读写：known/unknown、取消、无效值与异常存储', () => {
  const map = new Map<string, string>()
  const storage: QuizStorage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }
  const id = 'docs/a.md#abc'

  assert.equal(readQuizStatus(storage, id), null)
  writeQuizStatus(storage, id, 'known')
  assert.equal(map.get(quizStorageKey(id)), 'known')
  assert.equal(readQuizStatus(storage, id), 'known')

  writeQuizStatus(storage, id, 'unknown')
  assert.equal(readQuizStatus(storage, id), 'unknown')

  writeQuizStatus(storage, id, null)
  assert.equal(readQuizStatus(storage, id), null)

  map.set(quizStorageKey(id), 'garbage')
  assert.equal(readQuizStatus(storage, id), null)

  const broken: QuizStorage = {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('denied')
    },
    removeItem: () => {
      throw new Error('denied')
    },
  }
  assert.equal(readQuizStatus(broken, id), null)
  assert.doesNotThrow(() => writeQuizStatus(broken, id, 'known'))
})

check('汇总进度：known/unknown、按页面统计还不会、异常存储不报错', () => {
  const map = new Map<string, string>([
    [quizStorageKey('docs/a.md#x'), 'known'],
    [quizStorageKey('docs/a.md#y'), 'unknown'],
    [quizStorageKey('docs/a.md#z'), 'unknown'],
    [quizStorageKey('code-training/docs/b.md#q'), 'unknown'],
    [quizStorageKey('docs/c.md#w'), 'garbage'],
    ['hanphone:practice-draft:leetcode-1', 'code'],
    ['other', 'unknown'],
  ])
  const storage: QuizStorage = {
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }

  assert.deepEqual(summarizeQuizProgress(storage), {
    known: 1,
    unknown: 3,
    unknownByPage: {
      'docs/a.md': 2,
      'code-training/docs/b.md': 1,
    },
  })
  assert.deepEqual(summarizeQuizProgress(null), {
    known: 0,
    unknown: 0,
    unknownByPage: {},
  })
  assert.deepEqual(summarizeQuizProgress(undefined), {
    known: 0,
    unknown: 0,
    unknownByPage: {},
  })

  const broken: QuizStorage = {
    get length(): number {
      throw new Error('denied')
    },
    key: () => {
      throw new Error('denied')
    },
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('denied')
    },
    removeItem: () => {
      throw new Error('denied')
    },
  }
  assert.deepEqual(summarizeQuizProgress(broken), {
    known: 0,
    unknown: 0,
    unknownByPage: {},
  })
})

console.log(`✔ test:quiz 通过（${passed} 项）`)
