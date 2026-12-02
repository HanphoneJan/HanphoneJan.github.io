---
title: TypeScript 使用笔记
sidebar_position: 3
description: 类型收窄的优先级、any 的代价、接口与泛型怎么选，以及几个 VSCode 里的假报错。
---

## 类型精度的优先级

写类型时按这个顺序退让，越靠前越好：

```text
精确的接口 > 泛型 > 联合类型 > unknown > 类型断言 > any
```

- **精确接口**：能写 `{ id: number; name: string }` 就别写 `object`
- **泛型**：`function first<T>(arr: T[]): T | undefined` 比返回 `any` 好，也比写十个重载好
- **联合类型**：`'idle' | 'loading' | 'done'` 比 `string` 好，配合 `switch` 能自动收窄
- **unknown**：外部输入（`JSON.parse`、`fetch` 的响应）用它，强制你先做类型判断
- **类型断言**：`as` 是「我知道得比你多」，用错时编译期不报错、运行时才炸
- **any**：一旦用了，它会在整个调用链上传染，后面所有检查都失效

## 接口 vs 类型别名

- `interface` 可以声明合并、可以被 `extends`，适合描述**对象形状**
- `type` 能表达联合、交叉、映射类型，适合描述**组合关系**
- 团队里二选一即可，别混着用同一层的东西

## 封装的常见写法

请求和响应的类型成对定义，别在调用处临时 `as`：

```ts
interface ApiResult<T> {
  code: number
  message: string
  data: T
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url)
  return ((await res.json()) as ApiResult<T>).data
}

// 调用处拿到的是具体类型，不是 any
const user = await get<User>('/api/user/1')
```

## VSCode 里的假报错

「找不到名称 "div"」「找不到名称 "describe"」这类，多半不是代码问题：

1. 确认 `tsconfig.json` 的 `lib` 里有 `DOM`（前端）
2. 确认 `types` 里有 `node` 或对应测试框架的类型（后端 / 测试）
3. 工作区打开的是子目录而不是仓库根，导致 `tsconfig` 没被识别 —— 把 VSCode 的工作区切到根目录
4. 仍不行时重启 TS 服务：`Ctrl+Shift+P` → `TypeScript: Restart TS Server`

## any 的代价与替代

`any` 是双向兼容的：任何值都能赋给它，它也能赋给任何类型。代价是类型检查在这一格断开，而且会顺着属性访问、函数返回值继续扩散：

```ts
let user: any = { sister: { name: 'sisterAn' } }
let sister = user.sister // any
sister.hello()          // 不存在的属性也照样编译通过
```

由此丢掉的是改接口时的全量提示：重命名、换参数只能靠测试和肉眼，`any` 连 `null` / `undefined` 都不防。

**什么时候不得不写**：第三方库没有类型声明又暂时不想补 `.d.ts`；从 JS 迁移、还没理清形状的模块；`strict` 关闭时 `catch (e)` 的 `e`。这些地方尽量只让 `any` 停在边界处，取到值就立刻收窄或断言成具体类型，别让它当函数返回值继续往下传。

替代写法：

- **`unknown`**：可以接任何值，但用之前必须判断类型，适合 `JSON.parse`、`postMessage`、第三方回调这类外部输入
- **`never`**：表示「不可能有值」，用于穷尽检查 —— `switch` 的 `default` 里把值赋给 `never`，以后给联合类型加成员时这里会编译报错
- **泛型**：入参与返回值有关系时用它，`function first<T>(arr: T[]): T | undefined` 既保留关系又不用写一堆重载
- **`Record<string, unknown>`**：只关心「是个对象」时用它，比 `any` 安全，取值仍需判断
