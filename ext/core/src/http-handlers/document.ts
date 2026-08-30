export type HttpVerb = 'GET' | 'POST' | 'PUT' | 'DELETE'

export const HTTP_VERBS: readonly HttpVerb[] = ['GET', 'POST', 'PUT', 'DELETE']

export type HttpHandler = {
  id: string
  class: string
  method: string
  pattern: string
  regexPattern: string
  verbs: HttpVerb[]
  asRegex: boolean
}

export type ParseHttpHandlersResult =
  | { ok: true; handlers: HttpHandler[] }
  | { ok: false; error: string }

let idCounter = 0

export function newHandlerId(): string {
  idCounter += 1
  return `handler-${Date.now()}-${idCounter}`
}

function parseVerbs(raw: unknown): HttpVerb[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is HttpVerb => HTTP_VERBS.includes(v as HttpVerb))
  }
  if (typeof raw !== 'string' || !raw.trim()) return []
  return raw
    .split(',')
    .map((v) => v.trim().toUpperCase())
    .filter((v): v is HttpVerb => HTTP_VERBS.includes(v as HttpVerb))
}

function normalizeOne(raw: unknown): HttpHandler | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const asRegex = typeof obj.regexPattern === 'string' && obj.regexPattern.length > 0
  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : newHandlerId(),
    class: typeof obj.class === 'string' ? obj.class : '',
    method: typeof obj.method === 'string' ? obj.method : '',
    pattern: typeof obj.pattern === 'string' ? obj.pattern : '',
    regexPattern: typeof obj.regexPattern === 'string' ? obj.regexPattern : '',
    verbs: parseVerbs(obj.verbs),
    asRegex,
  }
}

export function parseHttpHandlers(content: string): ParseHttpHandlersResult {
  const trimmed = content.trim()
  if (!trimmed) return { ok: true, handlers: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: 'Invalid JSON' }
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, error: 'HTTPHandlers.json must be a JSON array' }
  }
  const handlers: HttpHandler[] = []
  for (const item of parsed) {
    const handler = normalizeOne(item)
    if (handler) handlers.push(handler)
  }
  return { ok: true, handlers }
}

export function serializeHttpHandlers(handlers: HttpHandler[]): string {
  const payload = handlers.map((handler) => {
    const entry: Record<string, string> = {
      class: handler.class,
      method: handler.method,
      verbs: handler.verbs.join(','),
    }
    if (handler.id) entry.id = handler.id
    if (handler.asRegex) {
      entry.regexPattern = handler.regexPattern
    } else {
      entry.pattern = handler.pattern
    }
    return entry
  })
  return `${JSON.stringify(payload, null, 2)}\n`
}

export function createEmptyHandler(): HttpHandler {
  return {
    id: newHandlerId(),
    class: '',
    method: '',
    pattern: '',
    regexPattern: '',
    verbs: ['GET'],
    asRegex: false,
  }
}

export function validateHandler(handler: HttpHandler): string | null {
  if (!handler.class.trim() || !handler.method.trim() || handler.verbs.length === 0) {
    return 'required'
  }
  if (handler.asRegex) {
    if (!handler.regexPattern.trim()) return 'required'
  } else if (handler.pattern.endsWith('/')) {
    return 'trailingSlash'
  }
  return null
}

/** Move an item within the handlers list (evaluation order). */
export function reorderHandlers<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return [...items]
  }
  const next = [...items]
  const [item] = next.splice(from, 1)
  if (!item) return [...items]
  next.splice(to, 0, item)
  return next
}
