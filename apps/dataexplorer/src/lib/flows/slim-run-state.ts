const SAMPLE = 20
const MAX_SCALAR_KEYS = 16
const MAX_ARRAY = 20
const MAX_DEPTH = 4

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function isScalar(value: unknown): boolean {
  if (value == null) return true
  const t = typeof value
  return t === 'string' || t === 'number' || t === 'boolean'
}

function slimRecord(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  let n = 0
  for (const [key, value] of Object.entries(row)) {
    if (n >= MAX_SCALAR_KEYS) break
    if (!isScalar(value)) continue
    out[key] = typeof value === 'string' && value.length > 120 ? `${value.slice(0, 117)}…` : value
    n += 1
  }
  return out
}

function slimValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return '[…]'
  if (Array.isArray(value)) {
    const sample = value.slice(0, MAX_ARRAY).map((item) => slimValue(item, depth + 1))
    if (value.length <= MAX_ARRAY) return sample
    return { __truncated: true, count: value.length, sample }
  }
  if (!isPlainRecord(value)) return value
  if (Array.isArray(value.entities)) {
    const count =
      typeof value.count === 'number'
        ? value.count
        : isPlainRecord(value.pagination) && typeof value.pagination.total === 'number'
          ? value.pagination.total
          : value.entities.length
    return {
      ...slimRecord(
        Object.fromEntries(
          Object.entries(value).filter(([key]) => key !== 'entities' && key !== 'output')
        )
      ),
      dataclass: value.dataclass ?? value.__entityModel,
      count,
      created: value.created,
      dryRun: value.dryRun,
      entitySetId: value.entitySetId,
      entities: value.entities
        .slice(0, SAMPLE)
        .map((row) => (isPlainRecord(row) ? slimRecord(row) : row)),
      __truncated: value.entities.length > SAMPLE,
    }
  }
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    if (Array.isArray(child) && child.length > MAX_ARRAY) {
      out[key] = {
        __truncated: true,
        count: child.length,
        sample: child.slice(0, SAMPLE).map((item) => slimValue(item, depth + 1)),
      }
      continue
    }
    out[key] = slimValue(child, depth + 1)
  }
  return out
}

/** Copy of nodeOutputs safe to put in Zustand / postMessage (counts + small samples). */
export function slimUnknown(value: unknown): unknown {
  return slimValue(value, 0)
}

export function slimNodeOutputs(nodeOutputs: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [id, value] of Object.entries(nodeOutputs)) {
    out[id] = slimValue(value, 0)
  }
  return out
}

export function slimRunStatePartial<T extends { nodeOutputs?: Record<string, unknown> }>(
  partial: T
): T {
  if (!partial.nodeOutputs) return partial
  return { ...partial, nodeOutputs: slimNodeOutputs(partial.nodeOutputs) }
}

const PROGRESS_KEYS = [
  'runId',
  'flowId',
  'flowName',
  'status',
  'pauseReason',
  'currentNodeId',
  'currentNodeName',
  'completed',
  'total',
  'nodeStatus',
  'nodeTimings',
  'startedAt',
  'error',
  'nodeOutputs',
  'dryRun',
  'verbose',
] as const

/** Fields posted from the flow worker for the status chip / canvas (no log, item, or env). */
export function toWorkerProgressState(partial: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of PROGRESS_KEYS) {
    const value = partial[key]
    if (value === undefined) continue
    out[key] = key === 'nodeOutputs' && isPlainRecord(value) ? slimNodeOutputs(value) : value
  }
  return out
}
