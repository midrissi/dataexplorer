import { getFlowBlockConfigAllowlist, getFlowBlockConfigSchema } from './ai-block-schemas'
import { getFlowBlock } from './blocks/registry'
import type { QueryConfig, QueryItem } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function asTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

/** Best-effort: turn mistaken JSON filters into a 4D REST $filter string. */
export function coerceQueryFilter(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!isRecord(value)) return ''

  const parts: string[] = []
  for (const [attr, raw] of Object.entries(value)) {
    if (!attr.trim()) continue
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      parts.push(`${attr} = ${JSON.stringify(raw)}`)
      continue
    }
    if (!isRecord(raw)) continue
    for (const [op, rhs] of Object.entries(raw)) {
      const operator = op.trim().toLowerCase()
      const literal =
        typeof rhs === 'string' || typeof rhs === 'number' || typeof rhs === 'boolean'
          ? JSON.stringify(rhs)
          : null
      if (literal == null) continue
      if (operator === 'startswith' || operator === 'start' || operator === 'begin') {
        parts.push(`${attr} begin ${literal}`)
      } else if (operator === 'endswith' || operator === 'end') {
        parts.push(`${attr} end ${literal}`)
      } else if (operator === 'contains' || operator === 'include') {
        parts.push(`${attr} % ${literal}`)
      } else if (operator === 'eq' || operator === '=' || operator === 'equals') {
        parts.push(`${attr} = ${literal}`)
      } else if (operator === 'neq' || operator === '!=' || operator === '<>') {
        parts.push(`${attr} != ${literal}`)
      } else if (operator === 'gt' || operator === '>') {
        parts.push(`${attr} > ${literal}`)
      } else if (operator === 'gte' || operator === '>=') {
        parts.push(`${attr} >= ${literal}`)
      } else if (operator === 'lt' || operator === '<') {
        parts.push(`${attr} < ${literal}`)
      } else if (operator === 'lte' || operator === '<=') {
        parts.push(`${attr} <= ${literal}`)
      }
    }
  }
  return parts.join(' AND ')
}

function coerceTop(value: unknown, fallback = 100): number | string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value)
  if (typeof value === 'string' && value.trim()) return value.trim()
  return fallback
}

/**
 * Fix common AI mistakes on query configs:
 * - empty `queries[]` rows while top-level `dataClass` / `filter` / `limit` are set
 * - object filters instead of 4D REST filter strings
 * - `limit` instead of `top`
 */
export function normalizeQueryConfig(config: Record<string, unknown>): Record<string, unknown> {
  const cfg = { ...config } as QueryConfig & Record<string, unknown>
  const topLevelDataClass = asTrimmedString(cfg.dataClass)
  const topLevelFilter = coerceQueryFilter(cfg.filter)
  const topLevelTop = coerceTop(cfg.top ?? cfg.limit, 100)

  const rawQueries = Array.isArray(cfg.queries) ? cfg.queries : null
  if (rawQueries && rawQueries.length > 0) {
    const queries: QueryItem[] = rawQueries.map((item) => {
      const row: Record<string, unknown> = isRecord(item) ? item : {}
      const rowDataClass = asTrimmedString(row.dataClass)
      const dataClass = rowDataClass || topLevelDataClass
      const inherited = !rowDataClass && Boolean(topLevelDataClass)
      const filter =
        coerceQueryFilter(row.filter) || (inherited || !rowDataClass ? topLevelFilter : '')
      const top = inherited
        ? coerceTop(cfg.limit ?? cfg.top ?? row.top ?? row.limit, 100)
        : coerceTop(row.top ?? row.limit ?? topLevelTop, 100)
      return {
        id: typeof row.id === 'string' ? row.id : undefined,
        port: asTrimmedString(row.port),
        dataClass,
        filter,
        top,
      }
    })
    const hasAnyClass = queries.some((q) => q.dataClass)
    if (hasAnyClass) {
      return {
        queries: queries.map((q) => ({
          port: q.port || '',
          dataClass: q.dataClass,
          filter: q.filter || '',
          top: q.top ?? 100,
        })),
      }
    }
  }

  if (topLevelDataClass) {
    return {
      queries: [
        {
          port: '',
          dataClass: topLevelDataClass,
          filter: topLevelFilter,
          top: topLevelTop,
        },
      ],
    }
  }

  return {
    queries: [{ port: '', dataClass: '', filter: '', top: 100 }],
  }
}

