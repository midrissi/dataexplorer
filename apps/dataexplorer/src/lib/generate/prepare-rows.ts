import { coerceEntityDataBySchema } from '~/lib/env/coerce-entity-data'
import { resolveEnvTemplatesDeepWithThis } from '~/lib/env/resolve'
import type { AutoIncrementState } from '~/lib/env/this-context'
import { buildEntityThis } from '~/lib/env/this-context-builders'

export type SchemaAttr = { name: string; type: string }

export type PrepareEnv = {
  env: Record<string, string>
  lists: Record<string, readonly string[]>
  attributes: ReadonlyArray<SchemaAttr>
  /** Shared `$auto` cursor for this chunk. Absent cursors start each field at `min`. */
  auto?: AutoIncrementState
}

function cloneRow(row: Record<string, unknown>): Record<string, unknown> {
  try {
    return structuredClone(row)
  } catch {
    return JSON.parse(JSON.stringify(row)) as Record<string, unknown>
  }
}

/** Resolve `$faker` / `$pick` / `$this` on one entity row and coerce by schema. */
export function prepareEntityRow(
  row: Record<string, unknown>,
  ctx: PrepareEnv
): { value: Record<string, unknown>; unresolved: string[] } {
  const cloned = cloneRow(row)
  const resolved = resolveEnvTemplatesDeepWithThis(
    cloned,
    ctx.env,
    (current) => buildEntityThis(current as Record<string, unknown>),
    { lists: ctx.lists, auto: ctx.auto }
  )
  const value = coerceEntityDataBySchema(resolved.value as Record<string, unknown>, ctx.attributes)
  return { value, unresolved: resolved.unresolved }
}

/** Expand a template `count` times. `$auto` continues across the rows in `ctx.auto`. */
export function prepareTemplateChunk(
  template: Record<string, unknown>,
  count: number,
  ctx: PrepareEnv
): { rows: Record<string, unknown>[]; unresolved: string[]; auto: Record<string, number> } {
  const n = Math.max(0, Math.floor(count))
  const rows: Record<string, unknown>[] = []
  const unresolved: string[] = []
  const seen = new Set<string>()
  const auto = ctx.auto ?? { cursors: {}, scope: '' }
  const scoped: PrepareEnv = { ...ctx, auto }
  for (let i = 0; i < n; i++) {
    const prepared = prepareEntityRow(template, scoped)
    rows.push(prepared.value)
    for (const key of prepared.unresolved) {
      if (seen.has(key)) continue
      seen.add(key)
      unresolved.push(key)
    }
  }
  return { rows, unresolved, auto: auto.cursors }
}

export function prepareRowsChunk(
  rows: Record<string, unknown>[],
  ctx: PrepareEnv
): { rows: Record<string, unknown>[]; unresolved: string[]; auto: Record<string, number> } {
  const out: Record<string, unknown>[] = []
  const unresolved: string[] = []
  const seen = new Set<string>()
  const auto = ctx.auto ?? { cursors: {}, scope: '' }
  const scoped: PrepareEnv = { ...ctx, auto }
  for (const row of rows) {
    const prepared = prepareEntityRow(row, scoped)
    out.push(prepared.value)
    for (const key of prepared.unresolved) {
      if (seen.has(key)) continue
      seen.add(key)
      unresolved.push(key)
    }
  }
  return { rows: out, unresolved, auto: auto.cursors }
}
