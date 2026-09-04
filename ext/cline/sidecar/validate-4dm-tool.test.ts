import { describe, expect, test } from 'bun:test'
import {
  collectValidate4dmPaths,
  createValidate4dmTool,
  extract4dmWritePaths,
  formatLspHookContext,
  shouldAutoValidate4dm,
} from './validate-4dm-tool'

describe('collectValidate4dmPaths', () => {
  test('reads paths array and single path', () => {
    expect(
      collectValidate4dmPaths({
        paths: ['Project/Sources/Methods/A.4dm', ''],
        path: 'Project/Sources/Methods/B.4dm',
      })
    ).toEqual(['Project/Sources/Methods/A.4dm', 'Project/Sources/Methods/B.4dm'])
  })
})

describe('extract4dmWritePaths', () => {
  test('reads editor and patch paths', () => {
    expect(extract4dmWritePaths({ path: 'Project/Sources/Methods/Foo.4dm' })).toEqual([
      'Project/Sources/Methods/Foo.4dm',
    ])
    expect(
      extract4dmWritePaths({
        patch: '*** Update File: Project/Sources/Methods/Bar.4dm\n@@',
      })
    ).toEqual(['Project/Sources/Methods/Bar.4dm'])
    expect(extract4dmWritePaths({ path: 'README.md' })).toEqual([])
  })
})

describe('shouldAutoValidate4dm', () => {
  test('skips readers and validate_4dm itself', () => {
    expect(shouldAutoValidate4dm('validate_4dm', { path: 'A.4dm' })).toEqual([])
    expect(shouldAutoValidate4dm('read_files', { path: 'A.4dm' })).toEqual([])
    expect(shouldAutoValidate4dm('editor', { path: 'A.4dm' })).toEqual(['A.4dm'])
  })
})

describe('formatLspHookContext', () => {
  test('lists line errors and requires a fix', () => {
    const text = formatLspHookContext(
      {
        ok: false,
        lspConnected: true,
        files: [
          {
            path: 'Foo.4dm',
            ok: false,
            issues: [{ line: 6, severity: 'error', message: 'syntax error' }],
          },
        ],
      },
      ['Foo.4dm']
    )
    expect(text).toContain('L6 error: syntax error')
    expect(text).toContain('Required: fix every error')
  })
})

describe('createValidate4dmTool', () => {
  test('returns a schema error when no paths are given', async () => {
    const tool = createValidate4dmTool(async () => ({ ok: true }))
    const raw = await tool.execute({})
    expect(JSON.parse(raw)).toMatchObject({ ok: false })
  })

  test('forwards paths to the diagnostics host tool', async () => {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const tool = createValidate4dmTool(async (name, args) => {
      calls.push({ name, args })
      return { ok: true, lspConnected: true, files: [] }
    })
    const raw = await tool.execute({ path: 'Project/Sources/Methods/Foo.4dm' })
    expect(calls).toEqual([
      {
        name: 'diagnostics',
        args: { paths: ['Project/Sources/Methods/Foo.4dm'] },
      },
    ])
    expect(JSON.parse(raw).ok).toBe(true)
  })
})
