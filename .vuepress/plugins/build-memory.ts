/**
 * 构建期内存观测 + Vite 双端构建串行化。
 *
 * VuePress 的 `@vuepress/bundler-vite` 会用
 * `Promise.all([build(clientConfig), build(serverConfig)])`
 * 同时跑客户端与 SSR 两份 Vite 构建；两份都要各自吃一整张模块图，
 * 峰值接近两者之和，很容易把 15GB 的桌面机压进 swap。
 *
 * 这里用一个模块级队列把两份构建的编译阶段串起来：先进入 `buildStart`
 * 的那份拿锁，另一份等它 `closeBundle` 释放后再开始。Vite 8 的插件上下文
 * 每次 hook 都会换对象，但 `this.environment.name` 在 client / ssr 两次
 * 构建间是稳定的（实测 client 与 ssr），所以按 environment 名字记锁。
 *
 * 同时打几行 RSS / 进程峰值（`resourceUsage().maxRSS`），方便校准
 * `scripts/build.sh` 里的 V8 堆上限与 cgroup 预算。
 *
 * 另一个主要内存来源是 plugin-vue 的模块级 SFC descriptor 缓存：VuePress
 * 在同一进程里连续跑 client + SSR 并渲染 1400+ 页，它不释放，实测能占掉
 * 2GB+ 堆并在渲染阶段 OOM。清理由 patches/@vitejs__plugin-vue@6.0.10.patch
 * 的 `closeBundle` 负责；升级该依赖时要重新验证。
 */

interface ViteHookContext {
  environment?: {name?: string}
}

const MB = 1024 * 1024

const toMb = (bytes: number): number => Math.round(bytes / MB)
const memoryDetail = (): string => {
  const m = process.memoryUsage()
  return `rss ${toMb(m.rss)}MB · heap ${toMb(m.heapUsed)}/${toMb(m.heapTotal)}MB · external ${toMb(m.external)}MB`
}
// Linux 上 resourceUsage().maxRSS 的单位是 KB；整个进程生命周期内只增不减
const peakRssMb = (): number => toMb(process.resourceUsage().maxRSS * 1024)

let queue: Promise<void> = Promise.resolve()
const lockHolders = new Map<string, () => void>()

const labelOf = (ctx: ViteHookContext): string =>
  ctx.environment?.name ?? 'unknown'

// 需要 NODE_OPTIONS 带 `--expose-gc`；没有就静默跳过（CI 可能未带）
const collectGarbage = (): boolean => {
  const gc = (globalThis as {gc?: () => void}).gc
  if (typeof gc !== 'function') return false
  gc()
  return true
}

const releaseLock = (label: string): void => {
  const release = lockHolders.get(label)
  if (!release) return
  lockHolders.delete(label)
  release()
}

export const serializeViteBuildsPlugin = () => ({
  name: 'hanphone:serialize-vite-builds',
  apply: 'build' as const,

  async buildStart(this: ViteHookContext) {
    const label = labelOf(this)
    const previous = queue
    let release!: () => void
    queue = new Promise<void>((resolve) => {
      release = resolve
    })
    await previous
    lockHolders.set(label, release)
    collectGarbage()
    console.log(
      `[build-memory] ${label} bundle start · ${memoryDetail()} · peak ${peakRssMb()}MB`,
    )
  },

  buildEnd(this: ViteHookContext, error?: unknown) {
    // 失败时 Vite 不保证还会走到下一次 `closeBundle` 的同一状态；这里兜底
    // 释放，避免另一份构建永远等下去（成功时留给 closeBundle，确保输出写完）。
    if (!error) return
    const label = labelOf(this)
    if (!lockHolders.has(label)) return
    console.log(
      `[build-memory] ${label} bundle failed · ${memoryDetail()} · peak ${peakRssMb()}MB`,
    )
    collectGarbage()
    releaseLock(label)
  },

  closeBundle(this: ViteHookContext) {
    const label = labelOf(this)
    if (!lockHolders.has(label)) return
    console.log(
      `[build-memory] ${label} bundle done · ${memoryDetail()} · peak ${peakRssMb()}MB`,
    )
    // 串行化的关键：第一份构建结束后立刻回收，别把它的堆带进第二份构建
    if (collectGarbage()) {
      console.log(`[build-memory] ${label} after gc · ${memoryDetail()}`)
    }
    releaseLock(label)
  },
})

export const buildMemoryPlugin = () => {
  const log = (phase: string): void => {
    console.log(
      `[build-memory] ${phase} · ${memoryDetail()} · peak ${peakRssMb()}MB`,
    )
  }
  let timer: ReturnType<typeof setInterval> | undefined
  return {
    name: 'hanphone-build-memory',
    onInitialized: (app?: {env?: {isBuild?: boolean}}) => {
      log('initialized')
      if (!app?.env?.isBuild) return
      const trace = process.env.HANPHONE_BUILD_TRACE === '1'
      // 定时 GC：Vite 构建内部与 SSR 逐页渲染都会留下大量可回收垃圾；
      // 默认堆上限较低时要靠它及时回收，否则堆先顶到上限。
      if (typeof (globalThis as {gc?: () => void}).gc === 'function') {
        timer = setInterval(() => {
          ;(globalThis as {gc?: () => void}).gc?.()
          if (trace) log('tick')
        }, trace ? 2000 : 5000)
        timer.unref()
      }
    },
    onPrepared: () => {
      collectGarbage()
      log('prepared')
    },
    onGenerated: () => {
      if (timer) {
        clearInterval(timer)
        timer = undefined
      }
      log('generated')
    },
  }
}