/** Normalize log messages written by AI tools before they hit the store. */
export function normalizeLogConfig(config: Record<string, unknown>): Record<string, unknown> {
  const message = typeof config.message === 'string' ? config.message : ''
  // AI often writes {{inputs.<sourceNodeId>}}; templates only see target port names (e.g. in).
  const rewritten = message.replace(
    /\{\{\s*inputs\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g,
    '{{inputs.in}}'
  )
  if (rewritten === message) return config
  return { ...config, message: rewritten }
}

/** Map common AI / pseudo-random helpers onto env `$faker` templates. */
const RANDOM_CALL_TO_FAKER: Record<string, string> = {
  firstname: '{{$faker.person.firstName}}',
  lastname: '{{$faker.person.lastName}}',
  fullname: '{{$faker.person.fullName}}',
  name: '{{$faker.person.fullName}}',
  email: '{{$faker.internet.email}}',
  mail: '{{$faker.internet.email}}',
  phone: '{{$faker.phone.number}}',
  phonenumber: '{{$faker.phone.number}}',
  mobile: '{{$faker.phone.number}}',
  string: '{{$faker.string.alphanumeric}}',
  uuid: '{{$faker.string.uuid}}',
  password: '{{$faker.internet.password}}',
  city: '{{$faker.location.city}}',
  company: '{{$faker.company.name}}',
  logo: '{{$faker.company.logo}}',
  companylogo: '{{$faker.company.logo}}',
  url: '{{$faker.internet.url}}',
  int: '{{$faker.number.int}}',
  integer: '{{$faker.number.int}}',
  float: '{{$faker.number.float}}',
  boolean: '{{$faker.datatype.boolean}}',
  bool: '{{$faker.datatype.boolean}}',
}

const RANDOM_CALL_RE = /^(?:random|faker)\.([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(\s*\))?$/i

/** Rewrite `random.firstName()` / bare `$faker…` into `{{$faker…}}` templates. */
export function normalizeAiTemplateValue(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed) return value

  const random = RANDOM_CALL_RE.exec(trimmed)
  if (random?.[1]) {
    const key = random[1].toLowerCase()
    return RANDOM_CALL_TO_FAKER[key] ?? `{{$faker.${random[1]}}}`
  }

  // Bare faker path without braces (LLM sometimes omits them).
  if (/^\$faker\.[A-Za-z0-9_.|:\s,-]+$/i.test(trimmed)) {
    return `{{${trimmed}}}`
  }

  return value
}

export function normalizeCreateGenerateConfig(
  config: Record<string, unknown>
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...config }
  if (isRecord(config.fields)) {
    const fields: Record<string, unknown> = {}
    for (const [key, raw] of Object.entries(config.fields)) {
      fields[key] = normalizeAiTemplateValue(raw)
    }
    next.fields = fields
  }
  if (typeof config.entities === 'string') {
    next.entities = normalizeAiTemplateValue(config.entities)
  }
  return next
}

/**
 * For is wired via `in` — clear mistaken `{{nodes.<id>.in}}` sources (that is the
 * upstream node's *input*, not its created entities). Prefer empty / `{{inputs.in}}`.
 * Nested `body` is invalid — for bodies are separate canvas nodes, not config.
 */
export function normalizeForConfig(config: Record<string, unknown>): Record<string, unknown> {
  let next = config
  if ('body' in next) {
    const { body: _body, ...rest } = next
    next = rest
  }

  // Coerce numeric / boolean source to string (ForConfig.source is string).
  if (typeof next.source === 'number' && Number.isFinite(next.source)) {
    next = { ...next, source: String(next.source) }
  } else if (typeof next.source === 'boolean') {
    next = { ...next, source: String(next.source) }
  }

  const source = typeof next.source === 'string' ? next.source.trim() : ''
  if (!source)
    return next.source === '' || next.source === undefined ? { ...next, source: '' } : next

  // {{nodes.generate_employees.in}} / {{nodes.foo.inputs.in}} — wrong port.
  if (/^\{\{\s*nodes\.[A-Za-z_][A-Za-z0-9_]*\.(in|inputs\.in)\s*\}\}$/.test(source)) {
    return { ...next, source: '' }
  }
  // AI sometimes writes {{inputs.<otherNodeId>}} — only `in` is valid here.
  if (/^\{\{\s*inputs\.[A-Za-z_][A-Za-z0-9_]*\s*\}\}$/.test(source)) {
    return { ...next, source: '{{inputs.in}}' }
  }
  return next.source === source ? next : { ...next, source }
}

function isConfigValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  return false
}

