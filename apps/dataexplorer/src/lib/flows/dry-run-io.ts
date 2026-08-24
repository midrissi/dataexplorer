import { buildCreatedEntitySelectionPayload } from '~/lib/api/created-selection'
import { dryRunLogData } from './dry-run-log'
import { stampEntitiesWithDataclass } from './entity-selection'
import type { FlowIoKind, FlowIoRequest, FlowIoResponse } from './types'

export const MUTATING_FLOW_IO_KINDS = [
  'create',
  'update',
  'purge',
  'csvImport',
  'method',
  'http',
  'awaitJob',
] as const satisfies readonly FlowIoKind[]

const MUTATING = new Set<string>(MUTATING_FLOW_IO_KINDS)

export function isMutatingFlowIoKind(
  kind: string
): kind is (typeof MUTATING_FLOW_IO_KINDS)[number] {
  return MUTATING.has(kind)
}

const SAMPLE_ROWS = 3
const MAX_SCALAR_KEYS = 16
/** Keep a bounded window in shadow so VeryBig dry-run does not retain every stub. */
export const DRY_RUN_SHADOW_CAP = 5000

export type DryRunClassCounts = {
  create: number
  update: number
  delete: number
  csv: number
}

export type DryRunTotals = {
  create: number
  update: number
  delete: number
  method: number
  http: number
  csv: number
  byDataClass: Record<string, DryRunClassCounts>
  methods: Record<string, number>
  httpCalls: Record<string, number>
  csvFiles: Record<string, number>
}

export type DryRunLogFn = (message: string, data?: unknown) => void

/** Per-run in-memory dataclasses that were purged or created in this dry run. */
export class DryRunShadow {
  private readonly classes = new Map<string, Record<string, unknown>[]>()
  private readonly totals = new Map<string, number>()

  has(dataClass: string): boolean {
    return this.classes.has(dataClass.trim())
  }

  get(dataClass: string): Record<string, unknown>[] {
    return this.classes.get(dataClass.trim()) ?? []
  }

  count(dataClass: string): number {
    const key = dataClass.trim()
    return this.totals.get(key) ?? this.get(key).length
  }

  set(dataClass: string, entities: Record<string, unknown>[]): void {
    const key = dataClass.trim()
    this.classes.set(key, entities)
    this.totals.set(key, entities.length)
  }

  append(dataClass: string, entities: Record<string, unknown>[]): void {
    const key = dataClass.trim()
    const prev = this.classes.get(key) ?? []
    const nextTotal = (this.totals.get(key) ?? prev.length) + entities.length
    this.totals.set(key, nextTotal)
    if (prev.length >= DRY_RUN_SHADOW_CAP) return
    const room = DRY_RUN_SHADOW_CAP - prev.length
    for (let i = 0; i < entities.length && i < room; i++) {
      prev.push(entities[i] as Record<string, unknown>)
    }
    this.classes.set(key, prev)
  }

  addToCount(dataClass: string, n: number): void {
    const key = dataClass.trim()
    this.totals.set(key, this.count(key) + n)
  }

  existingCounts(): Record<string, number> {
    const out: Record<string, number> = {}
    for (const [name, rows] of this.classes) out[name] = this.totals.get(name) ?? rows.length
    return out
  }

  parentEntities(): Record<string, Record<string, unknown>[]> {
    return Object.fromEntries(this.classes)
  }
}

export function emptyDryRunTotals(): DryRunTotals {
  return {
    create: 0,
    update: 0,
    delete: 0,
    method: 0,
    http: 0,
    csv: 0,
    byDataClass: {},
    methods: {},
    httpCalls: {},
    csvFiles: {},
  }
}

function emptyClassCounts(): DryRunClassCounts {
  return { create: 0, update: 0, delete: 0, csv: 0 }
}

function bumpNamed(map: Record<string, number>, key: string, n: number): void {
  const name = key.trim()
  if (!name || n <= 0) return
  map[name] = (map[name] ?? 0) + n
}

