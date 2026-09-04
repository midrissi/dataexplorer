export type ValidateIssueSeverity = 'error' | 'warning' | 'info'

export type ValidateIssue = {
  message: string
  severity: ValidateIssueSeverity
  line?: number
  column?: number
}

export type ValidateFileResult = {
  path: string
  ok: boolean
  issues: ValidateIssue[]
}

export type ParsedValidate4dmTool = {
  kind: 'validate'
  files: ValidateFileResult[]
  ok: boolean
  lspConnected: boolean
  /** Host/tool-level failure (no structured file issues). */
  errorMessage?: string
  errorCount: number
  warningCount: number
  /** Paths requested while still running / fallback. */
  pendingPaths: string[]
}

function tryParseJson(raw: string | undefined): unknown {
  if (!raw?.trim()) return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function normalizeSeverity(raw: unknown): ValidateIssueSeverity {
  if (raw === 'warning' || raw === 'warn') return 'warning'
  if (raw === 'info' || raw === 'hint') return 'info'
  return 'error'
}

function parseIssue(raw: unknown): ValidateIssue | null {
  const record = asRecord(raw)
  if (!record) return null
  const message = typeof record.message === 'string' ? record.message.trim() : ''
  if (!message) return null
  const line =
    typeof record.line === 'number' && Number.isFinite(record.line) ? record.line : undefined
  const column =
    typeof record.column === 'number' && Number.isFinite(record.column) ? record.column : undefined
  return {
    message,
    severity: normalizeSeverity(record.severity),
    line,
    column,
  }
}

function parseFile(raw: unknown): ValidateFileResult | null {
  const record = asRecord(raw)
  if (!record) return null
  const path =
    typeof record.path === 'string' && record.path.trim()
      ? record.path.trim().replace(/\\/g, '/')
      : ''
  if (!path) return null
  const issues = Array.isArray(record.issues)
    ? record.issues.map(parseIssue).filter((issue): issue is ValidateIssue => issue != null)
    : []
  const ok = record.ok === true && issues.length === 0
  return { path, ok, issues }
}

function collectPendingPaths(input?: string, summary?: string): string[] {
  const fromInput = asRecord(tryParseJson(input))
  const paths: string[] = []
  if (fromInput) {
    if (typeof fromInput.path === 'string' && fromInput.path.trim()) {
      paths.push(fromInput.path.trim().replace(/\\/g, '/'))
    }
    if (Array.isArray(fromInput.paths)) {
      for (const entry of fromInput.paths) {
        if (typeof entry === 'string' && entry.trim()) {
          paths.push(entry.trim().replace(/\\/g, '/'))
        }
      }
    }
  }
  if (paths.length === 0 && summary?.trim() && !/^(ok|errors|done|failed)$/i.test(summary.trim())) {
    for (const part of summary.split(',')) {
      const path = part.trim().replace(/\\/g, '/')
      if (path) paths.push(path)
    }
  }
  return [...new Set(paths)]
}

export function parseValidate4dmTool(
  input?: string,
  output?: string,
  error?: string,
  summary?: string
): ParsedValidate4dmTool {
  const pendingPaths = collectPendingPaths(input, summary)
  const parsed = asRecord(tryParseJson(output))

  if (!parsed) {
    const errorMessage =
      (typeof error === 'string' && error.trim() && !/^4D LSP reported errors$/i.test(error.trim())
        ? error.trim()
        : undefined) ||
      (typeof output === 'string' && output.trim() && !output.trim().startsWith('{')
        ? output.trim()
        : undefined)
    return {
      kind: 'validate',
      files: [],
      ok: false,
      lspConnected: true,
      errorMessage,
      errorCount: errorMessage ? 1 : 0,
      warningCount: 0,
      pendingPaths,
    }
  }

  const files = Array.isArray(parsed.files)
    ? parsed.files.map(parseFile).filter((file): file is ValidateFileResult => file != null)
    : []

  let errorCount = 0
  let warningCount = 0
  for (const file of files) {
    for (const issue of file.issues) {
      if (issue.severity === 'warning' || issue.severity === 'info') warningCount += 1
      else errorCount += 1
    }
  }

  const lspConnected = parsed.lspConnected !== false
  const hostError =
    typeof parsed.error === 'string' && parsed.error.trim() ? parsed.error.trim() : undefined
  const ok = parsed.ok === true && lspConnected && !hostError && errorCount === 0

  if (!ok && errorCount === 0 && warningCount === 0 && hostError) {
    errorCount = 1
  }

  return {
    kind: 'validate',
    files,
    ok,
    lspConnected,
    errorMessage: hostError,
    errorCount,
    warningCount,
    pendingPaths: files.length > 0 ? files.map((file) => file.path) : pendingPaths,
  }
}

export function fileBasename(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  return normalized.split('/').pop() || normalized
}

export function issueLocationLabel(issue: ValidateIssue): string | null {
  if (issue.line == null) return null
  if (issue.column == null) return String(issue.line)
  return `${issue.line}:${issue.column}`
}
