<template>
  <SearchModalPanel v-if="searchOpen" />
</template>

<script setup lang="ts">
/**
 * 站内搜索弹窗的入口（rootComponent）。
 *
 * 真正的面板是 SearchModalPanel：只在打开时挂载，SSR 阶段不执行 setup，
 * 因此不会在构建期碰 localStorage / scroll lock / Worker；关掉再打开也是
 * 全新状态，不会残留上一次的输入、结果和键盘位置。
 *
 * 搜索引擎已迁到站点自己的 MiniSearch worker（plugins/search-index.ts +
 * search/worker.ts），不再有插件自带的 SearchModal 需要避开。
 */
import { searchOpen } from '../search/state'
import SearchModalPanel from './SearchModalPanel.vue'
</script>
