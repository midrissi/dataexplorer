import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from '@4d/ide-project'
import { describe, expect, it } from 'vitest'
import { FileValidationRegistry } from './file-validation-registry'
import { createLspRegistry } from './lsp-registry'

describe('FileValidationRegistry', () => {
  it('runs matching providers and aggregates issues', async () => {
    const registry = new FileValidationRegistry()
    const documentManager = new DocumentManager({
      readTextFile: async () => '',
      writeTextFile: async () => {},
      exists: async () => false,
    })
    registry.bindServices(createLspRegistry(), documentManager)

    registry.register('user.daylane', {
      pattern: '**/*.4dnotes',
      validate: (request) => ({
        path: request.path,
        ok: false,
        issues: [{ message: 'Invalid JSON', severity: 'error' }],
      }),
    })

    const results = await registry.validateFiles([
      { path: 'Project/Notes/board.4dnotes', content: '{ broken' },
    ])

    expect(results).toEqual([
      {
        path: 'Project/Notes/board.4dnotes',
        ok: false,
        issues: [{ message: 'Invalid JSON', severity: 'error' }],
      },
    ])
  })

  it('returns ok when no provider matches', async () => {
    const registry = new FileValidationRegistry()
    const documentManager = new DocumentManager({
      readTextFile: async () => '',
      writeTextFile: async () => {},
      exists: async () => false,
    })
    registry.bindServices(createLspRegistry(), documentManager)

    const results = await registry.validateFiles([{ path: 'readme.txt', content: 'hello' }])
    expect(results[0]?.ok).toBe(true)
    expect(results[0]?.issues).toEqual([])
  })

  it('restores documents opened only for LSP validation', async () => {
    const registry = new FileValidationRegistry()
    const lspRegistry = createLspRegistry()
    const documentManager = new DocumentManager({
      readTextFile: async () => 'on disk',
      writeTextFile: async () => {},
      exists: async () => true,
    })
    registry.bindServices(lspRegistry, documentManager)

    const absolute = '/tmp/project/Methods/foo.4dm'
    registry.register('4d.method', {
      pattern: '**/*.4dm',
      validate: async (request, host) => {
        const restore = await host.syncForLanguageValidation(absolute, request.content, '4d')
        await restore()
        return { path: request.path, ok: true, issues: [] }
      },
    })

    await registry.validateFiles([{ path: 'Project/Sources/Methods/foo.4dm', content: 'C_TEXT()' }])
    expect(documentManager.get(createUri(absolute))).toBeUndefined()
  })
})
