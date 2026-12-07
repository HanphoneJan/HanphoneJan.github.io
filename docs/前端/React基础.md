---
title: React 基础
sidebar_position: 11
description: 三个核心（渲染与虚拟 DOM、JSX、组件化）、Hooks、useEffect 的执行时机与闭包陷阱，以及 Context 状态管理。
---
[React 官方文档](https://react.dev/)

[漫谈 react 系列(一)：初探 react 的工作过程 - 知乎](https://zhuanlan.zhihu.com/p/410865029)

## React 概念

Meta 开发的前端 JavaScript 库，核心聚焦 UI 构建，本身不是完整框架（非 MVC，只管 View 层），路由、状态管理、构建都要自己配，所以常被宽泛地叫「框架」。

### 特性

- **单向数据流**：数据 → 视图，靠 `setState` 触发重渲，不是双向绑定，出问题只往上看一层；
- **声明式**：你描述「UI 在某个状态下应该长什么样」，React 负责把 DOM 改到位，不用自己 `appendChild`；
- **组件化**：一切皆组件，高内聚、低耦合，可组合可复用；
- **高性能渲染**：虚拟 DOM + Diff，把多次状态变更合并成一次最小 DOM 更新，避免整页重排；
- **生态大**：服务端渲染（Next.js）、移动端（React Native）、桌面端都能接。

核心抽象只有一句：**组件是一个返回 UI 描述的纯函数**。

### 运行时由哪几部分组成

| 包 | 负责 |
|---|---|
| `react` | 组件模型、Hooks、元素（`createElement` / `jsx`） |
| `react-dom` | 把元素渲染成浏览器 DOM，`createRoot` / `hydrateRoot` |
| 编译器 | 把 JSX 转成 `jsx()` 调用，常见的是 babel 或 SWC |

早期教程里的 `react.production.min.js` + `babel.min.js` 那套 CDN 写法就是这三样：`babel` 在浏览器里现场把 JSX 和 ES6+ 语法翻译一遍。现在只在教学演示里用，真正的项目走 Vite / Next.js，编译在构建期完成，浏览器拿到的已经是 `jsx()` 调用。

顺带一提：`babel.min.js` 那句「将 ES6 语法转为 ES5」是浏览器兼容的时代产物。ES6 是什么、为什么有的特性（比如 `Proxy`）转不了，见 [速查页的版本一节](./HTML+CSS+JS.md)。

```jsx
// 现代入口
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')).render(<App />)
```

## 三个核心

### 1. 渲染（Render）与虚拟 DOM

React 不直接操作真实 DOM，而是让渲染函数返回一棵描述 UI 的普通 JS 对象树（虚拟 DOM），再对比新旧两棵树的差异，只把变化的部分写到真实 DOM。

![从template到dom流程机制图.webp](https://hanphone.top/gh/HanphoneJan/public-pictures/react/%E4%BB%8Etemplate%E5%88%B0dom%E6%B5%81%E7%A8%8B%E6%9C%BA%E5%88%B6%E5%9B%BE.webp)

一次更新分三步：

```text
render   → 调用组件函数，算出新的元素树（纯计算，这次结果可能被丢弃）
commit   → 把差异写到真实 DOM
effect   → DOM 更新完之后，跑副作用
```

几个容易混的名词：

- **元素（element）**：`<div />` 求值后得到的不可变对象，便宜、可随时重建；
- **Fiber**：React 16 起用来存「组件实例状态 + 工作单元」的节点，虚拟 DOM 的进化版，支持可中断渲染与优先级；
- **Diff**：只在同层比较、类型不同就整块替换、列表靠 `key` 复用 —— 所以 `key` 写错（用 index）会出现节点复用错位。

React 的 Diff 是**运行时**做的：它不知道模板里哪块会变，只能靠 `setState` 触发整个子树重新执行组件函数，再用 `memo` / `useMemo` 手动剪枝。Vue 因为有模板和响应式代理，能把这两件事挪到编译期和属性级，这是两个框架最本质的分歧。

### 2. JSX

JSX 是语法糖，`<div>hi</div>` 编译成 `jsx('div', { children: 'hi' })`，让你用 XML 的样子声明界面，替代一堆 `createElement` 调用。

```tsx
// 编译前
const el = <button className="primary">提交</button>

// 编译后（react/jsx-runtime）
import { jsx } from 'react/jsx-runtime'
const el = jsx('button', { className: 'primary', children: '提交' })
```

约定与容易错的点：

- **大写开头是组件，小写开头是原生标签**。`<Button />` 和 `<button />` 是两回事；
- **花括号里放表达式**，不能放语句：`{items.map(...)}` 可以，`{if (x) {}}` 不行；
- **属性名是驼峰**：`className`、`htmlFor`、`onClick`、`tabIndex`；
- **样式是对象**：`style={{ fontSize: 14 }}`，内联样式没有伪类和媒体查询，复杂样式还是用 CSS 或 Tailwind；
- **注释写在花括号里**：`{/* 注释 */}`；
- **返回的必须是单个根节点**（或者用 `<>...</>` 片段），返回 `null` 表示什么都不渲染。

#### 条件渲染与列表

```tsx
function List({ todos }: { todos: Todo[] }) {
  return (
    <ul>
      {/* 三元：要么 A 要么 B */}
      {todos.length === 0 ? <p>暂无待办</p> : null}

      {/* 与运算：左侧必须是布尔值。写 todos.length && ... 在为空时会渲染一个 0 */}
      {todos.length > 0 && <span>共 {todos.length} 项</span>}

      {/* 列表必须给稳定的 key，别用 index */}
      {todos.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  )
}
```

`key` 是 React 判断「这个节点还是不是原来那个」的唯一依据。用 index 时，在列表头部插入一项会让所有节点错位复用，表单输入框的内容就会串到下面 —— 这和 Vue 的 `v-for` 是同一个坑。

### 3. 组件化

React 以组件为单元，分函数组件（现在唯一推荐）和类组件（读老代码用）。

```tsx
interface GreetingProps {
  name: string
  age?: number
}

// 函数组件就是一个接收 props、返回元素的函数
function Greeting({ name, age = 18 }: GreetingProps) {
  return (
    <p>
      Hello, {name}! You are {age} years old.
    </p>
  )
}

function App() {
  return <Greeting name="Alice" age={22} />
}
```

类型写在参数上就够了，不必用 `React.FC`：它只是多一层包装，早期类型里还会让 `children` 变成隐式可选。

#### props 与 state

| | props | state |
|---|---|---|
| 来源 | 父组件传入 | 组件自己声明 |
| 可变性 | 只读，子组件不能改 | 通过 `setXxx` 修改 |
| 变化后 | 父组件重渲则子组件跟着重渲 | 触发本组件重渲 |

`props` 只读这条要守住：子组件想改就往上传（传回调函数），不要在子组件里改入参对象。数据永远**向下流动**。

内置两个特殊 prop：

- `children`：标签之间的内容，`<Card><p>hi</p></Card>` 里 `children` 就是那个 `<p>`；
- `key`：给 React 的协调提示，**不传给组件**，组件里读不到 `props.key`。

#### state 与 setState

```tsx
function Counter() {
  const [count, setCount] = React.useState(0)

  // 依赖上一次的值时必须用函数式更新
  const increment = () => setCount((prev) => prev + 1)

  return <button onClick={increment}>{count}</button>
}
```

三条必须记住的：

- **不能直接改 state**：`count++` 只是改了个局部变量，不会重渲；
- **更新是异步批处理的**：同一个事件处理里连写三次 `setCount(count + 1)`，count 只加一次，因为三次读到的都是同一次渲染的旧值；
- **对象/数组要造新的**：`setUser({ ...user, name: 'x' })`，原地修改不会触发更新。

#### 事件

React 事件用驼峰命名、传函数而不是字符串，并且是**合成事件**（统一了浏览器差异，事件对象会被复用/池化，React 17 起不再池化）。

```tsx
<button onClick={() => doSomething(id)}>删除</button>

// 受控组件：value 由 state 决定，onChange 负责更新
function SearchBox() {
  const [keyword, setKeyword] = React.useState('')
  return <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
}
```

受控组件是 React 表单的标准做法：DOM 里显示什么永远等于 state，校验、联动、重置都只改 state。

> 类组件是历史写法：`class X extends React.Component` + `this.state` + `this.setState`。读老项目时知道 `componentDidMount` / `componentDidUpdate` / `componentWillUnmount` 对应函数组件的哪个 `useEffect` 就够了，不用照五步法把函数组件改写成类。

## Hooks 核心用法

Hooks 是函数组件「接入」状态、生命周期与副作用的方式。两条铁律：

- **只能在组件或自定义 Hook 的顶层调用**，不能写在 `if` / `for` / 嵌套函数里（React 靠调用顺序对应状态）；
- **只能在 React 函数里调用**，普通工具函数里用会报错。

### useState：状态

```tsx
const [count, setCount] = React.useState(0)
const [user, setUser] = React.useState({ name: 'Bob', role: 'user' })

// 惰性初始化：只在首次渲染时执行一次，适合大计算
const [rows] = React.useState(() => buildExpensiveRows())

// 函数式更新：依赖前一次状态
setCount((prev) => prev + 1)

// 更新对象：必须造新对象，React 靠引用比较判断有没有变
setUser((prev) => ({ ...prev, role: 'admin' }))
```

`useState` 的更新是**异步且批处理**的：调完 `setCount` 立刻读 `count` 还是旧值；同一事件里的多次更新会合并成一次渲染。所以别把 setState 当赋值用。

### useEffect：副作用与生命周期

#### 为什么需要 effect

组件的渲染函数必须是**纯**的：给定 props 和 state，就该返回同样的 UI，不碰外部世界。但真实组件总要发请求、订阅、开定时器、手动测量 DOM —— 这些叫副作用，不能在渲染过程中发生（渲染可能被丢弃、重放、并发执行多次）。

`useEffect` 就是「等这次渲染提交到 DOM 之后，再执行这段副作用」的入口。

#### 一次更新发生了什么

```text
render   调用组件函数，算出新的元素树（纯计算，结果可能被丢弃）
commit   把差异写进真实 DOM
paint    浏览器绘制
effect   绘制之后执行 useEffect
         useLayoutEffect 则在 paint 之前、同步执行
```

```tsx
function Demo() {
  console.log('render')                                  // 每次渲染都打印
  React.useLayoutEffect(() => console.log('layout'))      // 提交后、绘制前
  React.useEffect(() => console.log('effect'))            // 绘制后
  return <p>hi</p>
}
```

- `useEffect` 在**绘制之后**异步执行，不阻塞画面，绝大多数副作用用它；
- `useLayoutEffect` 在**绘制之前**同步执行，用于「先测量再让用户看见」的场景（量高度、滚到某位置、避免闪烁）；
- 服务端渲染时 `useLayoutEffect` 会警告（没有 DOM），测量类逻辑要放进 effect 或判断环境。

#### 依赖数组的三种形态

```tsx
React.useEffect(() => {})              // 不传：每次渲染后都执行
React.useEffect(() => {}, [])          // 空数组：只在挂载后执行一次
React.useEffect(() => {}, [userId])    // 依赖变化才执行（Object.is 比较）
```

#### 清理函数什么时候跑

不是「组件销毁才跑」。返回的函数会在**下一次 effect 执行之前**和**组件卸载时**各跑一次：

```tsx
React.useEffect(() => {
  const id = setInterval(tick, 1000)
  return () => clearInterval(id) // 清掉上一次的定时器，再开新的
}, [roomId])
```

这样写的好处是每个 effect 自包含：建立什么就清理什么，`roomId` 变了不会留下两个定时器。开发环境的 StrictMode 会把「挂载 → 卸载 → 再挂载」走一遍，正是为了逼出漏写清理的副作用。

#### 闭包陷阱：effect 拿到的是那一次渲染的值

```tsx
function Counter() {
  const [count, setCount] = React.useState(0)

  React.useEffect(() => {
    const id = setInterval(() => {
      setCount(count + 1)      // ❌ count 永远是首次渲染的 0
    }, 1000)
    return () => clearInterval(id)
  }, [])                        // 空依赖，所以闭包捕获的是第一次渲染的 count

  return <p>{count}</p>
}
```

这个 effect 里的 `count` 是第一次渲染时的快照，定时器每秒都在把它加一，所以页面永远停在 1。两种正确写法：

```tsx
// 解法一：函数式更新，不依赖外部值
setCount((prev) => prev + 1)

// 解法二：把 count 放进依赖，effect 重新建立
React.useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000)
  return () => clearInterval(id)
}, [count])   // 每秒拆一次、建一次，能跑但很浪费
```

「必须进依赖，但进去了 effect 就重建」这类场景（比如 effect 里要调一个用了最新 state 的回调），用 React 19.2 起的 `useEffectEvent` 把「读最新值」这件事摘出去：

```tsx
const onTick = React.useEffectEvent(() => {
  console.log(`count is ${count}`) // 永远读到最新值
})

React.useEffect(() => {
  const id = setInterval(onTick, 1000)
  return () => clearInterval(id)
}, []) // onTick 不进依赖，ESLint 也不会要求
```

`useEffectEvent` 只用来处理「effect 里需要非响应式地读最新值」，不要拿它去消 lint 警告。

#### 竞态：慢请求覆盖新结果

搜索框每次输入都发请求，第 1 个请求比第 2 个晚回来，就会把新结果盖成旧结果。两件事要做：取消过期请求、忽略过期响应。

```tsx
React.useEffect(() => {
  const controller = new AbortController()
  let ignore = false

  async function load() {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
      const data = await res.json()
      if (!ignore) setResults(data) // 只认最后一次
    } catch (err) {
      if ((err as Error).name !== 'AbortError') console.error(err)
    }
  }

  load()
  return () => {
    ignore = true
    controller.abort() // 依赖一变就取消上一次
  }
}, [query])
```

#### 无限循环的三种成因

- effect 里 `setState` 而依赖数组没写 → 每次渲染都跑，每次都改 state；
- 依赖里放了**每次渲染都新建**的对象/函数（`{ a: 1 }`、`() => {}`）→ 引用永远不等，effect 每次都认为是新的；
- 本该在事件处理里做的事写进了 effect。

第三种之外，前两种的正确解法都不是「删依赖」，而是：能算的用 `useMemo` / 在渲染期直接算，必须稳定的用 `useCallback` / `useRef`。

#### 和类组件生命周期不是翻译关系

| 类组件 | 函数组件 | 说明 |
|---|---|---|
| `componentDidMount` | `useEffect(fn, [])` | 挂载后执行一次 |
| `componentDidUpdate` | `useEffect(fn, [deps])` | 依赖变化后执行，**不是**每次更新都执行 |
| `componentWillUnmount` | `useEffect` 返回的清理函数 | 卸载前执行 |

表只能用来对照，不能拿来设计：生命周期是「组件到了哪一步」，effect 是「这段副作用依赖什么」。一个关注点写一个 effect，别把三件事塞进同一个。

#### 什么时候不该用 effect

- **派生数据**：`const total = items.reduce(...)` 直接在渲染期算，或用 `useMemo`，不要 `useEffect` + `setState`；
- **用户操作**：点击、提交、输入，就在事件处理里做，那是明确知道「发生了什么」的地方；
- **响应 props 变化重置 state**：用 `key` 重新挂载组件，或在渲染期比较前后 props 后直接 `set`（React 允许渲染期改自己的 state）；
- **同步测量布局**：用 `useLayoutEffect`。

### useRef：跨渲染保留值

`useRef` 返回一个 `{ current }` 对象，改它**不触发重渲**，重新渲染时对象还是同一个。

```tsx
function RefDemo() {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const timerRef = React.useRef<NodeJS.Timeout | null>(null)
  const renderCount = React.useRef(0)

  renderCount.current++ // 记录渲染次数，但不会引起渲染

  const startTimer = () => {
    timerRef.current = setInterval(() => console.log('tick'), 1000)
  }
  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
  }

  return (
    <div>
      <input ref={inputRef} />
      <button onClick={() => inputRef.current?.focus()}>聚焦</button>
      <button onClick={startTimer}>开始</button>
      <button onClick={stopTimer}>停止</button>
    </div>
  )
}
```

两个用途：拿 DOM 节点（`ref={inputRef}`）和存「不该触发渲染的可变值」（定时器 id、上一次的值、WebSocket 实例）。

`useRef` 和 `useState` 的选择标准：这个值变了**界面要不要跟着变**。要变用 state，不要变用 ref。

### 其他常用 Hooks

- `useContext`：读跨层共享的数据，避免 props 一层层往下传；
- `useMemo` / `useCallback`：缓存计算结果 / 函数引用，配合 `memo` 剪枝重渲；
- `useReducer`：状态多、更新逻辑复杂时替代 `useState`（`dispatch({ type: 'add', payload })`）；
- `useId`：生成 SSR 安全的唯一 id，给 `label` 的 `htmlFor` 用；
- `useTransition` / `useDeferredValue`：把不紧急的更新（大列表过滤）让出去，保证输入不卡。

## 状态管理与 Context

`useState` 只管组件内部。要跨层共享（登录用户、主题、语言），用 Context，避免 props 逐层传递。

```tsx
// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, ReactNode, useMemo } from 'react'

interface User {
  id: string
  name: string
}

interface AuthContextType {
  user: User | null
  login: (name: string) => void
  logout: () => void
  isAuthenticated: boolean
}

// 默认值只用于类型提示，实际由 Provider 提供
const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)

  const login = (name: string) => {
    const mockUser = { id: Date.now().toString(), name }
    setUser(mockUser)
    localStorage.setItem('user', JSON.stringify(mockUser))
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem('user')
  }

  // 挂载时从本地存储恢复
  React.useEffect(() => {
    const saved = localStorage.getItem('user')
    if (saved) setUser(JSON.parse(saved))
  }, [])

  // value 每次渲染都是新对象会导致所有消费者重渲，用 useMemo 稳住引用
  const value = useMemo(
    () => ({ user, login, logout, isAuthenticated: !!user }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// 自定义 Hook 简化调用，顺带处理「不在 Provider 里」的情况
export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
```

用法：根组件包一层 `AuthProvider`，子组件里 `const { user, login } = useAuth()`。

Context 的可见范围由 Provider 在树里的位置决定，只有被它包裹的组件能读到。Provider 要放在最外层（`layout` / `App`），但它先于子组件初始化，别在 Provider 内部依赖子组件的东西。

三个性能相关的注意点：

- **`value` 引用要稳**：直接写 `value={{ user, login }}` 每次渲染都是新对象，所有消费者全部重渲 —— 用 `useMemo` 包；
- **拆 Provider**：一个 Context 里塞用户、主题、语言，改其中一项会让全部消费者重渲；按变化频率拆成多个；
- **Context 不是状态库**：高频更新（拖拽、输入）不要放 Context。

状态再复杂就上库：**Zustand**（轻、无 Provider）、**Redux Toolkit**（规范、生态大）、**Jotai**（原子化）。中小项目 Context 就够，别一开始就引 Redux。

## 生态与 UI 库

| 类别 | 常用 | 说明 |
|---|---|---|
| UI 组件库 | **antd** | 企业级后台首选，表格、表单、弹窗齐全 |
| 图标 | **lucide-react** / Font Awesome | 前者是按需引入的 SVG 图标集，后者图标最全 |
| 动画 | **Framer Motion**（现 motion）/ React Spring | 声明式动画，布局动画与手势支持好 |
| 图表 | **ECharts**（echarts-for-react） | 与框架无关，配置式，国内文档全 |
| Markdown | **react-markdown** + remark-gfm + rehype | 渲染 Markdown，配 `react-syntax-highlighter` 做高亮 |
| 样式 | **Tailwind CSS** / CSS Modules | Tailwind 的 preflight 会重置默认样式，接在已有站点里要注意 |

antd 的安装与用法：

```bash
npm install antd
```

```tsx
import { Button, Input } from 'antd'
import 'antd/dist/reset.css'

function App() {
  return (
    <div>
      <Button type="primary">Primary Button</Button>
      <Input placeholder="Basic usage" />
    </div>
  )
}
```

图标示例：

```tsx
// npm install lucide-react
import { Search, User, LogOut } from 'lucide-react'

export function IconDemo() {
  return (
    <div>
      <Search size={20} color="#666" />
      <User size={24} strokeWidth={1.5} />
      <LogOut size={18} />
    </div>
  )
}
```

TypeScript 项目里第三方的无类型包（如 `md5`）会报「找不到声明文件」，装 `@types/md5` 或补一个 `declare module 'md5'` 即可。

## React 其他

- **Portals**：`createPortal(children, domNode)` 把内容渲染到当前 DOM 树之外，用于弹窗、Toast、下拉层（避开 `overflow: hidden` 和 `z-index`）；
- **React.lazy + Suspense**：`lazy(() => import('./Page'))` 才是懒加载，`<Suspense fallback={<Loading />}>` 负责在它加载完成前显示占位。Suspense 本身不是「加载组件」的开关，它是一个「等异步完成」的边界；
- **错误边界**：`componentDidCatch` / `getDerivedStateFromError`（目前只有类组件能写）捕获子树渲染错误，避免整页白屏；
- **React vs React Native**：React 面向 Web，渲染目标是浏览器 DOM；React Native 面向移动端，渲染目标是原生控件。组件写法相近，但 DOM、CSS、路由完全不是一套。
