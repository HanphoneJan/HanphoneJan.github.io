<template>
  <div class="practice-app">
    <header class="practice-header">
      <div class="practice-header-left">
        <a class="practice-back" :href="solutionHref">← 返回题解</a>
        <span class="practice-sep" aria-hidden="true"></span>
        <h1 class="practice-title">{{ title }}</h1>
        <span class="practice-badge">练习</span>
      </div>
      <span class="practice-tip">只看题目，自己写代码</span>
    </header>

    <div class="practice-body">
      <section class="practice-left" aria-label="题目">
        <div class="practice-problem" v-html="problemHtml"></div>
        <details v-if="outlineHtml" class="practice-outline">
          <summary>看思路概要</summary>
          <div class="practice-outline-body" v-html="outlineHtml"></div>
        </details>
      </section>

      <section class="practice-right" aria-label="代码编辑区">
        <div ref="host" class="practice-mount">编辑器加载中…</div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useReactMount } from './useReactMount'
import { decodeBase64, decodeJson } from '../../src/vuepress/react-mount'

const props = defineProps<{
  title: string
  solutionHref: string
  problemHtmlB64: string
  outlineHtmlB64?: string
  kind: 'call' | 'design' | 'stdin'
  starterB64: string
  samplesB64: string
  stdinB64: string
  designB64: string
  entryName?: string
  judgeId?: string
  problemKey: string
}>()

// 题面与思路概要在构建期已由 VuePress 的 markdown 渲染成 HTML，这里只解码
// 后直出；SSR 产物里就能看到完整题面，不依赖 React 挂载。
const problemHtml = decodeBase64(props.problemHtmlB64)
const outlineHtml = decodeBase64(props.outlineHtmlB64)

const host = useReactMount(
  () => import('../../src/components/training/practice/PracticePanel'),
  () => ({
    kind: props.kind,
    starter: decodeBase64(props.starterB64),
    samples: decodeJson(props.samplesB64) ?? [],
    stdinSamples: decodeJson(props.stdinB64) ?? [],
    designSamples: decodeJson(props.designB64) ?? [],
    entryName: props.entryName || null,
    judgeId: props.judgeId || null,
    problemKey: props.problemKey,
  }),
)
</script>
