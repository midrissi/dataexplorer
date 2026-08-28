import { describe, expect, test } from 'bun:test'
import {
  extractCommandIdsFromMarkdown,
  mapHoverResult,
  parseMarkdownCommandUri,
} from './lsp-monaco-mappers'

describe('parseMarkdownCommandUri', () => {
  test('parses command id without args', () => {
    expect(parseMarkdownCommandUri('command:4d.showDocumentation')).toEqual({
      command: '4d.showDocumentation',
      args: [],
    })
  })

  test('parses command id with json args', () => {
    expect(parseMarkdownCommandUri('command:4d.showDocumentation?%5B1%2C2%5D')).toEqual({
      command: '4d.showDocumentation',
      args: [1, 2],
    })
  })
})

describe('mapHoverResult', () => {
  test('marks hover markdown as trusted and enables embedded commands', () => {
    const hover = mapHoverResult({
      contents: {
        kind: 'markdown',
        value: 'Docs\n\n[Show documentation](command:4d.showDocumentation)',
      },
    })

    expect(hover?.contents).toEqual([
      {
        value: 'Docs\n\n[Show documentation](command:4d.showDocumentation)',
        isTrusted: { enabledCommands: ['4d.showDocumentation'] },
      },
    ])
  })

  test('extractCommandIdsFromMarkdown finds command links', () => {
    expect(
      extractCommandIdsFromMarkdown('[Show documentation](command:tool4d.openDocs?%5B%5D)'),
    ).toEqual(['tool4d.openDocs'])
  })
})
