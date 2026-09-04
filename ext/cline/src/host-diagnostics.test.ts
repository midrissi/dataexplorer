import { describe, expect, test } from 'bun:test'
import { type DiagnosticsHost, runDiagnosticsHostTool } from './host-diagnostics'

function host(overrides: Partial<DiagnosticsHost> = {}): DiagnosticsHost {
  return {
    project: { resolveRelativePath: (path) => `/proj/${path}` },
    fs: {
      exists: async (path) => path.endsWith('.4dm'),
      readTextFile: async () => '#DECLARE()->$out : Text\n$out:=""\n',
    },
    fileValidation: {
      validateFiles: async (requests) =>
        requests.map((request) => ({ path: request.path, ok: true, issues: [] })),
    },
    lsp: { listSessions: async () => [{ alive: true }] },
    ...overrides,
  }
}

describe('runDiagnosticsHostTool', () => {
  test('validates existing .4dm files via LSP file validation', async () => {
    const result = await runDiagnosticsHostTool(host(), {
      paths: ['Project/Sources/Methods/Foo.4dm'],
    })
    expect(result.ok).toBe(true)
    expect(result.lspConnected).toBe(true)
    expect(result.files).toEqual([
      { path: 'Project/Sources/Methods/Foo.4dm', ok: true, issues: [] },
    ])
  })

  test('reports missing files and disconnected LSP', async () => {
    const missing = await runDiagnosticsHostTool(host(), { path: 'gone.txt' })
    expect(missing.ok).toBe(false)
    expect(missing.files[0]?.issues[0]?.message).toBe('File not found')

    const disconnected = await runDiagnosticsHostTool(
      host({ lsp: { listSessions: async () => [] } }),
      { path: 'Project/Sources/Methods/Foo.4dm' }
    )
    expect(disconnected.ok).toBe(false)
    expect(disconnected.lspConnected).toBe(false)
    expect(disconnected.files[0]?.issues[0]?.message).toContain('not connected')
  })
})
