import { retainLastLogEntries } from '~/lib/log-retention'
import { slimUnknown } from './slim-run-state'
import type { FlowRunLogEntry } from './types'

export const VERBOSE_NODE_LOG_KIND = 'verboseNode' as const

export type VerboseNodeLogPhase = 'running' | 'done' | 'error' | 'cancelled'

export type VerboseNodeLogPayload = {
  __kind: typeof VERBOSE_NODE_LOG_KIND
  phase: VerboseNodeLogPhase
  nodeType: string
  nodeName: string
  inputs?: unknown
  outputs?: unknown
  durationMs?: number
  error?: string
}

export function isVerboseNodeLogPayload(data: unknown): data is VerboseNodeLogPayload {
  if (data == null || typeof data !== 'object' || Array.isArray(data)) return false
  const rec = data as { __kind?: unknown; phase?: unknown }
  return rec.__kind === VERBOSE_NODE_LOG_KIND && typeof rec.phase === 'string'
}

export function verboseNodeLogData(
  fields: Omit<VerboseNodeLogPayload, '__kind'>
): VerboseNodeLogPayload {
  return {
    __kind: VERBOSE_NODE_LOG_KIND,
    phase: fields.phase,
    nodeType: fields.nodeType,
    nodeName: fields.nodeName,
    inputs: fields.inputs === undefined ? undefined : slimUnknown(fields.inputs),
    outputs: fields.outputs === undefined ? undefined : slimUnknown(fields.outputs),
    durationMs: fields.durationMs,
    error: fields.error,
  }
}

export function upsertRunLog(
  log: FlowRunLogEntry[],
  entry: FlowRunLogEntry,
  limit: number
): FlowRunLogEntry[] {
  const index = log.findIndex((item) => item.id === entry.id)
  if (index < 0) return retainLastLogEntries(log.concat(entry), limit)
  const next = log.slice()
  next[index] = { ...next[index], ...entry }
  return next
}
