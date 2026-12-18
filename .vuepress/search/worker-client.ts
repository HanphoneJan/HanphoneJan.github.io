/**
 * 主线程侧的搜索 worker 管理。
 *
 * 生命周期沿用原 search-helper 的思路：第一次打开弹窗创建共享 worker，
 * 弹窗关闭后按 workerIdleTimeout 空闲销毁；worker 崩溃/加载失败时把未完成
 * 请求全部 reject 并丢弃实例，下次搜索重建（弹窗会显示错误和重试按钮）。
 * 请求 id 用自增计数器，避免 Date.now() 同毫秒碰撞。
 */
import { SEARCH_OPTIONS, getSearchWorkerUrl } from './config'
import type { SearchResponse, SearchResult } from './types'

export interface SearchWorker {
  search: (query: string, tokens: string[]) => Promise<SearchResult[]>
  terminate: () => void
}

const CANCELED_MESSAGE = 'Canceled because of new search request.'
const TERMINATED_MESSAGE = 'Worker has been terminated.'
const FAILED_MESSAGE = 'Search Worker failed to load or crashed.'
const MAX_TIMER_DELAY = 2_147_483_647

export const isWorkerTerminatedError = (error: unknown): boolean =>
  error instanceof Error && error.message === TERMINATED_MESSAGE

interface Pending {
  id: number
  resolve: (results: SearchResult[]) => void
  reject: (error: Error) => void
}

const createSearchWorker = (onFailure: (error: Error) => void): SearchWorker => {
  const worker = new Worker(getSearchWorkerUrl())

  let pending: Pending | null = null
  let workerError: Error | null = null
  let requestId = 0

  const rejectPending = (error: Error): void => {
    const current = pending
    pending = null
    current?.reject(error)
  }

  worker.addEventListener(
    'message',
    (event: MessageEvent<SearchResponse>) => {
      const message = event.data
      if (!message || message.type !== 'search' || !pending) return
      if (message.id !== pending.id) return
      const current = pending
      pending = null
      if (message.error) {
        current.reject(new Error(message.error))
      } else {
        current.resolve(message.results)
      }
    },
  )

  worker.addEventListener('error', (event) => {
    console.warn('Search Worker error:', event)
    workerError = new Error(FAILED_MESSAGE)
    rejectPending(workerError)
    onFailure(workerError)
  })

  worker.addEventListener('messageerror', (event) => {
    console.warn('Search Worker message error:', event)
    rejectPending(
      new Error('Failed to deserialize the response of the search worker.'),
    )
  })

  return {
    search: (query: string, tokens: string[]): Promise<SearchResult[]> => {
      if (workerError) return Promise.reject(workerError)

      return new Promise<SearchResult[]>((resolve, reject) => {
        if (pending) {
          const previous = pending
          pending = null
          previous.reject(new Error(CANCELED_MESSAGE))
        }

        requestId += 1
        const id = requestId
        pending = {id, resolve, reject}

        try {
          worker.postMessage({type: 'search', id, query, tokens})
        } catch (error) {
          pending = null
          reject(error instanceof Error ? error : new Error(String(error)))
        }
      })
    },

    terminate: (): void => {
      worker.terminate()
      workerError = new Error(TERMINATED_MESSAGE)
      rejectPending(workerError)
    },
  }
}

let sharedWorker: SearchWorker | null = null
let idleTimer: ReturnType<typeof setTimeout> | null = null

export const cancelWorkerIdleTermination = (): void => {
  if (idleTimer === null) return
  clearTimeout(idleTimer)
  idleTimer = null
}

export const terminateSearchWorker = (): void => {
  cancelWorkerIdleTermination()
  const worker = sharedWorker
  sharedWorker = null
  worker?.terminate()
}

export const scheduleWorkerIdleTermination = (
  timeout: number = SEARCH_OPTIONS.workerIdleTimeout,
): void => {
  cancelWorkerIdleTermination()
  if (!sharedWorker) return
  if (!Number.isFinite(timeout) || timeout > MAX_TIMER_DELAY) return
  if (timeout <= 0) {
    terminateSearchWorker()
    return
  }
  idleTimer = setTimeout(() => {
    idleTimer = null
    terminateSearchWorker()
  }, timeout)
}

export const getSearchWorker = (): SearchWorker => {
  if (!sharedWorker) {
    const worker: SearchWorker = createSearchWorker(() => {
      if (sharedWorker === worker) sharedWorker = null
      worker.terminate()
    })
    sharedWorker = worker
  }
  return sharedWorker
}
