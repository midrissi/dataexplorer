import type { LspDiagnostic } from '@4d/ide-extension-api'

/** Raw LSP Diagnostic (protocol numbers for severity). */
export interface LspProtocolDiagnostic {
  message: string
  severity?: number
  range: LspDiagnostic['range']
  source?: string
  code?: string | number
}

export type DocumentDiagnosticReport =
  | {
      kind: 'full'
      resultId?: string
      items: LspProtocolDiagnostic[]
    }
  | {
      kind: 'unchanged'
      resultId: string
    }
  | null
  | undefined

export function mapSeverity(severity?: number): LspDiagnostic['severity'] {
  switch (severity) {
    case 1:
      return 'error'
    case 2:
      return 'warning'
    case 3:
      return 'info'
    case 4:
      return 'hint'
    default:
      return 'error'
  }
}

export function mapProtocolDiagnostic(d: LspProtocolDiagnostic): LspDiagnostic {
  return {
    message: d.message,
    severity: mapSeverity(d.severity),
    range: d.range,
    source: d.source,
    code: d.code,
  }
}

/** Map a `textDocument/diagnostic` response into host diagnostics (empty on unchanged/null). */
export function mapPullDiagnosticReport(report: unknown): LspDiagnostic[] | null {
  if (report == null) return []
  if (Array.isArray(report)) {
    return (report as LspProtocolDiagnostic[]).map(mapProtocolDiagnostic)
  }
  if (typeof report !== 'object') return []
  const doc = report as DocumentDiagnosticReport
  if (!doc) return []
  if (doc.kind === 'unchanged') return null
  if (doc.kind === 'full' && Array.isArray(doc.items)) {
    return doc.items.map(mapProtocolDiagnostic)
  }
  return []
}
