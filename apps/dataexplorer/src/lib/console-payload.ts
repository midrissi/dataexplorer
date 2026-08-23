import { parseLoggedBody } from './console-redact'

let worker: Worker | null = null
let workerBusy = false
let workerFailed = false

function getWorker(): Worker | null {
  if (workerFailed) return null
  if (typeof Worker === 'undefined') return null
  if (worker) return worker
  try {
    worker = new Worker(new URL('./console-payload.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.addEventListener('error', () => {
      workerFailed = true
      workerBusy = false
      worker = null
    })
    return worker
  } catch {
    workerFailed = true
    return null
  }
}

function canUsePayloadWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof Worker === 'function'
  )
}

/** Parse/redact a logged HTTP body off the main thread when a worker is free. */
export function summarizeLoggedBody(
  text: string,
  contentType: string,
  truncated: boolean
): Promise<unknown> {
  if (!canUsePayloadWorker()) {
    return Promise.resolve(parseLoggedBody(text, contentType, truncated))
  }
  const instance = getWorker()
  if (!instance || workerBusy) {
    if (workerBusy) return Promise.resolve({ truncated: true })
    return Promise.resolve(parseLoggedBody(text, contentType, truncated))
  }

  workerBusy = true
  return new Promise((resolve) => {
    const finish = (body: unknown) => {
      instance.removeEventListener('message', onMessage)
      clearTimeout(timer)
      workerBusy = false
      resolve(body)
    }
    const onMessage = (event: MessageEvent<{ body: unknown }>) => {
      finish(event.data.body)
    }
    const timer = setTimeout(() => {
      finish(parseLoggedBody(text, contentType, truncated))
    }, 50)
    instance.addEventListener('message', onMessage)
    instance.postMessage({ text, contentType, truncated })
  })
}

