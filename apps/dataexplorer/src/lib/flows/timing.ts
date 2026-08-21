/** Per-node wall-clock timing collected during a flow run. */

/** Marker so console formatting can render a timeline table instead of an Object tree. */
export const FLOW_TIMING_KIND = 'flowTiming' as const

export type FlowTimingLogRow = {
  nodeId: string
  name: string
  type: string
  status: string
  durationMs: number | null
  /** Share of total run time 0–100 (null when unknown). */
  percent: number | null
  durationLabel: string
}

export type FlowTimingLogData = {
  __kind: typeof FLOW_TIMING_KIND
  title: string
  totalMs: number
  totalLabel: string
  rows: FlowTimingLogRow[]
  text: string
}

export function isFlowTimingLogData(value: unknown): value is FlowTimingLogData {
  return (
    value != null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (value as { __kind?: unknown }).__kind === FLOW_TIMING_KIND &&
    Array.isArray((value as { rows?: unknown }).rows)
  )
}

export type FlowNodeTiming = {
  nodeId: string
  name: string
  type: string
  status: string
  startedAt?: number
  endedAt?: number
  /** Wall ms while running (or until capture if still in flight). */
  durationMs?: number
}

export type FlowTimingSnapshot = {
  runStartedAt: number
  capturedAt: number
  /** Elapsed since run start. */
  totalMs: number
  nodes: FlowNodeTiming[]
}

export type TimingReportOptions = {
  title?: string
  /** Include pending / skipped nodes (default false). */
  includePending?: boolean
  sort?: 'order' | 'duration' | 'name'
}

export type TimingReport = {
  text: string
  totalMs: number
  title: string
  rows: FlowTimingLogRow[]
  snapshot: FlowTimingSnapshot
  logData: FlowTimingLogData
}

function statusEmoji(status: string, percent: number | null): string {
  if (percent != null && percent >= 40) return '🔥'
  switch (status) {
    case 'error':
      return '❌'
    case 'running':
    case 'paused':
      return '⏳'
    case 'skipped':
      return '⏭'
    case 'pending':
      return '·'
    default:
      return '✓'
  }
}

/** Human-readable duration (ms / s). */
export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1000) return `${Math.round(ms)}ms`
  if (ms < 10_000) return `${(ms / 1000).toFixed(2)}s`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  const sec = Math.round(ms / 1000)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}m ${s}s`
}

export function buildTimingSnapshot(args: {
  runStartedAt: number
  now?: number
  nodes: Array<{
    id: string
    name: string
    type: string
    status: string
    startedAt?: number
    endedAt?: number
  }>
}): FlowTimingSnapshot {
  const capturedAt = args.now ?? Date.now()
  const runStartedAt = args.runStartedAt
  return {
    runStartedAt,
    capturedAt,
    totalMs: Math.max(0, capturedAt - runStartedAt),
    nodes: args.nodes.map((n) => {
      const startedAt = n.startedAt
      const endedAt = n.endedAt
      let durationMs: number | undefined
      if (startedAt != null) {
        durationMs = Math.max(0, (endedAt ?? capturedAt) - startedAt)
      }
      return {
        nodeId: n.id,
        name: n.name,
        type: n.type,
        status: n.status,
        startedAt,
        endedAt,
        durationMs,
      }
    }),
  }
}

/** Format a console-friendly timeline (+ structured rows). */
export function buildTimingReport(
  snapshot: FlowTimingSnapshot,
  options: TimingReportOptions = {}
): TimingReport {
  const includePending = options.includePending === true
  const sort = options.sort ?? 'order'
  const title = (options.title ?? 'Timeline').trim() || 'Timeline'
  const totalMs = snapshot.totalMs
  const totalLabel = formatDurationMs(totalMs)

  let nodes = snapshot.nodes.filter((n) => {
    if (n.type === 'note') return false
    if (includePending) return true
    return (
      n.status === 'done' || n.status === 'error' || n.status === 'running' || n.status === 'paused'
    )
  })

  if (sort === 'duration') {
    nodes = [...nodes].sort((a, b) => (b.durationMs ?? -1) - (a.durationMs ?? -1))
  } else if (sort === 'name') {
    nodes = [...nodes].sort(
      (a, b) => a.name.localeCompare(b.name) || a.nodeId.localeCompare(b.nodeId)
    )
  }

  const nameWidth = Math.min(28, Math.max(10, ...nodes.map((n) => n.name.length)))

  const rows: FlowTimingLogRow[] = nodes.map((n) => {
    const durationMs = n.durationMs ?? null
    const percent =
      durationMs != null && totalMs > 0
        ? Math.min(100, Math.round((durationMs / totalMs) * 1000) / 10)
        : null
    let durationLabel: string
    if (durationMs == null) {
      durationLabel = n.status === 'pending' ? 'pending' : n.status === 'skipped' ? 'skipped' : '—'
    } else {
      durationLabel = formatDurationMs(durationMs)
      if (n.status === 'error') durationLabel += ' ✗'
      else if (n.status === 'running' || n.status === 'paused') durationLabel += ' …'
    }
    return {
      nodeId: n.nodeId,
      name: n.name,
      type: n.type,
      status: n.status,
      durationMs,
      percent,
      durationLabel,
    }
  })

  const lines = [
    `⏱ ${title} · ${totalLabel} total · ${rows.length} block${rows.length === 1 ? '' : 's'}`,
    ...rows.map((r) => {
      const pct = r.percent == null ? '' : ` (${Math.round(r.percent)}%)`
      return `  ${statusEmoji(r.status, r.percent)} ${r.name.padEnd(nameWidth)}  ${r.durationLabel.padStart(8)}${pct}`
    }),
  ]
  const text = lines.join('\n')

  const logData: FlowTimingLogData = {
    __kind: FLOW_TIMING_KIND,
    title,
    totalMs,
    totalLabel,
    rows,
    text,
  }

  return {
    text,
    totalMs,
    title,
    rows,
    snapshot,
    logData,
  }
}
