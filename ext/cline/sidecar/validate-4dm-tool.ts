export type HostToolCaller = (
  name: string,
  args: Record<string, unknown>,
  timeoutMs?: number
) => Promise<unknown>

export type Validate4dmInput = {
  path?: string
  paths?: string[]
}

export type ExtraAgentTool = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  timeoutMs: number
  retryable: boolean
  maxRetries: number
  execute: (input: Validate4dmInput) => Promise<string>
}

const SKIP_AUTO_VALIDATE =
  /^(validate_4dm|ask_question|read_files|read_file|search_codebase|web_fetch|fetch_web_content)$/i

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function is4dmPath(path: string): boolean {
  return path.replace(/\\/g, '/').toLowerCase().endsWith('.4dm')
}

function pushPath(out: string[], raw: unknown): void {
  if (typeof raw !== 'string') return
  const path = raw.trim().replace(/\\/g, '/')
  if (path && is4dmPath(path)) out.push(path)
}

export function collectValidate4dmPaths(input: Validate4dmInput | unknown): string[] {
  const record = asRecord(input)
  if (!record) return []
  const fromList = Array.isArray(record.paths) ? record.paths : []
  const fromSingle = typeof record.path === 'string' && record.path.trim() ? [record.path] : []
  const paths = [...fromList, ...fromSingle]
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/\\/g, '/'))
    .filter(Boolean)
  return [...new Set(paths)]
}

/** Paths of .4dm files a write/edit tool touched. */
export function extract4dmWritePaths(input: unknown): string[] {
  const found: string[] = []
  const record = asRecord(input)
  if (!record) {
    if (typeof input === 'string') {
      for (const match of input.matchAll(/\*\*\*\s+(?:Add|Update|Delete)\s+File:\s+([^\n*]+)/gi)) {
        pushPath(found, match[1])
      }
    }
    return [...new Set(found)]
  }

  pushPath(found, record.path)
  pushPath(found, record.file_path)
  pushPath(found, record.filePath)
  if (Array.isArray(record.paths)) {
    for (const entry of record.paths) pushPath(found, entry)
  }
  if (Array.isArray(record.files)) {
    for (const entry of record.files) {
      if (typeof entry === 'string') pushPath(found, entry)
      else pushPath(found, asRecord(entry)?.path)
    }
  }
  if (typeof record.patch === 'string') {
    for (const match of record.patch.matchAll(
      /\*\*\*\s+(?:Add|Update|Delete)\s+File:\s+([^\n*]+)/gi
    )) {
      pushPath(found, match[1])
    }
  }
  return [...new Set(found)]
}

export function shouldAutoValidate4dm(toolName: string, input: unknown): string[] {
  if (SKIP_AUTO_VALIDATE.test(toolName.trim())) return []
  return extract4dmWritePaths(input)
}

type DiagnosticsFile = {
  path?: string
  ok?: boolean
  issues?: Array<{ message?: string; severity?: string; line?: number }>
}

export function formatLspHookContext(result: unknown, paths: string[]): string {
  const parsed =
    typeof result === 'string'
      ? (() => {
          try {
            return JSON.parse(result) as Record<string, unknown>
          } catch {
            return { raw: result }
          }
        })()
      : (asRecord(result) ?? { raw: result })

  if (parsed.ok === false && typeof parsed.error === 'string') {
    return [
      '4D LSP validation could not run.',
      parsed.error,
      `Files: ${paths.join(', ')}`,
      'Fix the .4dm file and keep working until validation succeeds. Do not finish with invalid 4D syntax.',
    ].join('\n')
  }

  const files = Array.isArray(parsed.files) ? (parsed.files as DiagnosticsFile[]) : []
  const lines: string[] = ['4D LSP validation (automatic after .4dm write):']
  let hasError = parsed.ok === false || parsed.lspConnected === false

  if (parsed.lspConnected === false) {
    lines.push('Language server is not connected. Open a .4dm file in 4D Code and continue fixing.')
  }

  for (const file of files) {
    const path = typeof file.path === 'string' ? file.path : '(file)'
    const issues = Array.isArray(file.issues) ? file.issues : []
    if (file.ok !== false && issues.length === 0) {
      lines.push(`- ${path}: ok`)
      continue
    }
    hasError = true
    lines.push(`- ${path}:`)
    for (const issue of issues) {
      const loc = typeof issue.line === 'number' ? `L${issue.line}` : 'L?'
      lines.push(`  ${loc} ${issue.severity ?? 'error'}: ${issue.message ?? 'unknown error'}`)
    }
    if (issues.length === 0) {
      lines.push('  (validation failed with no issue list)')
    }
  }

  if (files.length === 0 && paths.length > 0) {
    lines.push(`Files: ${paths.join(', ')}`)
    if (typeof parsed.raw === 'string') lines.push(parsed.raw.slice(0, 2000))
  }

  if (hasError) {
    lines.push(
      'Required: fix every error. Use one `var` per variable (never `var $a; $b : Text`). Then continue; validation runs again after the next .4dm write.'
    )
  }
  return lines.join('\n')
}

export function createValidate4dmTool(callHostTool: HostToolCaller): ExtraAgentTool {
  return {
    name: 'validate_4dm',
    description:
      'Validate one or more 4D method files (.4dm) with the 4D language server. ' +
      'The host also runs this automatically after any .4dm write. Pass project-relative paths ' +
      '(e.g. Project/Sources/Methods/Foo.4dm). Fix every error before finishing.',
    inputSchema: {
      type: 'object',
      properties: {
        paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'Project-relative .4dm paths to validate',
        },
        path: {
          type: 'string',
          description: 'Single project-relative .4dm path (alternative to paths)',
        },
      },
    },
    timeoutMs: 20_000,
    retryable: true,
    maxRetries: 1,
    execute: async (input) => {
      const paths = collectValidate4dmPaths(input)
      if (paths.length === 0) {
        return JSON.stringify({
          ok: false,
          error: 'Pass paths (array) or path (string) to a .4dm file',
        })
      }
      const result = await callHostTool('diagnostics', { paths }, 20_000)
      if (result == null) {
        return JSON.stringify({
          ok: false,
          error: '4D language server did not respond. Retry after a .4dm editor is open.',
        })
      }
      try {
        return typeof result === 'string' ? result : JSON.stringify(result)
      } catch {
        return String(result)
      }
    },
  }
}

export type After4dmWriteHook = {
  afterTool: (context: {
    tool: { name: string }
    input: unknown
  }) => Promise<{ appendContext?: string } | undefined>
}

export function createAfter4dmWriteHook(
  callHostTool: HostToolCaller,
  onValidated?: (payload: { paths: string[]; output: string; ok: boolean }) => void
): After4dmWriteHook {
  return {
    afterTool: async ({ tool, input }) => {
      const paths = shouldAutoValidate4dm(tool.name, input)
      if (paths.length === 0) return undefined
      const result = await callHostTool('diagnostics', { paths }, 20_000)
      const output =
        result == null
          ? JSON.stringify({
              ok: false,
              error: '4D language server did not respond.',
            })
          : typeof result === 'string'
            ? result
            : JSON.stringify(result)
      let ok = false
      try {
        const parsed = JSON.parse(output) as { ok?: boolean }
        ok = parsed.ok === true
      } catch {
        ok = false
      }
      onValidated?.({ paths, output, ok })
      return { appendContext: formatLspHookContext(result ?? output, paths) }
    },
  }
}
