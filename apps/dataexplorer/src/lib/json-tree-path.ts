/** One step in a JSON tree location (object key or array index). */
export type JsonTreePathSegment = { kind: 'key'; name: string } | { kind: 'index'; index: number }

const JS_IDENT = /^[A-Za-z_$][\w$]*$/
const XPATH_NAME = /^[A-Za-z_][\w.-]*$/

export function jsonTreeChildSegment(parent: unknown, entryKey: string): JsonTreePathSegment {
  if (Array.isArray(parent) && /^\d+$/.test(entryKey)) {
    return { kind: 'index', index: Number(entryKey) }
  }
  return { kind: 'key', name: entryKey }
}

export function jsonTreePathFromRootLabel(label: string | undefined): JsonTreePathSegment[] {
  if (label === undefined || label === '') return []
  return [{ kind: 'key', name: label }]
}

/** `addr_hq.stdout.entities[0].id` — bracket notation for indices and non-identifiers. */
export function formatJsonTreeJsPath(segments: readonly JsonTreePathSegment[]): string {
  let out = ''
  for (const segment of segments) {
    if (segment.kind === 'index') {
      out += `[${segment.index}]`
      continue
    }
    if (JS_IDENT.test(segment.name)) {
      out = out === '' ? segment.name : `${out}.${segment.name}`
      continue
    }
    out += `[${JSON.stringify(segment.name)}]`
  }
  return out
}

/** Slash path with 0-based `[n]` predicates: `/addr_hq/stdout/entities[0]/id`. */
export function formatJsonTreeXPath(segments: readonly JsonTreePathSegment[]): string {
  if (segments.length === 0) return '/'
  let out = ''
  for (const segment of segments) {
    if (segment.kind === 'index') {
      out += `[${segment.index}]`
      continue
    }
    const step = XPATH_NAME.test(segment.name)
      ? segment.name
      : `*[local-name()=${JSON.stringify(segment.name)}]`
    out += `/${step}`
  }
  return out
}
