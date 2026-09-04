import type { FileValidationResult } from '@4d/ide-extension-api'

export type DiagnosticsHost = {
  project: { resolveRelativePath: (path: string) => string | null | undefined }
  fs: {
    exists: (path: string) => Promise<boolean>
    readTextFile: (path: string) => Promise<string>
  }
  fileValidation: {
    validateFiles: (
      requests: Array<{ path: string; content: string }>
    ) => Promise<FileValidationResult[]>
  }
  lsp: {
    listSessions: () => Promise<Array<{ alive?: boolean }>>
  }
}

export type DiagnosticsToolResult = {
  ok: boolean
  lspConnected: boolean
  files: FileValidationResult[]
  error?: string
}

function collectPaths(args: Record<string, unknown>): string[] {
  const fromList = Array.isArray(args.paths)
    ? args.paths.filter((entry): entry is string => typeof entry === 'string')
    : []
  const fromSingle = typeof args.path === 'string' && args.path.trim() ? [args.path] : []
  return [
    ...new Set([...fromList, ...fromSingle].map((entry) => entry.trim().replace(/\\/g, '/'))),
  ].filter(Boolean)
}

export async function isLspConnected(host: DiagnosticsHost): Promise<boolean> {
  try {
    const sessions = await host.lsp.listSessions()
    return sessions.some((session) => session.alive !== false)
  } catch {
    return false
  }
}

export async function runDiagnosticsHostTool(
  host: DiagnosticsHost,
  args: Record<string, unknown>
): Promise<DiagnosticsToolResult> {
  const paths = collectPaths(args)
  if (paths.length === 0) {
    return {
      ok: false,
      lspConnected: await isLspConnected(host),
      files: [],
      error: 'No path given',
    }
  }

  const lspConnected = await isLspConnected(host)
  const files: FileValidationResult[] = []
  const requests: Array<{ path: string; content: string }> = []

  for (const path of paths) {
    const absolute = host.project.resolveRelativePath(path) ?? path
    if (!(await host.fs.exists(absolute))) {
      files.push({
        path,
        ok: false,
        issues: [{ message: 'File not found', severity: 'error' }],
      })
      continue
    }
    const content = await host.fs.readTextFile(absolute)
    requests.push({ path, content })
  }

  if (requests.length > 0) {
    if (!lspConnected) {
      for (const request of requests) {
        files.push({
          path: request.path,
          ok: false,
          issues: [
            {
              message: '4D language server is not connected. Open a .4dm file and retry.',
              severity: 'error',
            },
          ],
        })
      }
    } else {
      const validated = await host.fileValidation.validateFiles(requests)
      files.push(...validated)
    }
  }

  const ok = files.length > 0 && files.every((file) => file.ok)
  return { ok, lspConnected, files }
}