function applyAiConfigKeyAliases(
  type: string,
  config: Record<string, unknown>
): Record<string, unknown> {
  const block = getFlowBlock(type)
  const defaultConfig = block?.defaultConfig() ?? {}
  const schema = getFlowBlockConfigSchema(type, defaultConfig)
  const aliases = schema.keyAliases
  if (!aliases) return config

  const next = { ...config }
  for (const [fromKey, toKey] of Object.entries(aliases)) {
    if (!(fromKey in next)) continue
    if (isConfigValueEmpty(next[toKey])) {
      next[toKey] = next[fromKey]
    }
    delete next[fromKey]
  }
  return next
}

function pruneAiConfigToAllowlist(
  type: string,
  config: Record<string, unknown>
): Record<string, unknown> {
  const block = getFlowBlock(type)
  const defaultConfig = block?.defaultConfig() ?? {}
  const schema = getFlowBlockConfigSchema(type, defaultConfig)
  if (schema.openConfig) return config

  const allowlist = getFlowBlockConfigAllowlist(type, defaultConfig)
  if (!allowlist) return config

  const pruned: Record<string, unknown> = {}
  for (const key of allowlist) {
    if (key in config) pruned[key] = config[key]
  }
  return pruned
}

/**
 * Remap mistaken AI keys onto real keys, then drop anything outside the block allowlist.
 * Allowlist = defaultConfig keys ∪ schema.example ∪ schema.allowedKeys.
 * When allowlist is empty (open configs), only aliases are applied.
 */
export function constrainAiNodeConfig(
  type: string,
  config: Record<string, unknown>
): Record<string, unknown> {
  return pruneAiConfigToAllowlist(type, applyAiConfigKeyAliases(type, config))
}

/** Normalize block config written by AI tools before it hits the store. */
export function normalizeAiNodeConfig(
  type: string,
  config: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!config) return config
  // Aliases before type-specific (e.g. query still sees limit if alias misses).
  const aliased = applyAiConfigKeyAliases(type, config)
  let next: Record<string, unknown>
  if (type === 'query') next = normalizeQueryConfig(aliased)
  else if (type === 'log') next = normalizeLogConfig(aliased)
  else if (type === 'for') next = normalizeForConfig(aliased)
  else if (type === 'purge') next = normalizePurgeConfig(aliased)
  else if (type === 'create' || type === 'generate' || type === 'update') {
    next = normalizeLoopFieldTemplates(normalizeCreateGenerateConfig(aliased))
  } else next = aliased
  return pruneAiConfigToAllowlist(type, next)
}

/** Synonym groups so AI keys like `email` map onto catalog attrs like `mail`. */
const FIELD_SYNONYM_GROUPS: string[][] = [
  ['mail', 'email', 'e_mail', 'emailaddress', 'email_address'],
  ['firstname', 'first_name', 'fname', 'givenname', 'given_name'],
  ['lastname', 'last_name', 'lname', 'surname', 'familyname', 'family_name'],
  ['phone', 'telephone', 'tel', 'mobile', 'phonenumber', 'phone_number', 'cellphone'],
  ['photo', 'image', 'picture', 'avatar', 'portrait'],
  ['birthdate', 'birthday', 'birth_date', 'dob', 'dateofbirth', 'date_of_birth'],
]

