/** Shared CSV import config helpers (block + inspector + ports). */

import type { CsvImportConfig, CsvImportItem, FlowPort } from './types'

const PORT_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Flat single-file fields still present on older flow configs. */
type LegacyCsvSingle = {
  dataClass?: string
  template?: string
  skipIfNotEmpty?: boolean
}

function sanitizePortName(raw: string, fallback: string): string {
  const trimmed = raw.trim()
  if (trimmed && PORT_NAME_RE.test(trimmed)) return trimmed
  const fromFallback = fallback.trim().replace(/[^A-Za-z0-9_]/g, '_')
  if (fromFallback && PORT_NAME_RE.test(fromFallback)) return fromFallback
  return 'stdout'
}

/** Normalize legacy single-file config or `imports[]` into a list. */
export function resolveCsvImports(cfg: CsvImportConfig): CsvImportItem[] {
  if (Array.isArray(cfg.imports) && cfg.imports.length > 0) {
    const out: CsvImportItem[] = []
    const seenPorts = new Set<string>()
    for (const item of cfg.imports) {
      const dataClass = String(item?.dataClass ?? '').trim()
      const template = String(item?.template ?? '').trim()
      if (!dataClass && !template) continue
      const port = sanitizePortName(String(item?.port ?? dataClass), dataClass || 'stdout')
      let unique = port
      let n = 2
      while (seenPorts.has(unique)) {
        unique = `${port}_${n}`
        n += 1
      }
      seenPorts.add(unique)
      out.push({
        id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : undefined,
        port: unique,
        dataClass,
        template,
        skipIfNotEmpty: Boolean(item?.skipIfNotEmpty ?? cfg.skipIfNotEmpty),
      })
    }
    return out
  }

  const legacy = cfg as LegacyCsvSingle
  const dataClass = String(legacy.dataClass ?? '').trim()
  const template = String(legacy.template ?? '').trim()
  if (!dataClass && !template) return []
  return [
    {
      port: sanitizePortName(dataClass, 'stdout'),
      dataClass,
      template,
      skipIfNotEmpty: Boolean(legacy.skipIfNotEmpty),
    },
  ]
}

export function csvOutputPorts(cfg: CsvImportConfig): FlowPort[] {
  const imports = resolveCsvImports(cfg)
  if (imports.length === 0) return [{ name: 'stdout' }]
  return imports.map((item) => ({
    name: item.port ?? sanitizePortName(item.dataClass, 'stdout'),
    label: item.dataClass || undefined,
  }))
}
