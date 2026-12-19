import type { Markdown } from 'vuepress/markdown'
import { makeQuizId } from '../../src/components/quiz/progress'

interface SelfTestMeta {
  quizId: string
  questionHtml: string
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * 自测题容器：`::: quiz 题面` … `:::`。
 *
 * 题面写在容器信息里，支持行内 Markdown（行内代码、加粗等）；答案就是
 * 容器正文，照常走 markdown-it 的块级解析（可以写代码块、列表、表格）。
 * 渲染成全局组件 `<SelfTest>`，组件内部用原生 `<details>`，所以没有 JS
 * 也能点击展开答案，有 JS 后再叠加「会 / 不会」自评和 localStorage 进度。
 *
 * 扫描结束标记时要跳过围栏代码块里的 `:::`，并给嵌套容器（例如答案里
 * 再套一个 `::: tip`）记深度，否则答案会从中间被截断。
 */
export function selfTestPlugin(md: Markdown): void {
  md.block.ruler.before(
    'fence',
    'self_test',
    (state, startLine, endLine, silent) => {
      const start = state.bMarks[startLine] + state.tShift[startLine]
      const max = state.eMarks[startLine]
      if (state.sCount[startLine] - state.blkIndent >= 4) return false

      const opening = state.src.slice(start, max).trimEnd()
      const openMatch = /^:::[ \t]+quiz(?:[ \t]+(.*))?$/.exec(opening)
      if (!openMatch) return false

      const env = state.env as { filePathRelative?: string }
      const where = env.filePathRelative
        ? `（${env.filePathRelative} 第 ${startLine + 1} 行）`
        : ''
      const question = (openMatch[1] ?? '').trim()
      if (!question) {
        throw new Error(`self-test: 题面不能为空${where}`)
      }

      // 找与当前容器配对的结束 `:::`。围栏代码块里的行跳过，嵌套容器按深度配对。
      let nextLine = -1
      let depth = 0
      let fenceChar = ''
      let fenceLength = 0

      for (let line = startLine + 1; line < endLine; line += 1) {
        const pos = state.bMarks[line] + state.tShift[line]
        const text = state.src.slice(pos, state.eMarks[line]).trimEnd()
        const trimmed = text.trim()

        if (fenceChar) {
          if (
            trimmed.length >= fenceLength &&
            trimmed.split('').every((ch) => ch === fenceChar)
          ) {
            fenceChar = ''
            fenceLength = 0
          }
          continue
        }

        const fenceOpen = /^(`{3,}|~{3,})/.exec(trimmed)
        if (fenceOpen) {
          fenceChar = fenceOpen[1][0]
          fenceLength = fenceOpen[1].length
          continue
        }

        if (/^:::\s*$/.test(trimmed)) {
          if (depth === 0) {
            nextLine = line
            break
          }
          depth -= 1
          continue
        }
        if (/^:::[ \t]+\S/.test(trimmed)) depth += 1
      }

      if (silent) return true
      if (nextLine === -1) {
        throw new Error(`self-test: 未找到与题面对应的结束标记 :::${where}`)
      }

      const questionHtml = md.renderInline(question)
      const quizId = makeQuizId(env.filePathRelative ?? '', question)

      const oldParentType = state.parentType
      const oldLineMax = state.lineMax
      state.parentType = 'self_test' as typeof state.parentType
      state.lineMax = nextLine

      const openToken = state.push('self_test_open', 'SelfTest', 1)
      openToken.block = true
      openToken.markup = ':::'
      openToken.map = [startLine, nextLine]
      openToken.info = question
      openToken.meta = { quizId, questionHtml } satisfies SelfTestMeta

      state.md.block.tokenize(state, startLine + 1, nextLine)

      const closeToken = state.push('self_test_close', 'SelfTest', -1)
      closeToken.block = true
      closeToken.markup = ':::'

      state.parentType = oldParentType
      state.lineMax = oldLineMax
      state.line = nextLine + 1
      return true
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] },
  )

  md.renderer.rules.self_test_open = (tokens, idx) => {
    const meta = tokens[idx].meta as SelfTestMeta
    return (
      `<SelfTest quiz-id="${escapeAttr(meta.quizId)}" ` +
      `question-html="${escapeAttr(meta.questionHtml)}">`
    )
  }
  md.renderer.rules.self_test_close = () => '</SelfTest>'
}
