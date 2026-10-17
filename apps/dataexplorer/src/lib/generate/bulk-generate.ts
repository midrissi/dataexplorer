import { CREATE_ENTITIES_BATCH_SIZE } from '~/lib/api/constants'
import { prepareRowsChunk, prepareTemplateChunk, type SchemaAttr } from './prepare-rows'
import {
  BULK_PREPARE_CHUNK_SIZE,
  type BulkPrepareRequest,
  type BulkPrepareResponse,
  prepareEnvFromRequest,
} from './protocol'

export { BULK_PREPARE_CHUNK_SIZE }

export type BulkGenerateProgress = {
  phase: 'preparing' | 'creating'
  current: number
  total: number
}

export type BulkGenerateSpec = {
  template?: Record<string, unknown>
  count?: number
  entities?: Record<string, unknown>[]
  env: Record<string, string>
  lists: Record<string, readonly string[]>
  attributes: ReadonlyArray<SchemaAttr>
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

function listsForPost(lists: Record<string, readonly string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(lists)) out[key] = [...value]
  return out
}

function canUseWorker(): boolean {
  return (
    typeof window !== 'undefined' && typeof Worker === 'function' && typeof document !== 'undefined'
  )
}

async function yieldToUi(): Promise<void> {
  await new Promise<void>((resolve) => {
    if (typeof scheduler !== 'undefined' && 'yield' in scheduler) {
      void (scheduler as { yield: () => Promise<void> }).yield().then(() => resolve())
      return
    }
    setTimeout(resolve, 0)
  })
}

function prepareOnMain(req: BulkPrepareRequest): BulkPrepareResponse {
  const ctx = prepareEnvFromRequest(req)
  return req.mode === 'template'
    ? prepareTemplateChunk(req.template, req.count, ctx)
    : prepareRowsChunk(req.rows, ctx)
}

type WorkerHandle = {
  post: (req: BulkPrepareRequest) => Promise<BulkPrepareResponse>
  terminate: () => void
}

function startWorker(): WorkerHandle | null {
  if (!canUseWorker()) return null
  try {
    const worker = new Worker(new URL('./bulk-generate.worker.ts', import.meta.url), {
      type: 'module',
    })
    let failed = false
    worker.addEventListener('error', () => {
      failed = true
    })
    return {
      post: (req) =>
        new Promise((resolve, reject) => {
          if (failed) {
            reject(new Error('worker failed'))
            return
          }
          const onMessage = (event: MessageEvent<BulkPrepareResponse>) => {
            cleanup()
            resolve(event.data)
          }
          const onError = (event: ErrorEvent) => {
            cleanup()
            reject(event.error ?? new Error(event.message || 'worker failed'))
          }
          const cleanup = () => {
            worker.removeEventListener('message', onMessage)
            worker.removeEventListener('error', onError)
          }
          worker.addEventListener('message', onMessage)
          worker.addEventListener('error', onError)
          worker.postMessage(req)
        }),
      terminate: () => worker.terminate(),
    }
  } catch {
    return null
  }
}

/**
 * Expand + resolve entity templates in chunks (worker when available).
 * Never materializes the full N-row array on the caller; each chunk is handed to `onChunk`.
 */
export async function prepareBulkEntities(
  spec: BulkGenerateSpec,
  options: {
    chunkSize?: number
    signal?: AbortSignal
    preferWorker?: boolean
    onProgress?: (current: number, total: number) => void
    onChunk: (
      rows: Record<string, unknown>[],
      meta: { current: number; total: number }
    ) => Promise<void>
  }
): Promise<{ unresolved: string[] }> {
  const chunkSize = Math.max(1, options.chunkSize ?? CREATE_ENTITIES_BATCH_SIZE)
  const unresolved: string[] = []
  const seen = new Set<string>()
  const addUnresolved = (keys: string[]) => {
    for (const key of keys) {
      if (seen.has(key)) continue
      seen.add(key)
      unresolved.push(key)
    }
  }

  const attributes = spec.attributes.map((attr) => ({ name: attr.name, type: attr.type }))
  const lists = listsForPost(spec.lists)
  const env = spec.env

  const template = spec.template
  const templateCount =
    template && typeof spec.count === 'number' && Number.isFinite(spec.count)
      ? Math.max(0, Math.floor(spec.count))
      : 0
  const sourceRows = spec.entities
  const total = templateCount > 0 ? templateCount : (sourceRows?.length ?? 0)

  if (total === 0) return { unresolved }

  const handle = options.preferWorker === false ? null : startWorker()
  let auto: Record<string, number> = {}

  const runChunk = async (req: BulkPrepareRequest): Promise<BulkPrepareResponse> => {
    if (!handle) return prepareOnMain(req)
    try {
      return await handle.post(req)
    } catch {
      return prepareOnMain(req)
    }
  }

  try {
    if (template && templateCount > 0) {
      for (let offset = 0; offset < templateCount; offset += chunkSize) {
        throwIfAborted(options.signal)
        const count = Math.min(chunkSize, templateCount - offset)
        options.onProgress?.(offset, total)
        const result = await runChunk({
          mode: 'template',
          template,
          count,
          env,
          lists,
          attributes,
          auto,
        })
        auto = result.auto
        addUnresolved(result.unresolved)
        const current = offset + result.rows.length
        options.onProgress?.(current, total)
        await options.onChunk(result.rows, { current, total })
        await yieldToUi()
      }
      return { unresolved }
    }

    const rows = sourceRows ?? []
    for (let offset = 0; offset < rows.length; offset += chunkSize) {
      throwIfAborted(options.signal)
      const slice = rows.slice(offset, offset + chunkSize)
      options.onProgress?.(offset, total)
      const result = await runChunk({
        mode: 'rows',
        rows: slice,
        env,
        lists,
        attributes,
        auto,
      })
      auto = result.auto
      addUnresolved(result.unresolved)
      const current = offset + result.rows.length
      options.onProgress?.(current, total)
      await options.onChunk(result.rows, { current, total })
      await yieldToUi()
    }
    return { unresolved }
  } finally {
    handle?.terminate()
  }
}
