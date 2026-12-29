---
title: HTML / CSS / JS 速查
sidebar_position: 1
description: 三件套的语法速查：标签与语义化、选择器与布局、DOM 与事件，以及 ES6 版本脉络与 Proxy/Reflect 元编程。
---
内容主要参考自：[html css js（这一篇就够了） - 小liii - 博客园](https://www.cnblogs.com/xxctx/p/18426729)

面经：[前端面试 HTML篇_w3cschool](https://www.w3cschool.cn/web_interview/web_interview-5pv93ptv.html)

语法速查：[HTML 速查表 | LabEx](https://labex.io/cheatsheets/zh/html)
## HTML：网页的结构骨架

HTML（超文本标记语言）是构建网页的基础，通过**标签+属性**定义网页结构，核心是「语义化」（用有意义的标签描述内容）。
### HTML基础结构
```html
<!DOCTYPE html>  <!-- 声明HTML5文档 -->
<html lang="zh"> <!-- 根元素，lang指定语言 -->
<head>
    <meta charset="UTF-8"> <!-- 字符编码 -->
    <meta name="viewport" content="width=device-width, initial-scale=1.0"> <!-- 适配移动端 -->
    <title>页面标题</title> <!-- 浏览器标签标题 -->
</head>
<body>
    <!-- 可见内容写在这里 -->
</body>
</html>
```
### 常用标签分类
| 类别       | 核心标签                          | 说明                     |
|------------|-----------------------------------|--------------------------|
| 文本       | h1-h6、p、br、hr                  | 标题、段落、换行、分隔线 |
| 列表       | ul/ol + li                        | 无序列表/有序列表        |
| 链接/媒体  | a(href/target)、img(src/alt)      | 超链接、图片             |
| 表格       | table > tr > td/th                | 表格行、单元格、表头     |
| 表单       | form、input(type/value)、button   | 表单容器、输入框、按钮   |
| 语义化标签 | header、nav、main、section、footer | 提升可访问性和SEO        |

### HTML属性
- 通用属性：`id`（唯一标识）、`class`（类名，可多个）、`style`（内联样式）
- 专属属性：`a`的`href`/`target`、`img`的`src`/`alt`、`input`的`type`/`placeholder`

### HTML关键概念
- 注释：`<!-- 注释内容 -->`（仅开发者可见）
- 元素类型：块级元素（占整行，如div/p）、行内元素（占内容宽，如span/a）

## CSS：网页的样式美化

CSS（层叠样式表）分离内容与样式，通过「选择器+属性:值」控制元素外观和布局。

### CSS基础语法与使用方式
#### CSS语法结构
```css
选择器 {
    属性1: 值1;
    属性2: 值2; /* 注释 */
}
```

#### 3种应用方式（优先级：内联 > 内部 > 外部）
1. 内联样式：`<div style="color: red;">`
2. 内部样式：`<head><style>div { color: red; }</style></head>`
3. 外部样式：`<link rel="stylesheet" href="style.css">`

### ⭐CSS选择器（优先级：ID > 类 > 元素 > 通配符）

| **选择器** | **格式**                                    | **优先级权重**        |
| ------- | ----------------------------------------- | ---------------- |
| id选择器   | \#id                                      | 100              |
| 类选择器    | .classname                                | 10               |
| 属性选择器   | a[ref=“eee”]                              | 10               |
| 伪类选择器   | li:last-child                             | 10               |
| 标签选择器   | div                                       | 1                |
| 伪元素选择器  | li:after                                  | 1                |
| 相邻兄弟选择器 | h1+p                                      | 0                |
| 子选择器    | ul>li                                     | 0                |
| 后代选择器   | li a                                      | 0                |
| 通配符选择器  | *                                         | 0                |

### CSS样式属性
#### ⭐CSS布局
- 盒模型：`width/height`、`margin`（外边距）、`padding`（内边距）、`border`（边框）
  - `box-sizing: content-box/border-box`：默认情况下，`box-sizing` 属性的值为 `content-box`，在这种模式下，`width` 和 `height` 只应用于内容区域。`border-box``width` 和 `height` 包括内容区域、内边距和边框，推荐使用。
- 定位：`position: static/relative/absolute/fixed/sticky`
  - `relative`：相对自身原位置偏移（保留文档流）
  - `absolute`：相对最近定位父元素（脱离文档流）
  - `fixed`：相对浏览器窗口（固定不动）
- 弹性布局（Flex）：`display: flex`
  - 主轴对齐：`justify-content`（center/space-between）
  - 交叉轴对齐：`align-items`（center/stretch）
- 网格布局（Grid）：`display: grid`
  - 定义行列：`grid-template-columns: 1fr 2fr`
- 响应式：`@media (max-width: 600px) { ... }`（适配小屏幕）

#### ⭐CSS样式
- 文本：`color`、`font-size`、`font-family`、`text-align`、`line-height`
- 背景：`background-color`、`background-image`
- 显示：`display: block/inline/inline-block/none`
- 文本溢出：`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`（省略号）

### CSS特性
#### 动画与过渡
animation动画、transition过渡、transform变换（rotate/scale）、linear-gradient渐变
- 过渡：`transition: background-color 0.5s ease`（hover时平滑变化）
- 动画：`@keyframes 动画名 { 0% { ... } 100% { ... } }` + `animation: 动画名 2s infinite`
#### 继承与优先级
- 继承：部分属性（如color）会继承父元素值，margin/padding不继承
- 优先级：内联样式 > ID > 类 > 元素；`!important` 强制最高优先级
#### CSS变量
`:root { --color: red; }` + `div { color: var(--color); }`

## JavaScript：语言与交互

JS 是脚本语言，在浏览器里主要用来操作 DOM 实现动态交互；它自己还有一套逐年演进的语法，所以这一章既有 DOM、事件、异步，也有「ES6 是什么」和 Proxy / Reflect。
- **核心语法**：变量（let/const/var）、数据类型（基本类型+引用类型）、运算符、控制结构（if-else/for/switch）
- **函数特性**：声明/表达式、箭头函数（无this绑定）、闭包（数据私有）、作用域（全局/函数/块级）
- **DOM操作**：选择（querySelector）、改内容（innerHTML）、改样式（classList）、操节点（appendChild）
- **事件处理**：addEventListener绑定、事件流（捕获→目标→冒泡）、事件委托（优化性能）
- **语言版本与元编程**：ES5 到 ES2015+ 的演进脉络、Proxy / Reflect 的拦截机制，见下面两节
### ⭐JS的DOM操作
![DOM树示例图.webp](https://file.hanphone.cn/gh/HanphoneJan/public-pictures/frontend/DOM%E6%A0%91%E7%A4%BA%E4%BE%8B%E5%9B%BE.webp)

#### JS获取DOM元素
```javascript
// 常用方法（推荐querySelector/querySelectorAll）
document.getElementById("id"); // 获取单个元素
document.getElementsByClassName("class"); // 获取类数组
document.querySelector(".class"); // 获取第一个匹配元素
document.querySelectorAll("div"); // 获取所有匹配元素（NodeList）
```

#### JS修改DOM元素
```javascript
let div = document.querySelector("div");
// 修改内容
div.textContent = "纯文本"; // 推荐（安全）
div.innerHTML = "<span>带HTML</span>"; // 可插入标签（注意XSS）
// 修改属性
div.setAttribute("class", "new-class");
div.removeAttribute("class");
// 修改样式
div.style.color = "red"; // 内联样式
div.classList.add("active"); // 操作类名（推荐）
div.classList.toggle("active"); // 切换类名
```

#### JS创建/删除DOM元素
```javascript
// 创建
let newDiv = document.createElement("div");
newDiv.textContent = "新元素";
document.body.appendChild(newDiv); // 添加到页面
// 删除
document.body.removeChild(newDiv);
// 克隆
let clone = newDiv.cloneNode(true); // true=深度克隆（包含子元素）
```

### JS事件处理
#### （1）绑定/移除事件
```javascript
let btn = document.querySelector("button");
function handleClick() {
    console.log("点击了按钮");
}
btn.addEventListener("click", handleClick); // 绑定
btn.removeEventListener("click", handleClick); // 移除
```

#### （2）常见事件类型
- 鼠标：`click`、`mouseover`、`mouseout`
- 键盘：`keydown`、`keyup`
- 表单：`submit`、`input`、`change`
- 窗口：`resize`、`scroll`、`load`

#### （3）事件优化
- 事件委托：利用冒泡，将事件绑定到父元素（减少监听数）
  ```javascript
  document.querySelector(".parent").addEventListener("click", (e) => {
      if (e.target.tagName === "BUTTON") { // 只响应按钮点击
          console.log("按钮被点击");
      }
  });
  ```
- 阻止默认行为/冒泡：`e.preventDefault()`、`e.stopPropagation()`

### ⭐JS异步编程
#### （1）回调函数（基础）
```javascript
setTimeout(() => {
    console.log("1秒后执行");
}, 1000);
```
![回调函数机制示例图.webp](https://file.hanphone.cn/gh/HanphoneJan/public-pictures/frontend/%E5%9B%9E%E8%B0%83%E5%87%BD%E6%95%B0%E6%9C%BA%E5%88%B6%E7%A4%BA%E4%BE%8B%E5%9B%BE.webp)

#### （2）Promise（解决回调地狱）
Promise **用固定规范封装了回调逻辑**，核心新增了「微任务队列」机制：
- 核心结构：Promise 内部依然依赖回调函数（如 executor 函数的 resolve/reject），但将回调分为 `onFulfilled`（成功）和 `onRejected`（失败）两类，解决了回调地狱的嵌套问题；
- 微任务特性：Promise 的 `then/catch/finally` 回调会被推入**微任务队列**（优先级高于宏任务），这是它与普通回调函数的核心区别；
```javascript
let promise = new Promise((resolve, reject) => {
    // 异步操作
    setTimeout(() => resolve("成功"), 1000);
});
promise.then(res => console.log(res)).catch(err => console.error(err));
```
![js的promise状态图.webp](https://file.hanphone.cn/gh/HanphoneJan/public-pictures/frontend/js%E7%9A%84promise%E7%8A%B6%E6%80%81%E5%9B%BE.webp)

#### （3）async/await（语法糖，更简洁）
Async/Await 完全基于 Promise 实现，没有任何新的底层机制，只是将 Promise 的链式调用（then/catch）转化为 “同步风格” 的语法。
```javascript
async function fetchData() {
    try {
        let res = await new Promise(resolve => setTimeout(() => resolve("数据"), 1000));
        console.log(res);
    } catch (err) {
        console.error(err);
    }
}
fetchData();
```

### JS的常用API
- 窗口操作：`window.innerWidth`、`window.scrollTo(0, 0)`、`window.open()`
- 定时器：`setTimeout`/`setInterval` + `clearTimeout`/`clearInterval`
- 表单操作：`input.value`（读取/设置值）、`form.checkValidity()`（验证）

### 语言版本：ES5、ES6、ES2015+

这一段回答「ES6 是什么」，以及为什么到现在还有配置在写 `target: es5`。

**ECMAScript 是规范，JavaScript 是实现。** ECMA-262 定义语法、类型、内建对象；V8、SpiderMonkey、JavaScriptCore 是各自的实现。实现在语言之上再挂一套宿主 API —— 浏览器给 DOM/BOM，Node.js 给 `fs`、`net`。所以「JavaScript」实际是 ECMAScript + 宿主 API，说「ES6 的 `Proxy`」是在说语言规范里新增的东西，和 Vue、和浏览器都没有关系。

**ES6 就是 ES2015。** 2015 年之前按序号命名（ES1 … ES5），从 2015 年起改成按年份：ES2015 即 ES6、ES2016 即 ES7，一年一版。日常口语里的「ES6」常被当成「ES2015 之后所有新语法」的总称，严谨写法是 **ES6+** 或 **ES2015+**。

| 版本 | 年份 | 能记住的几样东西 |
|---|---|---|
| ES5 | 2009 | `"use strict"`、`JSON`、`forEach/map/filter`、`Object.defineProperty` |
| ES2015（ES6） | 2015 | `let`/`const`、箭头函数、`class`、模板字符串、解构、默认参数、`Promise`、模块、`Map`/`Set`、`Symbol`、迭代器与生成器、`Proxy`/`Reflect` |
| ES2016 | 2016 | `**` 幂运算、`Array.prototype.includes` |
| ES2017 | 2017 | `async`/`await`、`Object.entries/values`、字符串补白 |
| ES2018 | 2018 | 异步迭代 `for await...of`、对象展开/剩余、`Promise.finally` |
| ES2019 | 2019 | `flat`/`flatMap`、`Object.fromEntries` |
| ES2020 | 2020 | 可选链 `?.`、空值合并 `??`、`BigInt`、动态 `import()` |
| ES2021 | 2021 | 逻辑赋值运算符（`&&=`、`??=`）、`replaceAll` |
| ES2022 | 2022 | 顶层 `await`、class 字段与私有 `#x`、`Object.hasOwn`、`.at()` |
| ES2023 | 2023 | `findLast`、`toSorted`/`toReversed`/`toSpliced`、`Array.prototype.with` |
| ES2024 起 | 2024+ | `Object.groupBy`、`Map.groupBy`、`Promise.withResolvers`，之后每年小步增补 |

**语法能降级，API 不能。** babel 做的是「把新语法改写成旧语法能表达的等价写法」：箭头函数改成 `function`、`const` 改成 `var`、`class` 改成原型链。但 `Proxy`、`Reflect`、`Map`、`Set`、`Promise` 是**运行时提供的对象**，没有等价的旧写法，只能靠 polyfill 补一个实现 —— 而 `Proxy` 的拦截能力无法用 ES5 模拟，所以连 polyfill 都补不了。这也是「Vue 3 不支持 IE11」的真正原因：不是不想兼容，是语言层面做不到。

查目标环境看三处：`browserslist`（package.json 里一行，babel / postcss / autoprefixer 都读它）、[caniuse.com](https://caniuse.com/)、tsconfig 的 `target` 与 `lib`（前者决定编译产物，后者决定类型检查时你认为有哪些内建对象）。

### ES6+ 常用特性

每条标了「解决什么」，不熟的按顺序看。

```javascript
// 1. 块级作用域：let/const 替代 var，循环里的回调不再共享同一个变量
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i)); // 0 1 2

// 2. 解构赋值：按位置/名称取值，替代一层层 obj.a
const { name, age = 18 } = user;
const [first, ...others] = array;

// 3. 模板字符串：拼字符串不用加号，还能直接换行
const message = `Hello ${name}, you are ${age} years old`;

// 4. 箭头函数：不绑定自己的 this，回调里不用再写 const self = this
const add = (a, b) => a + b;

// 5. 展开运算符：浅拷贝与合并，改状态时全靠它造新对象
const newArray = [...array1, ...array2];
const newObj = { ...obj1, ...obj2 };

// 6. 可选链与空值合并：只在 null/undefined 时短路，0 和 '' 不会被误判
const city = user?.address?.city;
const nickname = username ?? 'Guest';

// 7. 数组方法：map 转换、filter 筛选、reduce 归约，替代手写 for 循环
const doubled = numbers.map(n => n * 2);
const adults = users.filter(u => u.age >= 18);
const sum = numbers.reduce((acc, n) => acc + n, 0);
```

没写进上面代码块的，按用途记住就行：

- **`class`**：原型继承的语法糖，`extends` / `super` / `static`；真正的私有字段 `#x` 是 ES2022 才有的。
- **`Promise` / `async` / `await`**：异步的两种写法，机制在 [浏览器原理](./浏览器原理.md) 的事件循环里。
- **模块 `import` / `export`**：为什么它和 `require` 同时存在、`Cannot use import statement outside a module` 怎么解，见 [CommonJS 与 ES 模块](./CommonJS与ES模块.md)。
- **`Map` / `Set` / `WeakMap` / `WeakSet`**：`Map` 的键可以是任意类型（对象也行），`Set` 天然去重；`Weak*` 不阻止垃圾回收，用来挂元数据。
- **`Symbol`**：唯一且不可变的键，框架用它藏内部属性；`Symbol.iterator` 是迭代器协议的入口。
- **迭代器与生成器**：`for...of`、展开、解构能作用于任何实现了 `Symbol.iterator` 的对象；`function*` + `yield` 把状态机写成顺序代码。
- **`Proxy` / `Reflect`**：见下一节。

### 元编程：Proxy 与 Reflect

**元编程**指让程序操作程序自己。平时你读写对象属性，元编程让你**拦截**这些读写，在中间插一段逻辑。ES6 给了配套的两件工具：`Proxy` 造一个可拦截操作的替身，`Reflect` 把语言内部的那些操作暴露成普通函数。

#### Proxy：给对象套一层替身

`new Proxy(target, handler)` 返回代理对象，所有对它的操作先经过 `handler` 里同名的 trap（陷阱函数），trap 决定放行、改写还是拒绝。

```js
const target = { count: 0 }

const proxy = new Proxy(target, {
  get(t, key, receiver) {
    console.log(`读 ${String(key)}`)
    return Reflect.get(t, key, receiver)
  },
  set(t, key, value, receiver) {
    console.log(`写 ${String(key)} = ${value}`)
    return Reflect.set(t, key, value, receiver)
  },
})

proxy.count       // 读 count
proxy.count = 1   // 写 count = 1
target.count      // 1 —— 代理不复制数据，改的还是 target
```

13 个 trap 与它们对应的一次操作：

| trap | 什么时候触发 |
|---|---|
| `get` / `set` | `obj.x`、`obj.x = 1`、`obj.x++` |
| `has` | `key in obj` |
| `deleteProperty` | `delete obj.x` |
| `ownKeys` | `Object.keys(obj)`、`for...in`、对象展开 |
| `getOwnPropertyDescriptor` / `defineProperty` | 两个同名的 `Object` 方法 |
| `getPrototypeOf` / `setPrototypeOf` | 原型读写、`instanceof` |
| `isExtensible` / `preventExtensions` | `Object.isExtensible`、`Object.freeze` |
| `apply` / `construct` | `fn()`、`new Fn()`，**traps 的是调用本身，不是属性** |

几条必须知道的性质：

- **代理对象和 target 不是同一个对象**，`proxy !== target`，数据仍然存在 target 上。
- **只代理一层**：`proxy.user.name = 'x'` 里的 `user` 是普通对象，这次赋值不经过 trap。Vue 必须在 `get` 里把读到的对象再包一层代理，原因就在这里。
- **只能代理对象**，`new Proxy(1, {})` 直接 `TypeError`。
- **`Map` / `Set` / `Date` 的内部槽不走 trap**：在代理上调用 `proxy.get(k)` 时 `this` 是代理，内建方法会报 `incompatible receiver`，得在 `get` 里把方法绑回 target —— Vue 的集合类型处理器专门处理这件事。
- **可撤销**：`Proxy.revocable(target, handler)` 返回 `{ proxy, revoke }`，`revoke()` 之后代理上的任何操作都抛 `TypeError`。

#### Reflect：把内部方法变成函数

`Reflect` 不是构造函数，也不能 `new`，只有 13 个静态方法，与 Proxy 的 13 个 trap 一一对应：

| 分组 | 方法 | 对应的内部操作 |
|---|---|---|
| 属性读写 | `Reflect.get` / `Reflect.set` | `[[Get]]` / `[[Set]]` |
| | `Reflect.has` / `Reflect.deleteProperty` | `[[HasProperty]]` / `[[Delete]]` |
| | `Reflect.ownKeys` | `[[OwnPropertyKeys]]` |
| 属性描述符 | `Reflect.getOwnPropertyDescriptor` / `Reflect.defineProperty` | 同名内部方法 |
| 原型 | `Reflect.getPrototypeOf` / `Reflect.setPrototypeOf` | `[[GetPrototypeOf]]` / `[[SetPrototypeOf]]` |
| 可扩展性 | `Reflect.isExtensible` / `Reflect.preventExtensions` | 同名内部方法 |
| 调用与构造 | `Reflect.apply` / `Reflect.construct` | `[[Call]]` / `[[Construct]]` |

和 `Object.*` 的差别（面试常问）：

| | `Reflect` | `Object` |
|---|---|---|
| 失败时 | 返回 `false`，不抛错 | `defineProperty` / `setPrototypeOf` 失败抛 `TypeError` |
| 参数不是对象 | `get` / `set` 等抛 `TypeError` | `Object.getPrototypeOf(1)` 返回包装对象，不报错 |
| 构造调用 | `Reflect.construct(Fn, args, NewTarget)` 能改 `new.target` | 没有对应能力 |
| 定位 | 只做「操作」一件事，配套 Proxy 使用 | 杂糅工具函数（`Object.assign`、`Object.keys`） |

另外 `Reflect.get(target, key, receiver)` 的第三个参数是 `this` 的落点。普通函数能用 `fn.call(thisArg)` 指定 `this`，而属性读取的 `this` 只能靠 `receiver` 指定，这是它存在的第三个理由（前两个是「不抛错」「与 trap 签名对齐」）。

#### handler 里为什么写 Reflect.get(target, key, receiver)

因为**直接 `target[key]` 会让访问器属性（getter）里的 `this` 落回 target**：

```js
const raw = {
  first: '张',
  last: '三',
  get full() {
    return this.first + this.last   // this 决定读谁
  },
}

const proxy = new Proxy(raw, {
  get(target, key, receiver) {
    return Reflect.get(target, key, receiver) // ✅ this === 代理/派生对象
    // return target[key]                     // ❌ this === raw
  },
})

const child = Object.create(proxy)
child.first = '李'
child.last = '四'

child.full // 上一种写法得 '李四'，注释掉的写法得 '张三'
```

`child.full` 沿原型链找到代理，trap 收到的 `receiver` 是 `child`，`Reflect.get(raw, 'full', child)` 于是让 getter 里的 `this` 是 `child`，读到子对象覆盖后的字段。换成 `target[key]`，`this` 被钉死在 `raw` 上，继承链上的覆盖全部读不到。

Vue 的响应式就是靠这个：`reactive()` 的 `get` 里必须写 `Reflect.get(target, key, receiver)`，否则 getter 内部读到的属性不会被 `track` 收集，改它不触发更新。

#### 不变量：唯一会运行时抛 TypeError 的地方

trap 里怎么写都行，但不能违反代理的**内部方法不变量**（invariant）—— 语言要保证代理对外像个正常对象。常见的几条：

- target 上的属性如果**不可写且不可配置**，`get` 必须返回它原本的值；
- `ownKeys` 返回的键必须**包含所有不可配置的自有键**；
- `getOwnPropertyDescriptor` 对不可配置属性必须返回与 target 一致的描述符，不能报 `undefined`；
- target 不可扩展时，`ownKeys` 不能报出 target 上不存在的键。

违反时报错长这样：

```text
TypeError: 'get' on proxy: property 'x' is a read-only and non-configurable
data property on the proxy target but the proxy did not return its actual value
```

这也是 trap 里一律用 `Reflect.xxx` 的最后一个理由：它天然满足这些约束，同时保留了改写余量。

#### 用途

- **响应式**：Vue 3 的 `reactive()` 用 `get` 收集依赖、`set` 触发更新。
- **校验**：`set` 里检查类型与范围，不合法就 `return false`（严格模式下会抛 `TypeError`，调用方能立刻发现）。
- **默认值与日志**：`get` 里对不存在的键返回默认值，或者埋点记录属性访问。
- **只读包装**：`set` / `deleteProperty` 一律拒绝，比 `Object.freeze` 更可控（freeze 之后 target 自己也改不了）。
- **负索引数组**：`get` 里把 `arr[-1]` 翻译成 `arr[arr.length - 1]`。

`Proxy` 不是免费的：每次属性访问都多一次函数调用，所以库内部通常用 `WeakMap` 缓存「原对象 → 代理」，同一个对象只代理一次，原对象被回收时代理一起走。

### 性能优化技巧
#### 防抖
高频触发事件时，函数仅在最后一次触发后延迟执行，中途触发重置计时。
```javascript
// 防抖函数：高频触发时仅最后一次触发后延迟执行目标函数
function debounce(func, wait) {
  // 存储定时器ID，用于清除和重置计时
  let timeout;
  // 返回包装后的函数，接收原事件的参数
  return function executedFunction(...args) {
    // 定义延迟执行的逻辑：清除定时器并执行目标函数
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    // 每次触发都清除之前的定时器，重置计时
    clearTimeout(timeout);
    // 重新设置定时器，等待指定时间后执行later
    timeout = setTimeout(later, wait);
  };
}
```

#### 节流
指定时间内高频触发事件时，函数仅执行一次，控制执行频率。比如：
- 滚动条滚动（比如监听滚动加载数据、计算滚动位置）
- 鼠标移动（mousemove）、触摸滑动（touchmove）
- 高频点击的按钮（比如点赞按钮，限制 1 秒只能点一次）
```js
// 节流函数：限制函数在指定时间内只能执行一次
function throttle(func, limit) {
  // 标记是否处于节流窗口期
  let inThrottle;
  return function() {
    // 保存事件参数和函数执行上下文
    const args = arguments;
    const context = this;
    // 若不在窗口期，执行目标函数并开启窗口期
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      // 窗口期结束后重置标记，允许下次执行
      setTimeout(() => inThrottle = false, limit);
    }
  }
}
```

#### 懒加载
页面元素（如图片）仅在进入可视区域时才加载资源，优化首屏加载性能。
```js
// 图片懒加载：仅当图片进入视口时加载真实资源
const lazyLoad = () => {
  // 获取所有带data-src属性的图片（存储真实地址）
  const images = document.querySelectorAll('img[data-src]');
  // 创建交叉观察器，监听元素是否进入视口
  const imageObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      // 元素进入视口时
      if (entry.isIntersecting) {
        const img = entry.target;
        // 将真实地址赋值给src，触发图片加载
        img.src = img.dataset.src;
        // 停止监听该图片，避免重复处理
        imageObserver.unobserve(img);
      }
    });
  });
  // 为每个图片添加监听
  images.forEach(img => imageObserver.observe(img));
};
```
