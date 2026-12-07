---
title: Vue 基础
sidebar_position: 10
description: 响应式原理与 API、模板与渲染、组件、生命周期，以及状态管理、路由与工程化。
---
资料参考：[前端面试 Vue篇_w3cschool](https://www.w3cschool.cn/web_interview/web_interview-ncsq3pv3.html)

## Vue 概念

Vue 是构建用户界面的渐进式 JavaScript 框架。它基于标准 HTML、CSS 和 JavaScript，提供一套声明式的、组件化的编程模型。

「渐进式」的意思是**能用的部分才装**：给一个静态页面加交互，一个 `<script>` 引入运行时就够了；要路由就装 Vue Router，要状态管理就装 Pinia，要服务端渲染再上 Nuxt。Next.js 那种是全局接管，Vue 不是。

![vue应用框架示例图1.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/vue/vue%E5%BA%94%E7%94%A8%E6%A1%86%E6%9E%B6%E7%A4%BA%E4%BE%8B%E5%9B%BE1.webp)

### 组合式 API 与选项式 API

选项式 API（Vue 2 的写法）要求按 `data` / `methods` / `computed` / `watch` 这些「选项」把代码拆开。同一个业务逻辑会被切到四个地方，组件一复杂就找不到人在哪：

```vue
<!-- 选项式 API：一个「用户信息」逻辑被拆成四块 -->
<script>
export default {
  data() {
    return { user: { name: '', age: 0 } }
  },
  methods: {
    fetchUser() { /* 获取用户信息 */ },
    updateUser() { /* 更新用户信息 */ }
  },
  watch: {
    'user.name'(val) { /* 监听用户名 */ }
  }
}
</script>
```

组合式 API 用 `setup` 入口，把同一个逻辑的响应式数据、方法、监听**聚在一起**，而且能整块抽出去复用：

```vue
<!-- 组合式 API（script setup 语法糖） -->
<script setup>
import { ref, watch } from 'vue'

const user = ref({ name: '', age: 0 })
const fetchUser = () => { /* 获取用户信息 */ }
const updateUser = () => { /* 更新用户信息 */ }
watch(() => user.value.name, (val) => { /* 监听用户名 */ })
</script>
```

两者不是新旧版本关系，Vue 3 同时支持。新项目一律用组合式 API，理由只有一个：**逻辑能按关注点聚合和搬运**，而选项式只能按类型分堆。

### 由哪几个包组成

Vue 的源码按职责分三个包，一次更新正好走完这条链：

| 包 | 负责 |
|---|---|
| `@vue/reactivity` | 数据变了怎么通知（Proxy + 依赖收集） |
| `@vue/compiler-sfc` | 模板怎么变成渲染函数（编译期优化） |
| `@vue/runtime-dom` | 渲染函数怎么变成真实 DOM（VNode + patch） |

这条链是 **数据 → 模板（渲染函数）→ DOM**。后面按它分章：先讲响应式，再讲模板与渲染，最后讲把这两者组织成可复用单元的组件。

### 生态版图

框架本体只有上面几个包，剩下都是可选项：TypeScript（类型）、JSX（另一种模板写法）、Vue Router（单页应用路由）、Pinia（状态管理）、Vitest（单元测试）、Playwright（端到端）、ESLint（错误预防）、Prettier（格式化）、Vite（构建）。每一块这篇后面都有对应章节，工程化的部分放到了最后一章。

## 响应式

这一章讲两件事：数据怎么变成「变了就自己更新」（原理），以及你日常写代码用的 API。

### 数据驱动与手动 DOM

不用框架时，改数据要自己同步视图：

```js
let count = 0
const el = document.querySelector('#count')

function increment() {
  count++
  el.textContent = count // 每一次改数据都要记得补这一行
}
```

响应式要解决的就是「补这一行」：你只改数据，视图自己跟上。Vue 的做法是**在数据外面套一层代理，读写时插钩子** —— 读的时候记下「谁在用这个属性」，写的时候把用过它的人全叫醒。

### Proxy 与 Reflect 在这里的角色

`Proxy` / `Reflect` 是 ES6 的语言特性，概念本身不在这一篇（[速查页](./HTML+CSS+JS.md)的「元编程：Proxy 与 Reflect」一节讲了拦截器、`receiver` 和不变量）。对 Vue 只需要记住一句话：

> `reactive()` 返回的代理，在 `get` 里收集依赖、在 `set` 里触发更新，而 handler 里必须用 `Reflect.get(target, key, receiver)`，否则 getter 内部的读取收集不到。

### effect / track / trigger

整条机制只有三个角色：

- **effect**：一段「读数据」的函数（组件的渲染函数就是最大的那个 effect）；
- **track**：effect 执行时读到某个属性，把这个 effect 存到「属性 → effect 集合」里；
- **trigger**：属性被改时，把集合里的 effect 全部重跑。

先把它跑通：

```js
let activeEffect = null                 // 当前正在执行的 effect
const targetMap = new WeakMap()         // target -> key -> Set<effect>

function track(target, key) {
  if (!activeEffect) return
  let depsMap = targetMap.get(target)
  if (!depsMap) targetMap.set(target, (depsMap = new Map()))
  let dep = depsMap.get(key)
  if (!dep) depsMap.set(key, (dep = new Set()))
  dep.add(activeEffect)
}

function trigger(target, key) {
  targetMap.get(target)?.get(key)?.forEach(effect => effect())
}

function reactive(raw) {
  return new Proxy(raw, {
    get(target, key, receiver) {
      const res = Reflect.get(target, key, receiver)
      track(target, key)                     // 读的时候记账
      return typeof res === 'object' && res !== null ? reactive(res) : res
    },
    set(target, key, value, receiver) {
      const oldValue = Reflect.get(target, key, receiver)
      const ok = Reflect.set(target, key, value, receiver)
      if (oldValue !== value) trigger(target, key) // 变了才通知
      return ok
    }
  })
}

function effect(fn) {
  activeEffect = fn
  fn()                                       // 跑一遍，途中读到什么就记什么
  activeEffect = null
}
```

用起来就是响应式：

```js
const state = reactive({ count: 0 })

effect(() => console.log(state.count)) // 打印 0
state.count++                          // 打印 1
```

真实实现比这多几件事：`WeakMap` 缓存代理（同一对象只代理一次）、effect 嵌套时的栈、`computed` 的脏标记、`symbol` 与集合类型的特殊处理。但「读时收集、写时触发」这一条不变。

### 递归代理与懒代理

代理只拦住**第一层**的属性读写。`state.user.name = 'x'` 里 `user` 是原始对象，改它不经过 trap：

```js
const state = reactive({ user: { name: '张三' } })

state.user.name = '李四' // ❌ 不触发 set trap，视图不会更新
```

所以 `get` 里读到对象时要再包一层（上面代码里的 `reactive(res)`）。真实实现是**懒代理**：读到才包，并用缓存保证同一个对象每次返回同一个代理。

### reactive 与 ref

两者都是造响应式数据，区别在包装方式和适用场景：

| API | 作用 | 适用 |
|---|---|---|
| `ref` | 把任意值包成 `{ value }` 的响应式引用 | 基本类型首选；对象也能用 |
| `reactive` | 返回对象的响应式代理 | 一组相关字段（表单、配置） |
| `readonly` | 包成只读，写入被拦截并警告 | 暴露给子组件的「不可改」数据 |
| `shallowRef` / `shallowReactive` | 只代理第一层 | 大对象、第三方实例、性能敏感处 |
| `toRef` | 把某个属性转成单个 ref | 只传一个字段给 composable 时 |
| `toRefs` | 把对象的每个属性转成 ref | 解构 `reactive` 又不丢响应式 |

```vue
<script setup>
import { ref, reactive, readonly, toRef, toRefs } from 'vue'

const count = ref(0)
count.value++                       // 脚本里必须写 .value

const user = reactive({ name: '张三', age: 18 })
user.age = 19                       // 对象直接改

const readOnlyUser = readonly(user)
// readOnlyUser.age = 20            // 报错并警告

const ageRef = toRef(user, 'age')   // 单个属性的 ref

const { name, age } = toRefs(user)  // 解构后每个都是 ref
</script>
```

### ref 的解包规则

`.value` 是新手最容易漏的东西，规则其实只有三条：

- **模板里自动解包**：`{{ count }}`，不用写 `.value`；
- **脚本里不自动**：`ref` 在脚本里永远是 `{ value }` 对象，`count.value`；
- **放进 `reactive` 后自动解包**：`reactive({ count })` 之后 `state.count` 直接是数字，**但数组和 Map 里的 ref 不解包**（`list[0]` 还是 ref）。

还有一条常被混进来的：解构 `reactive` 对象**不**解包、也丢响应式 —— `const { age } = user` 拿到的是当时的普通值，要保留就用 `toRefs` / `toRef`。

### 计算属性（Computed）

```vue
<script setup>
import { ref, computed } from 'vue'

const count = ref(0)
const doubleCount = computed(() => count.value * 2) // 只读

const firstName = ref('张')
const lastName = ref('三')
const fullName = computed({                          // 可写
  get: () => `${firstName.value} ${lastName.value}`,
  set: (value) => {
    const [first, last] = value.split(' ')
    firstName.value = first
    lastName.value = last
  },
})

fullName.value = '李 四' // 触发 setter，拆回 firstName / lastName
</script>
```

原理：计算属性**带缓存**，依赖不变时重复读不会重新求值；方法每次渲染都重跑。计算属性里不应该有副作用（发请求、改别的状态），那是 `watch` 的事。

### 监听器：watch 与 watchEffect

```vue
<script setup>
import { ref, reactive, watch, watchEffect } from 'vue'

const count = ref(0)
const user = reactive({ name: '张三', age: 18 })

// 监听 ref：能拿到新旧值
watch(count, (newVal, oldVal) => {
  console.log(`count 从 ${oldVal} 变为 ${newVal}`)
}, { immediate: true, deep: false })

// 监听 reactive 的属性：必须写成 getter
watch(() => user.age, (newVal) => {
  console.log(`年龄变为 ${newVal}`)
})

// 同时监听多个源
watch([count, () => user.age], ([newCount, newAge]) => {
  console.log(`count: ${newCount}, age: ${newAge}`)
})

// watchEffect：自动收集依赖，立即执行一次
const stop = watchEffect((onCleanup) => {
  console.log(`count: ${count.value}, name: ${user.name}`)
  onCleanup(() => {
    // 下次执行前 / 组件卸载时跑，用来取消请求、清定时器
  })
})
// stop() 手动停止
</script>
```

| | `watch` | `watchEffect` |
|---|---|---|
| 监听源 | 显式指定 | 自动收集 |
| 首次执行 | 默认不执行（`immediate: true` 才执行） | 立即执行 |
| 新旧值 | 能拿到 | 拿不到 |
| 适合 | 有明确来源、要做前后对比 | 一组依赖、只要「变了就重跑」 |

一个高频错误：`watch` 一个 `reactive` 对象默认是浅比较，改深层属性不触发；要么用 getter，要么加 `{ deep: true }`。

### 组合式函数：把一段逻辑打包

组合式 API 真正的价值是能把状态和逻辑一起抽成函数，约定命名 `useXxx`：

```js
// src/composables/useCounter.js
import { ref, computed, onMounted, onUnmounted } from 'vue'

export function useCounter(initial = 0) {
  const count = ref(initial)
  const double = computed(() => count.value * 2)
  const increment = () => count.value++

  let timer
  onMounted(() => {
    timer = setInterval(increment, 1000)
  })
  onUnmounted(() => clearInterval(timer)) // 生命周期也能搬进来

  return { count, double, increment }
}
```

```vue
<script setup>
import { useCounter } from '@/composables/useCounter'
const { count, double } = useCounter(10)
</script>
```

这种函数叫组合式函数（composable）。和普通工具函数的区别：它内部可以调用 `ref`、`computed`、`onMounted` 这些只能在 `setup` 里用的 API，所以自身也必须写在 `setup` 或另一个 composable 里。返回的 ref 到了调用方仍然是响应式的，解构出来也照样能用。

### 历史：Vue 2 的 Object.defineProperty

Vue 2 用 `Object.defineProperty` 把每个属性改写成 getter/setter，有三条绕不过去的限制：

| 限制 | 表现 | Vue 2 的补丁 |
|---|---|---|
| 新增/删除属性不响应 | `obj.newKey = 1` 界面不动 | `Vue.set` / `Vue.delete` |
| 数组下标赋值不响应 | `arr[0] = 1`、`arr.length = 0` 不动 | 重写 `push/pop/shift/unshift/splice/sort/reverse` 七个方法 |
| 必须初始化时递归遍历 | 大对象启动慢 | 无解，只能尽量扁平 |

Proxy 天生没有前两条限制（拦截的是操作而不是属性），所以 Vue 3 不再需要 `$set`。这也是 Vue 3 不支持 IE11 的原因：`Proxy` 在 ES5 里没有等价物，polyfill 也补不了。

## 模板与渲染

### 单文件组件（SFC）

一个 `.vue` 文件是一段三段式的组件描述：

```vue
<template>
  <!-- 结构：会被编译成渲染函数 -->
  <button @click="count++">{{ count }}</button>
</template>

<script setup>
// 逻辑：默认导出就是这个组件（defineProps 等宏在这里生效）
import { ref } from 'vue'
const count = ref(0)
</script>

<style scoped>
/* 样式：scoped 会给元素加 data-v-xxx 属性 */
button { font-weight: 600; }
</style>
```

`<script setup>` 里的顶层变量和函数**自动暴露给模板**，不用再写 `return {}`。

### 模板编译成什么

模板不是运行时解释的，构建期就被编译成渲染函数。手写等价物是 `h()`：

```js
// <div id="app"><span>hi</span></div> 编译后大致是：
import { h } from 'vue'
const vnode = h('div', { id: 'app' }, [h('span', null, 'hi')])
```

编译期会顺手做三件运行时做不到的优化：

- **静态提升**：不含响应式数据的节点提到渲染函数外面，只创建一次；
- **补丁标记（patchFlag）**：给动态节点打上 `TEXT` / `CLASS` / `PROPS` 标记，diff 时不用再比较类型；
- **区块（block）**：把模板摊平成一层，diff 从「递归整棵树」变成「只比动态节点」。

所以 diff 不必从整棵树开始 —— 这是模板相比手写渲染函数的实际收益。

### VNode 与 patch

VNode 就是一个普通 JS 对象，描述「要渲染什么」：

```js
{ type: 'div', props: { id: 'app' }, children: [...], key: undefined }
```

渲染器拿到新旧两棵 VNode 树后做 `patch`：类型不同就整块替换，类型相同就只更新变化的属性和文本，子节点列表按 `key` 复用节点、做最小移动。`key` 写错（用 index）会让列表在插入/排序时复用错节点 —— 这是最常见的「输入框内容串位」来源。

![从template到dom流程机制图.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/react/%E4%BB%8Etemplate%E5%88%B0dom%E6%B5%81%E7%A8%8B%E6%9C%BA%E5%88%B6%E5%9B%BE.webp)

### 插值表达式

- 只支持**单个表达式**（不支持语句/流程控制）：`{{ 1 + 1 }}`、`{{ msg || '默认值' }}`；
- 数据为 `undefined` / `null` 时渲染空字符串，不报错；
- **不能渲染 HTML 标签**，会原样显示成文本。

```vue
<template>
  <p>{{ htmlText }}</p> <!-- 显示 <span>这是红色文字</span>，而不是红字 -->
</template>

<script setup>
import { ref } from 'vue'
const htmlText = ref('<span style="color:red">这是红色文字</span>')
</script>
```

真要插 HTML 用 `v-html`，代价是 XSS 风险（只对可信内容用）。

Vue 2 有过滤器（`{{ msg | upper }}`），Vue 3 删掉了，用计算属性或方法替代：

```vue
<template>
  {{ formatMsg(msg) }}
</template>

<script setup>
const msg = 'hello'
const formatMsg = (str) => str.toUpperCase()
</script>
```

### 指令

| 指令 | 作用 | 简写 |
|---|---|---|
| `v-bind` | 绑定属性（href、class、style、props） | `:` |
| `v-on` | 绑定事件 | `@` |
| `v-model` | 表单/组件的双向绑定 | — |
| `v-if` / `v-else-if` / `v-else` | 条件渲染：真的不渲染（不占 DOM） | — |
| `v-show` | 条件显示：切 `display`，DOM 一直在 | — |
| `v-for` | 列表渲染，必须配 `key` | — |
| `v-slot` | 插槽内容分发 | `#` |
| `v-pre` | 跳过该元素及子元素的编译 | — |
| `v-once` | 只渲染一次，之后不再更新 | — |
| `v-cloak` | 编译完成前隐藏，解决首屏 `{{ }}` 闪烁 | — |

```vue
<template>
  <!-- v-bind 简写 -->
  <a :href="url">链接</a>
  <!-- v-on 简写 + 传原生事件和自定义参数 -->
  <button @click="handleClick($event, '参数')">点击</button>
  <!-- v-for + key（必须是稳定唯一值，别用 index） -->
  <div v-for="item in list" :key="item.id">{{ item.name }}</div>
  <!-- 带参数的 v-model -->
  <MyComponent v-model:title="pageTitle" />
</template>
```

两个容易踩的点：

- **`v-if` 和 `v-for` 不能同级**。Vue 3 里 `v-if` 优先级更高，拿不到循环变量，正确做法是先 `template v-for` 或先用计算属性过滤。
- **`v-if` 与 `v-show` 选哪个**：切换频繁用 `v-show`（只改样式），条件很少变、初始不想渲染用 `v-if`。

### 表单绑定 v-model

`v-model` 是 `:value` + `@input` 的语法糖，Vue 3 统一用 `modelValue` / `update:modelValue`（Vue 2 是 `value` / `input`）。

```vue
<template>
  <input v-model="msg" />
  <input type="checkbox" v-model="checked" />
  <input type="radio" v-model="gender" value="male" />
  <select v-model="city">
    <option value="beijing">北京</option>
  </select>
</template>

<script setup>
import { ref } from 'vue'
const msg = ref('')
const checked = ref(false)
const gender = ref('')
const city = ref('')
</script>
```

修饰符把常见的输入清理变成声明式：

```vue
<input v-model.trim="msg" />      <!-- 去掉首尾空格 -->
<input v-model.number="age" />    <!-- 尽量转成数字（转不了保留原值） -->
<input v-model.lazy="content" />  <!-- 从 input 事件改成 change 事件（失焦/回车才更新） -->
```

自定义组件的 `v-model`，Vue 3.4 起用 `defineModel()` 一行搞定，比手写 prop + emit 省一半代码：

```vue
<!-- 子组件 MyInput.vue -->
<script setup>
const model = defineModel()          // 默认对应 modelValue / update:modelValue
const email = defineModel('email')   // 具名 v-model
</script>

<template>
  <input v-model="model" />
  <input v-model="email" />
</template>
```

```vue
<!-- 父组件 -->
<MyInput v-model="username" v-model:email="userEmail" />
```

需要校验或转换时再退回显式写法：`defineProps` 收 `modelValue`，`defineEmits` 发 `update:modelValue`。

### 事件处理

```vue
<script setup>
import { ref } from 'vue'

const count = ref(0)
const handleClick = (e, num) => {
  count.value += num
  console.log(e) // 原生事件对象
}
</script>

<template>
  <button @click="handleClick($event, 1)">+1</button>
</template>
```

事件修饰符替代了原来手写的 `e.preventDefault()`：

```vue
<button @click.stop="handleClick">阻止冒泡</button>
<a @click.prevent="handleLink">阻止默认行为</a>
<div @click.capture="handleCapture">捕获阶段触发</div>
<button @click.once="handleOnce">只触发一次</button>
<div @scroll.passive="handleScroll">告诉浏览器不会调 preventDefault，滚动更顺</div>
```

Vue 2 的 `.sync` 修饰符已废弃，等价写法是 `v-model:title="pageTitle"`。

### 自定义指令

指令用于直接操作 DOM 的场景（自动聚焦、拖拽、滚动加载），内置指令覆盖不了时才写。

```js
// 全局注册：main.js
app.directive('focus', {
  mounted(el) { el.focus() }
})
```

```vue
<!-- 局部注册：script setup 里 v 开头的驼峰变量即指令 -->
<script setup>
const vColor = {
  mounted(el, binding) { el.style.color = binding.value },
  updated(el, binding) { el.style.color = binding.value },
}
</script>

<template>
  <input v-focus />
  <div v-color="'red'">红色文本</div>
</template>
```

钩子与组件生命周期同名：`created` / `beforeMount` / `mounted` / `beforeUpdate` / `updated` / `beforeUnmount` / `unmounted`。日常只用 `mounted` 和 `updated`。

### 插槽

插槽是父组件往子组件指定位置塞内容。三种形态：

```vue
<!-- 子组件：默认插槽（可不写 name） -->
<template>
  <div>
    <slot>父组件没传内容时的后备内容</slot>
  </div>
</template>
```

```vue
<!-- 具名插槽：一个组件多个区域 -->
<template>
  <div>
    <slot name="header"></slot>
    <slot></slot>
    <slot name="footer"></slot>
  </div>
</template>
```

```vue
<!-- 作用域插槽：子组件把数据交给父组件，父组件决定怎么渲染 -->
<script setup>
const user = { name: '张三' }
</script>

<template>
  <slot :user="user" :age="18"></slot>
</template>
```

```vue
<!-- 父组件 -->
<template>
  <MyComponent>
    <template #header>头部</template>
    <template #default="{ user, age }">
      {{ user.name }} - {{ age }}
    </template>
    <template #footer>底部</template>
  </MyComponent>
</template>
```

作用域插槽在表格、列表组件里天天用：子组件负责逻辑与状态，父组件负责列长什么样。

### DOM 更新是异步的：nextTick

改完数据立刻读 DOM，读到的是旧值 —— Vue 把同一轮里的更新攒成一批，在微任务里统一刷新：

```vue
<script setup>
import { ref, nextTick } from 'vue'

const list = ref([])

const addAndScroll = async () => {
  list.value.push({ id: Date.now() })
  // 此刻 DOM 里还没有新元素
  await nextTick()
  // 现在可以拿到新的 DOM 节点，量高度、滚到底部都行
}
</script>
```

`nextTick` 的回调排在本次刷新之后，适合「渲染完再测量」这类操作。

## 组件

### 组件实例与渲染流程

1. 组件被使用时，Vue 解析 `props` / `emits`，创建组件实例；
2. 执行 `setup`（组合式 API），创建响应式状态、注册生命周期；
3. 模板编译出的渲染函数生成 VNode，描述 UI 结构；
4. 渲染器把 VNode 挂成真实 DOM；
5. 之后数据变化 → 触发渲染 effect → 生成新 VNode → patch 出最小更新。

每个实例都有**独立作用域**：响应式状态、`props`、`context` 都是实例独有的，不会串（除非主动用 `provide/inject`、Pinia、事件通信）。

### 组件注册

```js
// 全局注册：挂在 app 上，任何组件模板里都能直接用
app.component('MyComponent', MyComponent)
```

```vue
<!-- 局部注册：script setup 里 import 即注册 -->
<script setup>
import MyComponent from './MyComponent.vue'
</script>

<template>
  <MyComponent />
</template>
```

全局注册的组件即使没被用到也会进包（无法被 tree-shaking 摇掉），所以只给真正全局的基础组件用（图标、按钮）；业务组件一律局部。

### props 与 emits

```vue
<!-- 子组件 -->
<script setup>
interface Props {
  title: string
  count?: number
}
const props = defineProps<Props>()          // TS 写法，推荐

const emit = defineEmits<{
  (e: 'change', value: string): void
  (e: 'delete', id: number): void
}>()

const handleClick = () => {
  emit('change', '子组件传递的值')
}
</script>
```

不用 TS 时是运行时声明，还能写校验：

```js
const props = defineProps({
  title: { type: String, required: true, default: '默认标题' },
  count: { type: Number, default: 0 }
})
```

父组件：

```vue
<template>
  <MyComponent title="父组件传递的标题" :count="10" @change="handleChange" />
</template>
```

`props` 是**只读**的：子组件不能写 `props.title`，要改就让父组件改，或者用 `emit` 通知父组件改。这条约束让数据流单向，出问题只看父级。

### scoped 样式

`<style scoped>` 会给元素加唯一属性（`data-v-xxx`），选择器自动拼上它，只作用于当前组件。

子组件的**根元素**会同时带上父组件的 scoped 属性（父组件想给子组件根节点改样式就靠这个），要往下穿透用 `:deep()`：

```vue
<style scoped>
/* 穿透到子组件内部 */
:deep(.child-class) { color: red }

/* 不加 scoped 的用 :global()，或者另写一个 <style> */
:global(.global-class) { font-size: 14px }
</style>
```

### data 必须是函数的原因

选项式 API 的 `data` 写成函数，是因为每个实例都要拿到**一份新的对象**；写成对象字面量的话，同一个组件的所有实例共享同一份数据。组合式 API 用 `ref` / `reactive` 天然隔离，没这个问题：

```js
// 选项式：必须是函数
export default {
  data() { return { count: 0 } }
}
```

```vue
<!-- 组合式：每次调用 setup 都是新的一份 -->
<script setup>
import { ref } from 'vue'
const count = ref(0)
</script>
```

## 生命周期

![vue生命周期流程图.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/vue/vue%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%E6%B5%81%E7%A8%8B%E5%9B%BE.webp)

### 钩子对照

| 选项式 API | 组合式 API | 时机 |
|---|---|---|
| `beforeCreate` / `created` | 无（`setup` 替代） | 实例创建、数据初始化 |
| `beforeMount` | `onBeforeMount` | 挂载前，模板已编译、DOM 还没生成 |
| `mounted` | `onMounted` | 挂载完成，DOM 可读可操作 |
| `beforeUpdate` | `onBeforeUpdate` | 数据变了、DOM 还没更新 |
| `updated` | `onUpdated` | DOM 已更新 |
| `beforeUnmount` | `onBeforeUnmount` | 卸载前，还能拿到 DOM |
| `unmounted` | `onUnmounted` | 卸载完成，清理定时器/订阅 |

```vue
<script setup>
import { onMounted, onUpdated, onUnmounted } from 'vue'

onMounted(() => {
  console.log('DOM 已就绪，可以发起请求、初始化图表')
})

onUpdated(() => {
  console.log('DOM 已随数据更新')
})

onUnmounted(() => {
  console.log('清理定时器、取消请求、解绑事件')
})
</script>
```

### 父子组件的执行顺序

挂载是**子先父后**，卸载是**父先子后**：

```text
挂载：父 setup → 父 beforeMount → 子 setup → 子 beforeMount → 子 mounted → 父 mounted
更新：父 beforeUpdate → 子 beforeUpdate → 子 updated → 父 updated
卸载：父 beforeUnmount → 子 beforeUnmount → 子 unmounted → 父 unmounted
```

所以父组件的 `onMounted` 里，子组件已经挂完了 —— 要拿子组件暴露的 DOM 或方法，这里是最早的安全时机。反过来，在父的 `onMounted` 里初始化「会触发子组件更新」的状态，会让子组件多走一次更新。

### 什么时候用哪个

- `onMounted`：发首屏请求、初始化图表/地图、量尺寸；
- `onUpdated`：**尽量别用**。它每次更新都跑，在里面改数据会再触发更新，很容易绕成环路。确实要「等 DOM 更新完做一件事」，用 `nextTick`；
- `onUnmounted`：清定时器、取消请求、解绑事件总线、释放第三方实例；
- `onBeforeUnmount`：需要在 DOM 还在时做清理（比如销毁依赖容器的编辑器实例）。

## 状态管理

### 先选方案

| 场景 | 用什么 |
|---|---|
| 组件自己用 | `ref` / `reactive` |
| 父子之间 | `props` 下行 + `emit` 上行 |
| 跨几层但只有一两条数据（主题、语言、当前用户） | `provide` / `inject` |
| 全局、多页面共享、要持久（登录态、购物车） | **Pinia** |
| 两个互不相识的组件偶尔通个信 | `mitt` 事件总线 |
| 刷新后还要在（token、偏好） | `localStorage` + `watch` 同步 |

原则：能用 `props` 就别上库，能用一个 Pinia store 就别拆三个。`provide/inject` 只解决「传得深」，不解决「谁都能改」。

### provide / inject

```vue
<!-- 祖先组件：提供 -->
<script setup>
import { provide, ref } from 'vue'

const theme = ref('dark')
provide('theme', theme)                          // 响应式数据
provide('changeTheme', (v) => { theme.value = v }) // 方法
</script>
```

```vue
<!-- 任意后代：注入 -->
<script setup>
import { inject } from 'vue'

const theme = inject('theme')
const changeTheme = inject('changeTheme', () => {}) // 第二个参数是默认值
</script>
```

注意：`provide` 的值如果**不是响应式的**，后代拿到的是快照。要么 provide 一个 `ref`，要么 provide 一个 `readonly` 包装后的响应式对象。

### Pinia

Vue 3 推荐 Pinia 替代 Vuex：没有 mutation，模块不用嵌套，TS 推导直接可用。

```bash
npm install pinia
```

```js
// src/stores/index.js
import { createPinia } from 'pinia'
export default createPinia()
```

```js
// main.js
import pinia from './stores'
app.use(pinia)
```

定义 store，两种写法等价，组合式写法更贴近 `<script setup>`：

```js
// src/stores/user.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// 选项式
export const useUserStore = defineStore('user', {
  state: () => ({ name: '张三', age: 18, token: '' }),
  getters: {
    fullInfo: (state) => `${state.name} - ${state.age}岁`,
  },
  actions: {
    setToken(token) { this.token = token },
    async fetchUserInfo() {
      const res = await fetch('/api/user')
      const data = await res.json()
      this.name = data.name
    },
  },
})

// 组合式（推荐）
export const useCounterStore = defineStore('counter', () => {
  const count = ref(0)
  const doubleCount = computed(() => count.value * 2)
  const increment = () => { count.value++ }
  const incrementAsync = async () => {
    await new Promise(resolve => setTimeout(resolve, 1000))
    count.value++
  }
  return { count, doubleCount, increment, incrementAsync }
})
```

用的时候：

```vue
<script setup>
import { useUserStore, useCounterStore } from '@/stores'

const userStore = useUserStore()
const counterStore = useCounterStore()

counterStore.count         // 读 state
counterStore.doubleCount   // 读 getter
counterStore.increment()   // 调 action

userStore.$patch({ name: '李四', age: 20 })   // 批量改
userStore.$patch((state) => { state.age += 1 }) // 函数式改
userStore.$reset()
userStore.$subscribe((mutation, state) => {
  console.log('state 变化', mutation, state)
})
</script>
```

解构 store 会丢响应式，要解构用 `storeToRefs(userStore)`。store 里的 action 可以直接互相调用，跨 store 也一样（`useOtherStore()` 拿实例）。

### 事件总线 mitt

Vue 3 移除了实例上的 `$on` / `$emit`，要事件总线就装第三方：

```bash
npm install mitt
```

```js
// utils/bus.js
import mitt from 'mitt'
export default mitt()
```

```vue
<!-- 发送方 -->
<script setup>
import bus from '@/utils/bus'
bus.emit('msg', '跨组件消息')
</script>

<!-- 接收方 -->
<script setup>
import bus from '@/utils/bus'
import { onMounted, onUnmounted } from 'vue'

const handler = (msg) => console.log('收到', msg)
onMounted(() => bus.on('msg', handler))
onUnmounted(() => bus.off('msg', handler)) // 不解绑就是内存泄漏 + 重复响应
</script>
```

事件总线只适合「临时、低频、一对多」的通知。它的问题是没有类型、没有状态、谁都能改，数据一多就该换 Pinia。

### 持久化

`localStorage` 是同步的、非响应式的。想让它跟 Vue 的响应式联动，要么在 store 里包一层 `watch` 写回，要么直接上 `pinia-plugin-persistedstate`：

```js
// 手写：store 里双向同步
watch(user, (val) => localStorage.setItem('user', JSON.stringify(val)), { deep: true })
```

## 路由

### 为什么需要前端路由

后端路由是「请求 → 服务端拼模板 → 返回整页」：SEO 友好，但每次跳转都整页刷新。

单页面应用（SPA）只有一个 HTML，页面切换靠 JS 换组件，于是带来两个新问题：刷新/前进后退记不住位置，以及只有一个 URL、爬虫拿到的是空壳。前端路由就是为了解决这两条而出现的 —— 它要能**改 URL 但不再向服务器请求**，同时**监听到 URL 变化并执行对应操作**。

| 特性 | 单页应用（SPA） | 多页应用（MPA） |
|---|---|---|
| 页面跳转 | 无刷新，JS 切换组件 | 整页刷新，请求新 HTML |
| 路由控制 | 前端路由（Vue Router） | 后端路由（服务端返回页面） |
| 性能 | 首次加载慢，之后快 | 首次加载快，之后慢 |
| SEO | 差（要预渲染/SSR） | 好 |
| 复杂度 | 高（前端路由 + 状态管理） | 低 |

### hash 与 history

两种模式都是「改地址栏但不整页刷新」，区别在于改的是 URL 的哪一段、刷新时浏览器向服务端要什么。

**hash 模式**：`https://example.com/#/user/1`，路由信息全在 `#` 后面。`#` 后面的内容不会发给服务器，所以不会引起刷新；变化会触发 `hashchange` 事件、也会进历史记录。优点是兼容到 IE8、不用服务端配合；缺点是地址带 `#`、做不了 SSR 和预渲染、不利于收录。

**history 模式**：用 HTML5 的两个 API 改地址，不发请求。

```js
history.pushState(state, title, url)    // 新增一条历史记录
history.replaceState(state, title, url) // 替换当前记录
history.state                           // 读回 state
```

`history` 变化不发事件，所以要监听变化来源：点前进/后退（`popstate`）、点 `<a>`、代码里调 `pushState` / `replaceState`。刷新时浏览器会真的按当前路径请求服务端，**服务端必须有回退**，否则 404：

```nginx
server {
  listen 80;
  server_name your-domain.com;
  root /path/to/dist;
  index index.html;

  # 解决 history 路由刷新 404
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

Apache 用 `.htaccess` 的 `FallbackResource /index.html`，Netlify / Vercel 有 SPA 回退开关。

| | hash | history |
|---|---|---|
| 地址外观 | 带 `#` | 干净 |
| 刷新 | `#` 后不发请求，总是命中同一个 HTML | 按当前路径请求，服务端必须有回退 |
| 监听方式 | `hashchange` | `popstate` + 拦截 `pushState` / `replaceState` |
| 服务端 | 不需要 | 需要 `try_files` 之类的回退 |
| SEO | 差 | 好（配合 SSR 更好） |

### 配置 Vue Router

```bash
npm install vue-router
```

```js
// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/Home.vue'
import NotFind from '@/views/NotFind.vue'

const routes = [
  { path: '/', name: 'Home', component: Home },
  {
    path: '/user/:id?',                        // 动态路由参数，? 表示可选
    name: 'User',
    component: () => import('@/views/User.vue'), // 懒加载，首屏不背这个包
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('@/views/About.vue'),
    meta: { requiresAuth: true },              // 路由元信息，守卫里读
  },
  { path: '/:pathMatch(.*)*', component: NotFind }, // Vue Router 4 的 404 写法
  { path: '/redirect', redirect: '/home' },
]

const router = createRouter({
  // history: createWebHashHistory(), // hash 模式
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const token = localStorage.getItem('token')
  if (to.meta.requiresAuth && !token) return '/login' // 返回路径即跳转
})

export default router
```

Vue Router 3 的 `path: '*'` 在 Vue Router 4 里已经不认了，必须写 `/:pathMatch(.*)*`。

### 传参与导航

```vue
<template>
  <!-- query：多参数、刷新不丢、地址栏可见，适合筛选条件 -->
  <router-link :to="{ name: 'User', query: { id: 1, tab: 'info' } }">
    用户页（query）
  </router-link>

  <!-- params：路径的一部分，必须先在路由里声明 :id -->
  <router-link :to="{ name: 'User', params: { id: 1 } }">
    用户页（params）
  </router-link>
</template>
```

```vue
<script setup>
import { useRouter, useRoute } from 'vue-router'

const router = useRouter() // 路由器实例，用来跳转
const route = useRoute()   // 当前路由信息，用来读参数

route.query.id     // query 参数
route.params.id    // params 参数

router.push({ name: 'User', query: { id: 1 } })
router.replace('/')     // 不留下历史记录
router.go(-1)           // 后退一步
</script>
```

### 路由守卫

```js
// 全局：登录校验
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !localStorage.getItem('token')) return '/login'
})

// 全局后置：改标题、埋点
router.afterEach((to) => {
  document.title = to.meta.title ?? '默认标题'
})
```

```vue
<!-- 组件内：离开前确认 -->
<script setup>
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

onBeforeRouteLeave(() => {
  return window.confirm('确定离开吗？') // 返回 false 取消导航
})

// /user/1 → /user/2，组件复用，只有参数变了
onBeforeRouteUpdate((to) => {
  console.log('参数更新', to.params.id)
})
</script>
```

组合式 API 里守卫直接写在 `setup` 里，不需要 `next(vm => ...)` 拿实例 —— 那个写法是选项式时代为了访问 `this` 才有的。

### 部署到子路径

项目挂在 `https://example.com/app/` 而不是域名根时，`createWebHistory()` 默认按 `/` 算，首屏匹配不到任何路由，页面是空的：

```js
const router = createRouter({
  // vite 里 base: '/app/' 时，BASE_URL 就是 '/app/'
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})
```

nginx 的 `location` 和回退目标也要跟着写 `location /app/ { try_files $uri $uri/ /app/index.html; }`。

另外别把 `createWebHistory` 和 vite 的 `base: './'` 混着用：相对资源路径按当前文档 URL 解析，深链接 `/app/user/1` 刷新时 `./assets/...` 会变成 `/app/user/assets/...`。history 模式给绝对前缀，`'./'` 留给 hash 模式。

## 生态与 UI 库

### Element Plus

Vue 3 项目里最常用的一套组件库，表格、表单、弹窗、日期选择器都齐。[组件文档](https://element-plus.org/zh-CN/component/overview.html)

```bash
npm install element-plus
```

全量引入（简单，但整包进构建）：

```js
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'

createApp(App).use(ElementPlus).mount('#app')
```

按需引入（推荐，体积小很多）：

```js
// vite.config.js
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({ resolvers: [ElementPlusResolver()] }),
    Components({ resolvers: [ElementPlusResolver()] }),
  ],
})
```

之后组件直接用，不再手写 import：

```vue
<template>
  <el-button type="primary" @click="submit">提交</el-button>
  <el-input v-model="keyword" placeholder="搜索" />
  <el-table :data="rows">
    <el-table-column prop="name" label="姓名" />
    <el-table-column prop="age" label="年龄" />
  </el-table>
</template>
```

暗色模式要额外引一份变量，并在 `<html>` 上切 `dark` 类：

```js
import 'element-plus/theme-chalk/dark/css-vars.css'
document.documentElement.classList.toggle('dark')
```

### 同类别选

| 库 | 适合 |
|---|---|
| **Element Plus** | 后台管理、表格表单密集 |
| **Ant Design Vue** | 与 antd 视觉一致，React 项目迁过来顺手 |
| **Naive UI** | 全量 TS 编写，主题变量最灵活 |
| **Vuetify** | 要 Material Design 那一套 |

## 开发环境与工程化

### 创建项目

Vite 是当前标准，选 Vue + TS：

```bash
npm create vite@latest project-name -- --template vue-ts
cd project-name && npm install && npm run dev
```

老项目还在用 vue-cli，命令是 `vue create project-name`（全局装 `@vue/cli`），启动 `npm run serve`。两者区别只在构建器，组件写法完全一样。

### 目录结构

```text
VUE-DEMO
├── node_modules
├── public                  # 原样拷贝的静态文件
│   └── index.html          # 模板（vite 用它当入口）
├── src
│   ├── assets              # 会被处理的静态资源（图片、字体）
│   ├── components          # 公共组件
│   ├── views               # 页面级组件（配路由用）
│   ├── App.vue             # 根组件
│   └── main.js             # 入口，最先执行
├── index.html              # vite 的项目入口在根目录
├── vite.config.js          # 构建配置
└── package.json
```

vue-cli 项目的 `index.html` 在 `public/` 下，配置文件是 `vue.config.js`、`babel.config.js`；vite 项目反过来，这些差异不影响写代码。

### main.js 与插件机制

```js
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import pinia from './stores'

const app = createApp(App)
app.use(router)   // 插件
app.use(pinia)
app.mount('#app') // 替代 Vue 2 的 new Vue({ el: '#app' })
```

组件和插件是两回事：

- **组件**：可复用的 UI 单元，`app.component()` 全局注册，或局部 import；
- **插件**：扩展应用能力的工具（路由、状态管理、UI 库），实现一个 `install(app, options)` 方法，用 `app.use()` 安装。

```js
// 自定义插件
const MyPlugin = {
  install(app, options) {
    app.component('MyComponent', /* 组件定义 */)
    app.directive('my-focus', /* 指令定义 */)
    app.config.globalProperties.$utils = options.utils
  },
}

app.use(MyPlugin, { utils: {} })
```

### 构建与多环境

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "build:dev": "vite build --mode development",
  "build:pro": "vite build --mode production"
}
```

开发模式带热更新与详细警告，产物大；生产模式会压缩、去调试代码、按需拆包。常用配置：

```js
// vite.config.js
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

export default defineConfig({
  plugins: [vue()],
  base: './',        // 相对路径，解决子目录部署后白屏
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
})
```

`base: './'` 只适合 hash 路由或纯静态；用 history 路由时要写绝对前缀（见上面「部署到子路径」）。

环境变量用 `.env` 文件，只有 `VITE_` 前缀的会注入客户端：

```bash
# .env.production
VITE_API_BASE=https://api.example.com
```

```js
console.log(import.meta.env.VITE_API_BASE) // 代码里这样取
```

`import.meta.env.DEV` / `.PROD` / `.MODE` 是内置的。不要把密钥写进 `VITE_` 变量 —— 它会被打进前端产物，谁都能看到。

## 其他

### HTML 转 Vue

现成的 HTML 页面（登录页、活动页、老后台）有两种收编方式：

1. **iframe 嵌入**：最快，样式与脚本完全隔离，缺点是父子通信、路由、尺寸都要额外处理；
2. **改写成组件**：把 HTML 拆进 `<template>`，`<style>` 搬进 `<style scoped>`，脚本里的 DOM 操作换成响应式状态。日常更推荐这条，尤其是有 AI 帮忙的时候。

iframe 的最小用法：

```vue
<template>
  <div style="width: 100%; height: 100%">
    <iframe :src="src" frameborder="0" style="width: 100%; height: 100%" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const src = ref('')
onMounted(() => {
  // 把外层页面的查询参数透传给内嵌页面
  src.value = `/legacy/register/index.html${window.location.search}`
})
</script>
```

### Nuxt

Vue 的服务端渲染框架，对应 React 那边 Next.js：文件路由、自动导入、SSR/SSG、服务端接口。要 SEO 或首屏性能、又不想自己搭 SSR 时用它；纯后台项目不需要。

### 常见坑

- **解构丢响应式**：`const { count } = state` 拿到的是普通值，用 `storeToRefs` / `toRefs`。
- **`ref` 忘了 `.value`**：脚本里必须写，模板里不用。
- **`watch` 监听 `reactive` 深层属性不触发**：用 getter 或 `{ deep: true }`。
- **`v-for` 用 index 当 `key`**：删除/排序时节点复用错，输入框内容会串位。
- **`v-if` 和 `v-for` 同级**：拿不到循环变量，先过滤数据或套 `template`。
- **history 路由上线 404**：服务端没配回退，或 `base` 与部署子路径不一致。
- **改了数据立刻读 DOM**：DOM 是异步更新的，用 `await nextTick()`。
- **事件总线不解绑**：组件卸载后仍在响应，`onUnmounted` 里 `bus.off`。
