import type { DiagnosticEntry, DiagnosticSeverity } from '@4d/ide-extension-api'

export interface ProblemFileGroup {
  uri: string
  label: string
  problems: DiagnosticEntry[]
  errorCount: number
  warningCount: number
}

export interface ProblemSeverityCounts {
  errors: number
  warnings: number
  infos: number
  hints: number
  total: number
}

export function problemFileLabel(uri: string, projectDir?: string | null): string {
  const normalized = uri.replace(/\\/g, '/')
  if (projectDir) {
    const root = projectDir.replace(/\\/g, '/').replace(/\/$/, '')
    if (normalized === root || normalized.startsWith(`${root}/`)) {
      return normalized.slice(root.length + 1) || normalized.split('/').pop() || normalized
    }
  }
  return normalized.split('/').pop() || normalized
}

export function countProblemSeverities(entries: readonly DiagnosticEntry[]): ProblemSeverityCounts {
  let errors = 0
  let warnings = 0
  let infos = 0
  let hints = 0
  for (const entry of entries) {
    switch (entry.diagnostic.severity as DiagnosticSeverity) {
      case 'error':
        errors += 1
        break
      case 'warning':
        warnings += 1
        break
      case 'info':
        infos += 1
        break
      case 'hint':
        hints += 1
        break
      default:
        errors += 1
    }
  }
  return { errors, warnings, infos, hints, total: entries.length }
}

/** Group problems by file path, sorted by path; within each file by line then severity. */
export function groupProblemsByFile(
  entries: readonly DiagnosticEntry[],
  projectDir?: string | null
): ProblemFileGroup[] {
  const byUri = new Map<string, DiagnosticEntry[]>()
  for (const entry of entries) {
    const list = byUri.get(entry.uri)
    if (list) list.push(entry)
    else byUri.set(entry.uri, [entry])
  }

  const severityRank: Record<DiagnosticSeverity, number> = {
    error: 0,
    warning: 1,
    info: 2,
    hint: 3,
  }

  const groups: ProblemFileGroup[] = []
  for (const [uri, problems] of [...byUri.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const sorted = [...problems].sort((a, b) => {
      const lineDiff = a.diagnostic.range.start.line - b.diagnostic.range.start.line
      if (lineDiff !== 0) return lineDiff
      const colDiff = a.diagnostic.range.start.character - b.diagnostic.range.start.character
      if (colDiff !== 0) return colDiff
      return severityRank[a.diagnostic.severity] - severityRank[b.diagnostic.severity]
    })
    const counts = countProblemSeverities(sorted)
    groups.push({
      uri,
      label: problemFileLabel(uri, projectDir),
      problems: sorted,
      errorCount: counts.errors,
      warningCount: counts.warnings,
    })
  }
  return groups
}

export function problemLocationLabel(entry: DiagnosticEntry): string {
  const { line, character } = entry.diagnostic.range.start
  return `${line + 1}:${character + 1}`
}

export function problemRowKey(entry: DiagnosticEntry): string {
  const { start } = entry.diagnostic.range
  return [
    entry.owner,
    start.line,
    start.character,
    entry.diagnostic.severity,
    entry.diagnostic.code ?? '',
    entry.diagnostic.message,
  ].join(':')
}