function normalizeFieldKeyToken(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/**
 * Remap create/generate/update field keys onto real catalog attribute names.
 * Exact (case-insensitive) wins; then synonym groups (e.g. email → mail).
 */
export function remapFieldsToCatalogAttributes(
  fields: Record<string, unknown>,
  attributeNames: string[]
): {
  fields: Record<string, unknown>
  remapped: Array<{ from: string; to: string }>
  unknown: string[]
} {
  const byNorm = new Map<string, string>()
  for (const name of attributeNames) {
    const norm = normalizeFieldKeyToken(name)
    if (norm && !byNorm.has(norm)) byNorm.set(norm, name)
  }

  const synonymToCatalog = new Map<string, string>()
  for (const group of FIELD_SYNONYM_GROUPS) {
    const catalogHit = group.map((s) => byNorm.get(normalizeFieldKeyToken(s))).find(Boolean)
    if (!catalogHit) continue
    for (const syn of group) synonymToCatalog.set(normalizeFieldKeyToken(syn), catalogHit)
  }

  const out: Record<string, unknown> = {}
  const remapped: Array<{ from: string; to: string }> = []
  const unknown: string[] = []

  for (const [key, value] of Object.entries(fields)) {
    const norm = normalizeFieldKeyToken(key)
    const exact = byNorm.get(norm)
    const viaSynonym = synonymToCatalog.get(norm)
    const target = exact ?? viaSynonym
    if (!target) {
      out[key] = value
      unknown.push(key)
      continue
    }
    if (target !== key) remapped.push({ from: key, to: target })
    // First writer wins if both email and mail were present.
    if (!(target in out)) out[target] = value
  }

  return { fields: out, remapped, unknown }
}

export function applyCatalogFieldRemap(
  config: Record<string, unknown>,
  attributeNames: string[]
): {
  config: Record<string, unknown>
  remapped: Array<{ from: string; to: string }>
  unknown: string[]
} {
  if (!isRecord(config.fields) || attributeNames.length === 0) {
    return { config, remapped: [], unknown: [] }
  }
  const result = remapFieldsToCatalogAttributes(config.fields, attributeNames)
  if (result.remapped.length === 0 && result.unknown.length === 0) {
    return { config, remapped: [], unknown: [] }
  }
  return {
    config: { ...config, fields: result.fields },
    remapped: result.remapped,
    unknown: result.unknown,
  }
}

/** Normalize purge configs from AI tools. */
export function normalizePurgeConfig(config: Record<string, unknown>): Record<string, unknown> {
  const dataClass = asTrimmedString(config.dataClass)
  const fromList = Array.isArray(config.dataClasses)
    ? config.dataClasses.map((n) => asTrimmedString(n)).filter(Boolean)
    : []
  const dataClasses = [...new Set(fromList.length > 0 ? fromList : dataClass ? [dataClass] : [])]

  let mode = asTrimmedString(config.mode)
  if (mode !== 'query' && mode !== 'entitySet' && mode !== 'all') {
    mode = ''
  }
  const filter = typeof config.filter === 'string' ? config.filter.trim() : ''
  const entitySetId = typeof config.entitySetId === 'string' ? config.entitySetId.trim() : ''

  // Empty filter with mode=query cannot run — treat as full dataclass wipe.
  if (!mode || (mode === 'query' && !filter)) {
    mode = entitySetId ? 'entitySet' : 'all'
  }
  if (mode === 'entitySet' && !entitySetId && dataClasses.length > 0) {
    mode = 'all'
  }

  return {
    mode,
    dataClasses,
    dataClass: dataClasses.length === 1 ? (dataClasses[0] ?? '') : '',
    filter: mode === 'query' ? filter : '',
    entitySetId: mode === 'entitySet' ? entitySetId : '',
  }
}

/** Normalize create/update field templates that reference loop items. */
export function normalizeLoopFieldTemplates(
  config: Record<string, unknown>
): Record<string, unknown> {
  if (!isRecord(config.fields)) return config
  const fields: Record<string, unknown> = {}
  let changed = false
  for (const [key, raw] of Object.entries(config.fields)) {
    if (typeof raw !== 'string') {
      fields[key] = raw
      continue
    }
    // Prefer __KEY for entity identity — AI often writes item.ID / item.Id.
    // Also rewrite mistaken {{$item.x}} (env-style) to {{item.x}}.
    const rewritten = raw
      .replace(/\{\{\s*\$item\./g, '{{item.')
      .replace(/\{\{\s*item\.(ID|Id)\s*\}\}/g, '{{item.__KEY}}')
    const normalized = normalizeAiTemplateValue(rewritten)
    if (rewritten !== raw || normalized !== raw) changed = true
    fields[key] = normalized
  }
  return changed ? { ...config, fields } : { ...config, fields }
}
