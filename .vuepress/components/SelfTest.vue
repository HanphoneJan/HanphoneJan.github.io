<template>
  <details
    class="self-test"
    :data-status="status || undefined"
  >
    <summary class="self-test-summary">
      <span class="self-test-badge">自测</span>
      <span class="self-test-question" v-html="questionHtml" />
      <span
        v-if="status"
        class="self-test-state"
        :data-status="status"
      >
        {{ status === 'known' ? '已掌握' : '待复习' }}
      </span>
      <span class="self-test-reveal">展开答案</span>
    </summary>
    <div class="self-test-body">
      <div class="self-test-answer">
        <slot />
      </div>
      <div
        v-if="hydrated"
        class="self-test-actions"
        role="group"
        aria-label="自评这道题"
      >
        <button
          type="button"
          class="self-test-btn"
          :class="{ active: status === 'known' }"
          :aria-pressed="status === 'known'"
          @click="toggleStatus('known')"
        >
          会了
        </button>
        <button
          type="button"
          class="self-test-btn"
          :class="{ active: status === 'unknown' }"
          :aria-pressed="status === 'unknown'"
          @click="toggleStatus('unknown')"
        >
          还不会
        </button>
        <span class="self-test-tip">再点一次可取消标记</span>
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
/**
 * `::: quiz 题面` 容器对应的自测题卡片。
 *
 * 根元素是原生 `<details>`：SSR 直出、无 JS 时点击 `<summary>` 就能展开答案；
 * 客户端 hydrate 之后（`hydrated` 变 true）再出现「会了 / 还不会」按钮，
 * 状态写入 localStorage。初始状态固定为 null，读取只在 onMounted 里做，
 * 避免服务端与客户端渲染不一致。
 *
 * 进度读写与 ID 规则在 src/components/quiz/progress.ts，后续全站刷题页共用。
 */
import { onMounted, ref } from 'vue'
import {
  readQuizStatus,
  writeQuizStatus,
  type QuizStatus,
} from '../../src/components/quiz/progress'

const props = defineProps<{
  quizId: string
  questionHtml: string
}>()

const status = ref<QuizStatus | null>(null)
const hydrated = ref(false)

onMounted(() => {
  hydrated.value = true
  status.value = readQuizStatus(window.localStorage, props.quizId)
})

function toggleStatus(next: QuizStatus): void {
  status.value = status.value === next ? null : next
  writeQuizStatus(window.localStorage, props.quizId, status.value)
}
</script>
