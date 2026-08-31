import { describe, expect, test } from 'bun:test'
import { listEditorsForFile, resolveEditor } from './editor-registry'

const manifests = [
  {
    id: '4d.method',
    displayName: 'Method',
    contributes: {
      editors: [
        {
          id: '4d.method',
          label: '4D Method',
          filenamePatterns: ['**/*.4dm'],
          languages: ['4d'],
          priority: 10,
        },
      ],
      languages: [{ id: '4d', extensions: ['.4dm'] }],
    },
  },
  {
    id: 'workbench',
    displayName: 'Workbench',
    contributes: {
      editors: [
        {
          id: 'workbench.hex',
          label: 'Hex Editor',
          filenamePatterns: ['**/*'],
          priority: -1100,
        },
        {
          id: 'workbench.text',
          label: 'Text Editor',
          filenamePatterns: ['**/*'],
          priority: -1000,
        },
      ],
    },
  },
]

describe('editor-registry', () => {
  test('resolveEditor prefers higher priority match', () => {
    const editors = new Map<string, unknown>([
      ['4d.method', 'method'],
      ['workbench.hex', 'hex'],
      ['workbench.text', 'text'],
    ])

    const resolved = resolveEditor({
      path: '/project/Sources/Methods/Foo.4dm',
      languageId: '4d',
      projectDir: '/project',
      manifests,
      editors: editors as never,
    })

    expect(resolved?.editorId).toBe('4d.method')
  })

  test('resolveEditor honors explicit editorId override', () => {
    const editors = new Map<string, unknown>([
      ['4d.method', 'method'],
      ['workbench.hex', 'hex'],
      ['workbench.text', 'text'],
    ])

    const resolved = resolveEditor({
      path: '/project/Sources/Methods/Foo.4dm',
      languageId: '4d',
      editorId: 'workbench.text',
      projectDir: '/project',
      manifests,
      editors: editors as never,
    })

    expect(resolved?.editorId).toBe('workbench.text')
  })

  test('listEditorsForFile can ignore language filter for reopen menu', () => {
    const listed = listEditorsForFile({
      path: '/project/Sources/Methods/Foo.4dm',
      languageId: 'plaintext',
      projectDir: '/project',
      manifests,
      registeredEditorIds: ['4d.method', 'workbench.hex', 'workbench.text'],
      ignoreLanguage: true,
    })

    expect(listed.map((entry) => entry.editorId)).toEqual([
      '4d.method',
      'workbench.text',
      'workbench.hex',
    ])
  })

  test('listEditorsForFile includes hex for any path', () => {
    const listed = listEditorsForFile({
      path: '/project/Sources/HTTPHandlers.json',
      languageId: 'json',
      projectDir: '/project',
      manifests,
      registeredEditorIds: ['workbench.hex', 'workbench.text'],
    })

    expect(listed.map((entry) => entry.editorId)).toEqual(['workbench.text', 'workbench.hex'])
  })

  test('resolveEditor keeps text as automatic default over hex', () => {
    const editors = new Map<string, unknown>([
      ['workbench.hex', 'hex'],
      ['workbench.text', 'text'],
    ])
    const resolved = resolveEditor({
      path: '/project/readme.md',
      languageId: 'markdown',
      projectDir: '/project',
      manifests,
      editors: editors as never,
    })
    expect(resolved?.editorId).toBe('workbench.text')
  })

  test('resolveEditor opens .4dcode/settings.json with settings editor', () => {
    const withSettings = [
      {
        id: 'workbench',
        displayName: 'Workbench',
        contributes: {
          editors: [
            {
              id: 'workbench.settings',
              label: 'Settings Editor',
              filenamePatterns: ['**/.4dcode/settings.json'],
              priority: 2000,
            },
            {
              id: 'workbench.hex',
              label: 'Hex Editor',
              filenamePatterns: ['**/*'],
              priority: -1100,
            },
            {
              id: 'workbench.text',
              label: 'Text Editor',
              filenamePatterns: ['**/*'],
              priority: -1000,
            },
          ],
        },
      },
    ]
    const editors = new Map<string, unknown>([
      ['workbench.settings', 'settings'],
      ['workbench.hex', 'hex'],
      ['workbench.text', 'text'],
    ])
    const resolved = resolveEditor({
      path: '/project/.4dcode/settings.json',
      languageId: 'json',
      projectDir: '/project',
      manifests: withSettings,
      editors: editors as never,
    })
    expect(resolved?.editorId).toBe('workbench.settings')

    const listed = listEditorsForFile({
      path: '/project/.4dcode/settings.json',
      languageId: 'json',
      projectDir: '/project',
      manifests: withSettings,
      registeredEditorIds: ['workbench.settings', 'workbench.hex', 'workbench.text'],
      ignoreLanguage: true,
    })
    expect(listed.map((entry) => entry.editorId)).toEqual([
      'workbench.settings',
      'workbench.text',
      'workbench.hex',
    ])
  })

  test('resolveEditor can open .4dcode/settings.json as text when editorId is set', () => {
    const withSettings = [
      {
        id: 'workbench',
        displayName: 'Workbench',
        contributes: {
          editors: [
            {
              id: 'workbench.settings',
              label: 'Settings Editor',
              filenamePatterns: ['**/.4dcode/settings.json'],
              priority: 2000,
            },
            {
              id: 'workbench.text',
              label: 'Text Editor',
              filenamePatterns: ['**/*'],
              priority: -1000,
            },
          ],
        },
      },
    ]
    const editors = new Map<string, unknown>([
      ['workbench.settings', 'settings'],
      ['workbench.text', 'text'],
    ])
    const resolved = resolveEditor({
      path: '/project/.4dcode/settings.json',
      languageId: 'json',
      editorId: 'workbench.text',
      projectDir: '/project',
      manifests: withSettings,
      editors: editors as never,
    })
    expect(resolved?.editorId).toBe('workbench.text')
  })
})