function bumpClass(
  totals: DryRunTotals,
  dataClass: string,
  op: keyof DryRunClassCounts,
  n: number
): void {
  const name = dataClass.trim()
  if (!name || n <= 0) return
  const row = totals.byDataClass[name] ?? emptyClassCounts()
  row[op] += n
  totals.byDataClass[name] = row
}

const RECORD_ACTIONS = [
  'create',
  'update',
  'delete',
  'csv',
] as const satisfies readonly (keyof DryRunClassCounts)[]

/** Nested counts for the collapsible Summary log row (omits empty groups). */
export function dryRunSummaryDetails(totals: DryRunTotals): Record<string, unknown> | null {
  const records: Record<string, Record<string, number>> = {}
  for (const op of RECORD_ACTIONS) {
    const byClass: Record<string, number> = {}
    for (const [name, row] of Object.entries(totals.byDataClass)) {
      if (row[op]) byClass[name] = row[op]
    }
    if (Object.keys(byClass).length > 0) records[op] = byClass
  }
  const details: Record<string, unknown> = {}
  if (Object.keys(records).length > 0) details.records = records
  if (Object.keys(totals.csvFiles).length > 0) details.csv = { ...totals.csvFiles }
  if (Object.keys(totals.methods).length > 0) details.methods = { ...totals.methods }
  if (Object.keys(totals.httpCalls).length > 0) details.http = { ...totals.httpCalls }
  return Object.keys(details).length > 0 ? details : null
}

