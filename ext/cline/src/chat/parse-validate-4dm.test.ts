import { describe, expect, test } from 'bun:test'
import { fileBasename, issueLocationLabel, parseValidate4dmTool } from './parse-validate-4dm'

describe('parseValidate4dmTool', () => {
  test('parses structured LSP diagnostics output', () => {
    const output = JSON.stringify({
      ok: false,
      lspConnected: true,
      files: [
        {
          path: 'Project/Sources/Methods/GetByMemberUID.4dm',
          ok: false,
          issues: [
            { message: 'Syntax error', severity: 'error', line: 22, column: 1 },
            {
              message: 'Impossible to cast Text to *',
              severity: 'error',
              line: 33,
              column: 19,
            },
            { message: 'Unused var', severity: 'warning', line: 10 },
          ],
        },
      ],
    })
    const parsed = parseValidate4dmTool(undefined, output, '4D LSP reported errors')
    expect(parsed.ok).toBe(false)
    expect(parsed.errorCount).toBe(2)
    expect(parsed.warningCount).toBe(1)
    expect(parsed.files).toHaveLength(1)
    expect(parsed.files[0]?.issues[0]?.message).toBe('Syntax error')
    expect(parsed.errorMessage).toBeUndefined()
  })

  test('parses host error without files', () => {
    const output = JSON.stringify({
      ok: false,
      error: 'Pass paths (array) or path (string) to a .4dm file',
    })
    const parsed = parseValidate4dmTool(undefined, output)
    expect(parsed.ok).toBe(false)
    expect(parsed.errorMessage).toContain('Pass paths')
    expect(parsed.errorCount).toBe(1)
  })

  test('marks success when ok and no issues', () => {
    const output = JSON.stringify({
      ok: true,
      lspConnected: true,
      files: [{ path: 'A.4dm', ok: true, issues: [] }],
    })
    const parsed = parseValidate4dmTool(undefined, output)
    expect(parsed.ok).toBe(true)
    expect(parsed.errorCount).toBe(0)
  })

  test('collects pending paths from input', () => {
    const parsed = parseValidate4dmTool(
      JSON.stringify({ paths: ['Project/Sources/Methods/Foo.4dm'] })
    )
    expect(parsed.pendingPaths).toEqual(['Project/Sources/Methods/Foo.4dm'])
  })
})

describe('validate helpers', () => {
  test('fileBasename and issueLocationLabel', () => {
    expect(fileBasename('Project/Sources/Methods/Foo.4dm')).toBe('Foo.4dm')
    expect(issueLocationLabel({ message: 'x', severity: 'error', line: 3, column: 4 })).toBe('3:4')
    expect(issueLocationLabel({ message: 'x', severity: 'error', line: 3 })).toBe('3')
  })
})
