/** Resolve {{…}} templates against env/vars and nested node path context. */

const TEMPLATE_RE = /\{\{\s*([^}]+?)\s*\}\}/g

export type ResolveTemplatesResult = {
  text: string
  unresolved: string[]
}

export type FlowTemplateContext = {
  env?: Record<string, string>
  vars?: Record<string, unknown>
  nodes?: Record<string, unknown>
  /** Inbound values for the node currently resolving templates (wire data). */
  input?: unknown[]
  inputs?: Record<string, unknown>
  item?: unknown
  index?: number
  runId?: string
}

/**
 * Resolve templates. Prefer passing `context` for nested paths like
 * `nodes.http.output[0].status` / `nodes.http.stdout.status`.
 * A flat map is still supported for env/vars and tests.
 */
export function resolveFlowTemplates(
  input: string,
  mapOrContext: Map<string, string> | Record<string, string> | FlowTemplateContext,
  context?: FlowTemplateContext
): ResolveTemplatesResult {
  const isContextOnly =
    !(mapOrContext instanceof Map) &&
    !isStringRecord(mapOrContext) &&
    isTemplateContext(mapOrContext)

  const lookup: Map<string, string> = isContextOnly
    ? buildFlowTemplateMap(mapOrContext)
    : mapOrContext instanceof Map
      ? mapOrContext
      : isStringRecord(mapOrContext)
        ? new Map(Object.entries(mapOrContext))
        : buildFlowTemplateMap(mapOrContext as FlowTemplateContext)

  const ctx: FlowTemplateContext | undefined = context
    ? context
    : isContextOnly
      ? (mapOrContext as FlowTemplateContext)
      : isTemplateContext(mapOrContext)
        ? (mapOrContext as FlowTemplateContext)
        : undefined

  const unresolved: string[] = []
  const text = input.replace(TEMPLATE_RE, (_full, rawKey: string) => {
    const key = String(rawKey).trim()
    if (
      key.startsWith('$files.') ||
      key.startsWith('$lists.') ||
      key.startsWith('$faker.') ||
      key === '$this' ||
      key.startsWith('$this.') ||
      key.startsWith('$this ')
    ) {
      return `{{${key}}}`
    }

    if (
      ctx &&
      (key.startsWith('nodes.') ||
        key.startsWith('vars.') ||
        key.startsWith('item.') ||
        key.startsWith('input.') ||
        key.startsWith('inputs.') ||
        key.startsWith('input[') ||
        key === 'item' ||
        key === 'index' ||
        key === 'input' ||
        key === 'inputs' ||
        key.startsWith('env.'))
    ) {
      const fromPath = getPath(buildPathRoot(ctx), key)
      if (fromPath !== undefined) return valueToString(fromPath)
    }

    if (lookup.has(key)) return lookup.get(key) ?? ''
    const bare = key.replace(/^(env|vars)\./, '')
    if (bare !== key && lookup.has(bare)) return lookup.get(bare) ?? ''
    if (lookup.has(`env.${key}`)) return lookup.get(`env.${key}`) ?? ''
    if (lookup.has(`vars.${key}`)) return lookup.get(`vars.${key}`) ?? ''

    if (ctx) {
      const fromPath = getPath(buildPathRoot(ctx), key)
      if (fromPath !== undefined) return valueToString(fromPath)
    }

    unresolved.push(key)
    return ''
  })
  return { text, unresolved }
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  // Heuristic: FlowTemplateContext has known keys; string maps are flat env-like.
  if (isTemplateContext(value)) return false
  return Object.values(value as Record<string, unknown>).every((v) => typeof v === 'string')
}

function isTemplateContext(value: unknown): value is FlowTemplateContext {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const o = value as Record<string, unknown>
  return (
    'env' in o ||
    'vars' in o ||
    'nodes' in o ||
    'input' in o ||
    'inputs' in o ||
    'item' in o ||
    'index' in o ||
    'runId' in o
  )
}

function buildPathRoot(ctx: FlowTemplateContext): Record<string, unknown> {
  return {
    env: ctx.env ?? {},
    vars: ctx.vars ?? {},
    nodes: ctx.nodes ?? {},
    input: ctx.input ?? [],
    inputs: ctx.inputs ?? {},
    item: ctx.item,
    index: ctx.index,
    run: ctx.runId ? { id: ctx.runId } : undefined,
  }
}

/** Flat string map for simple lookups (env/vars still useful as exact keys). */
export function buildFlowTemplateMap(parts: FlowTemplateContext): Map<string, string> {
  const map = new Map<string, string>()
  if (parts.env) {
    for (const [k, v] of Object.entries(parts.env)) {
      map.set(k, v)
      map.set(`env.${k}`, v)
    }
  }
  if (parts.vars) {
    for (const [k, v] of Object.entries(parts.vars)) {
      const s = valueToString(v)
      map.set(k, s)
      map.set(`vars.${k}`, s)
    }
  }
  if (parts.nodes) {
    for (const [id, result] of Object.entries(parts.nodes)) {
      map.set(`nodes.${id}`, valueToString(result))
    }
  }
  if (parts.item !== undefined) {
    map.set('item', valueToString(parts.item))
    if (parts.item && typeof parts.item === 'object' && !Array.isArray(parts.item)) {
      for (const [k, v] of Object.entries(parts.item as Record<string, unknown>)) {
        map.set(`item.${k}`, valueToString(v))
      }
    }
  }
  if (parts.index !== undefined) map.set('index', String(parts.index))
  if (parts.runId) map.set('run.id', parts.runId)
  return map
}

function valueToString(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

/**
 * Walk a path with dotted segments and bracket indices:
 * `nodes.http.output[0].status` / `nodes.http.stdout.status` / `nodes.http.output.0.status`
 */
export function getPath(root: unknown, path: string): unknown {
  if (!path.trim()) return root
  const parts = tokenizePath(path)
  let cur: unknown = root
  for (const part of parts) {
    if (cur == null) return undefined
    if (typeof cur !== 'object') return undefined
    if (Array.isArray(cur)) {
      if (part === 'length') {
        cur = cur.length
        continue
      }
      const idx = Number(part)
      if (!Number.isInteger(idx)) return undefined
      cur = cur[idx]
      continue
    }
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur
}

function tokenizePath(path: string): string[] {
  const parts: string[] = []
  const re = /([^[.\]]+)|\[(\d+)\]/g
  let m = re.exec(path)
  while (m !== null) {
    if (m[1] !== undefined && m[1] !== '') parts.push(m[1])
    else if (m[2] !== undefined) parts.push(m[2])
    m = re.exec(path)
  }
  return parts
}