export function formatDryRunSummary(totals: DryRunTotals): string {
  const parts = [
    `would create ${totals.create}`,
    `would delete ${totals.delete}`,
    `would update ${totals.update}`,
    `would import CSV ${totals.csv}`,
    `would call ${totals.method} method(s)`,
    `would HTTP ${totals.http}`,
  ]
  return `[dry-run] summary: ${parts.join(', ')}`
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function isScalarPreview(value: unknown): boolean {
  if (value == null) return true
  const t = typeof value
  if (t === 'string' || t === 'number' || t === 'boolean') return true
  return false
}

/** First few rows, scalar fields only — enough to audit, not dump the payload. */
export function previewEntityRows(
  rows: unknown[],
  sample = SAMPLE_ROWS
): { count: number; sample: Record<string, unknown>[] } {
  const records = rows.filter(isPlainRecord)
  return {
    count: records.length,
    sample: records.slice(0, sample).map((row) => {
      const out: Record<string, unknown> = {}
      let n = 0
      for (const [key, value] of Object.entries(row)) {
        if (n >= MAX_SCALAR_KEYS) break
        if (!isScalarPreview(value)) continue
        const s =
          typeof value === 'string' && value.length > 120 ? `${value.slice(0, 117)}…` : value
        out[key] = s
        n += 1
      }
      return out
    }),
  }
}

export function stubCreatedEntities(
  dataClass: string,
  rows: Record<string, unknown>[],
  startIndex: number
): Record<string, unknown>[] {
  return rows.map((row, i) => {
    const n = startIndex + i + 1
    const key = `dry-${n}`
    return {
      ...row,
      __KEY: key,
      __DATACLASS: dataClass,
      ID: row.ID ?? key,
      id: row.id ?? key,
    }
  })
}

export function shadowQueryResult(
  dataClass: string,
  entities: Record<string, unknown>[],
  payload: Record<string, unknown>,
  totalOverride?: number
): Record<string, unknown> {
  const top = Math.max(1, Number(payload.top) || 100)
  const page = Math.max(1, Number(payload.page) || 1)
  const pageSize = Number(payload.pageSize) || top
  const limitRaw = Number(payload.limit)
  const total = totalOverride ?? entities.length
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : total
  const sliced = entities.slice(0, Math.min(limit, entities.length))
  const start = (page - 1) * top
  const pageRows = sliced.slice(start, start + (payload.pageSize != null ? pageSize : top))
  const stamped = stampEntitiesWithDataclass(pageRows, dataClass)
  return {
    dataclass: dataClass,
    filter: String(payload.filter ?? ''),
    entities: stamped,
    pagination: {
      page,
      limit: top,
      total,
      totalPages: total > 0 ? Math.ceil(total / top) : 0,
      hasNext: start + pageRows.length < total && start + pageRows.length < entities.length,
      hasPrev: page > 1,
    },
    entitySetId: '',
    __entityModel: dataClass,
    dryRun: true,
  }
}

function createRowsFromPayload(payload: Record<string, unknown>): {
  dataClass: string
  rows: Record<string, unknown>[]
  reportedCount: number
} {
  const dataClass = String(payload.dataClass ?? '').trim()
  const entitiesRaw = payload.entities
  if (Array.isArray(entitiesRaw)) {
    const rows = entitiesRaw.filter(isPlainRecord)
    return { dataClass, rows, reportedCount: rows.length }
  }
  const fields = isPlainRecord(payload.fields) ? payload.fields : {}
  const count = Math.max(1, Number(payload.count) || 1)
  const materialize = Math.min(count, DRY_RUN_SHADOW_CAP)
  const rows = Array.from({ length: materialize }, () => ({ ...fields }))
  return { dataClass, rows, reportedCount: count }
}

function asEntitiesFromUnknown(value: unknown): Record<string, unknown>[] {
  if (!isPlainRecord(value)) return []
  if (Array.isArray(value.entities)) return value.entities.filter(isPlainRecord)
  return []
}

export function ingestCreatedIntoShadow(shadow: DryRunShadow, result: unknown): void {
  if (!isPlainRecord(result)) return
  if (result.skipped === true) return
  const dataClass = String(result.dataclass ?? result.dataClass ?? '').trim()
  const entities = asEntitiesFromUnknown(result)
  if (!dataClass || entities.length === 0) return
  shadow.append(dataClass, entities)
}

export function ingestCsvImportResult(shadow: DryRunShadow, result: unknown): void {
  if (!isPlainRecord(result)) return
  if (isPlainRecord(result.imports)) {
    for (const value of Object.values(result.imports)) ingestCreatedIntoShadow(shadow, value)
    return
  }
  ingestCreatedIntoShadow(shadow, result)
}

export type CountEntitiesFn = (dataClass: string, filter?: string) => Promise<number | null>

export async function handleDryRunIo(
  request: FlowIoRequest,
  args: {
    shadow: DryRunShadow
    totals: DryRunTotals
    log: DryRunLogFn
    realIo: (req: FlowIoRequest) => Promise<FlowIoResponse>
    nextStubIndex: (count: number) => number
    countEntities?: CountEntitiesFn
  }
): Promise<FlowIoResponse> {
  const { id, kind, payload } = request
  const { shadow, totals, log, realIo, nextStubIndex, countEntities } = args

  try {
    if (kind === 'query' || kind === 'fetchAllEntities') {
      const dataClass = String(payload.dataClass ?? payload.dataclass ?? '').trim()
      if (dataClass && shadow.has(dataClass)) {
        const result = shadowQueryResult(
          dataClass,
          shadow.get(dataClass),
          payload,
          shadow.count(dataClass)
        )
        const count = Array.isArray(result.entities) ? result.entities.length : 0
        log(`[dry-run] would read ${count} ${dataClass} (shadow)`, {
          ...dryRunLogData('read', {
            dataClass,
            count,
            filter: payload.filter,
            total: shadow.get(dataClass).length,
          }),
        })
        return { id, ok: true, result }
      }
      const res = await realIo(request)
      if (res.ok && isPlainRecord(res.result)) {
        const entities = asEntitiesFromUnknown(res.result)
        const dc = String(res.result.dataclass ?? dataClass)
        const total = Number(
          isPlainRecord(res.result.pagination) ? res.result.pagination.total : entities.length
        )
        log(`[dry-run] would read ${Number.isFinite(total) ? total : entities.length} ${dc}`, {
          ...dryRunLogData('read', {
            dataClass: dc,
            count: Number.isFinite(total) ? total : entities.length,
            filter: payload.filter,
          }),
        })
      }
      return res
    }

    if (kind === 'csvImport') {
      const existingCounts = shadow.existingCounts()
      const parentEntities = shadow.parentEntities()
      const res = await realIo({
        ...request,
        payload: {
          ...payload,
          persist: false,
          existingCounts,
          parentEntities,
        },
      })
      if (res.ok) ingestCsvImportResult(shadow, res.result)
      if (res.ok) {
        const summarize = (item: unknown) => {
          if (!isPlainRecord(item)) return
          const dc = String(item.dataclass ?? item.dataClass ?? '')
          if (item.skipped === true) {
            log(
              `[dry-run] would skip CSV import ${dc}, already ${item.existingCount}`,
              dryRunLogData('skipImport', { ...item, dataClass: dc })
            )
            return
          }
          const n = Number(item.count) || asEntitiesFromUnknown(item).length
          totals.csv += n
          bumpClass(totals, dc, 'csv', n)
          bumpNamed(totals.csvFiles, String(item.file ?? dc), n)
          const preview = previewEntityRows(asEntitiesFromUnknown(item))
          log(
            `[dry-run] would import ${n} ${dc} from ${item.file ?? 'file'}`,
            dryRunLogData('import', {
              dataClass: dc,
              count: n,
              sample: preview.sample,
              file: item.file,
            })
          )
        }
        if (isPlainRecord(res.result) && isPlainRecord(res.result.imports)) {
          for (const item of Object.values(res.result.imports)) summarize(item)
        } else {
          summarize(res.result)
        }
      }
      return res
    }

    if (kind === 'create') {
      const { dataClass, rows, reportedCount } = createRowsFromPayload(payload)
      const start = nextStubIndex(rows.length)
      const entities = stubCreatedEntities(dataClass, rows, start)
      if (dataClass) {
        shadow.append(dataClass, entities)
        if (reportedCount > entities.length) {
          shadow.addToCount(dataClass, reportedCount - entities.length)
        }
      }
      totals.create += reportedCount
      bumpClass(totals, dataClass, 'create', reportedCount)
      log(
        `[dry-run] would create ${reportedCount} ${dataClass}`,
        dryRunLogData('create', {
          dataClass,
          ...previewEntityRows(entities),
          count: reportedCount,
        })
      )
      const result = {
        ...buildCreatedEntitySelectionPayload(dataClass, entities as { id: unknown }[]),
        count: reportedCount,
        dryRun: true,
      }
      result.pagination = {
        ...result.pagination,
        total: reportedCount,
        totalPages: reportedCount > 0 ? 1 : 0,
      }
      return { id, ok: true, result }
    }

    if (kind === 'update') {
      const dataClass = String(payload.dataClass ?? '').trim()
      const key = String(payload.key ?? '')
      const fields = isPlainRecord(payload.fields) ? payload.fields : {}
      if (!dataClass || !key) throw new Error('update requires dataClass and key')
      totals.update += 1
      bumpClass(totals, dataClass, 'update', 1)
      if (shadow.has(dataClass)) {
        const next = shadow.get(dataClass).map((row) => {
          const rowKey = String(row.__KEY ?? row.ID ?? row.id ?? '')
          if (rowKey !== key) return row
          return { ...row, ...fields }
        })
        shadow.set(dataClass, next)
      }
      log(
        `[dry-run] would update ${dataClass}(${key})`,
        dryRunLogData('update', {
          dataClass,
          key,
          fields: Object.keys(fields),
        })
      )
      return {
        id,
        ok: true,
        result: { dataclass: dataClass, key, fields, dryRun: true, updated: true },
      }
    }

    if (kind === 'purge') {
      const modeRaw = String(payload.mode ?? '')
      const mode =
        modeRaw === 'query' || modeRaw === 'entitySet' || modeRaw === 'all'
          ? modeRaw
          : String(payload.entitySetId ?? '').trim()
            ? 'entitySet'
            : String(payload.filter ?? '').trim()
              ? 'query'
              : 'all'
      const fromList = Array.isArray(payload.dataClasses)
        ? payload.dataClasses.map((n) => String(n ?? '').trim()).filter(Boolean)
        : []
      const legacy = String(payload.dataClass ?? '').trim()
      const dataClasses = [...new Set(fromList.length > 0 ? fromList : legacy ? [legacy] : [])]
      if (dataClasses.length === 0) throw new Error('purge requires at least one dataclass')
      const filter = String(payload.filter ?? '').trim()
      const results: Array<{ dataClass: string; count: number | null }> = []
      for (const dataClass of dataClasses) {
        let count: number | null = null
        if (shadow.has(dataClass)) {
          count = shadow.count(dataClass)
        } else if (countEntities && mode !== 'entitySet') {
          count = await countEntities(dataClass, mode === 'query' ? filter : undefined)
        }
        if (count != null) {
          totals.delete += count
          bumpClass(totals, dataClass, 'delete', count)
        }
        shadow.set(dataClass, [])
        log(
          `[dry-run] would delete ${count ?? '?'} ${dataClass}`,
          dryRunLogData('delete', {
            dataClass,
            mode,
            filter: filter || undefined,
            entitySetId: String(payload.entitySetId ?? '').trim() || undefined,
            count,
          })
        )
        results.push({ dataClass, count })
      }
      const total = results.reduce((sum, row) => sum + (row.count ?? 0), 0)
      return {
        id,
        ok: true,
        result: {
          mode,
          dataClasses,
          deleted: true,
          dryRun: true,
          count: total,
          results,
        },
      }
    }

    if (kind === 'llm') {
      log('[dry-run] would call LLM (skipped)', dryRunLogData('method', { methodName: 'llm' }))
      return {
        id,
        ok: true,
        result: '',
      }
    }

    if (kind === 'method') {
      totals.method += 1
      const scope = String(payload.scope ?? '')
      const methodName = String(payload.methodName ?? '')
      const target = String(payload.singletonName ?? payload.dataClass ?? payload.key ?? '')
      const label = [target, methodName].filter(Boolean).join('.')
      bumpNamed(totals.methods, label || methodName || 'method', 1)
      log(
        `[dry-run] would call ${label} (side effects unknown)`,
        dryRunLogData('method', {
          scope,
          methodName,
          dataClass: payload.dataClass,
          singletonName: payload.singletonName,
        })
      )
      return {
        id,
        ok: true,
        result: { dryRun: true, skipped: true, kind: 'method', scope, methodName },
      }
    }

    if (kind === 'http') {
      totals.http += 1
      const method = String(payload.method ?? 'GET')
      const path = String(payload.path ?? payload.url ?? '')
      bumpNamed(totals.httpCalls, `${method} ${path}`.trim(), 1)
      log(`[dry-run] would ${method} ${path} (not sent)`, dryRunLogData('http', { method, path }))
      return {
        id,
        ok: true,
        result: { dryRun: true, skipped: true, kind: 'http', method, path, status: 0 },
      }
    }

    if (kind === 'awaitJob') {
      log(
        '[dry-run] would await job (skipped)',
        dryRunLogData('awaitJob', {
          singleton: payload.singleton,
          statusFn: payload.statusFn,
        })
      )
      return {
        id,
        ok: true,
        result: { dryRun: true, skipped: true, kind: 'awaitJob', running: false, task: 'idle' },
      }
    }

    return realIo(request)
  } catch (err) {
    return {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
