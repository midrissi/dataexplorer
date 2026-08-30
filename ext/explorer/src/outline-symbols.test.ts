import { describe, expect, test } from 'bun:test'
import { LspSymbolKind, normalizeDocumentSymbols } from '@4d/ide-protocol'
import {
  outlineSymbolCount,
  parseOutlineHeuristics,
  resolveOutlineLanguage,
} from './outline-symbols'

describe('normalizeDocumentSymbols', () => {
  test('maps hierarchical DocumentSymbol', () => {
    const symbols = normalizeDocumentSymbols([
      {
        name: 'GitService',
        kind: LspSymbolKind.Class,
        range: { start: { line: 0, character: 0 }, end: { line: 10, character: 0 } },
        selectionRange: { start: { line: 0, character: 6 }, end: { line: 0, character: 16 } },
        children: [
          {
            name: 'subscribe',
            kind: LspSymbolKind.Method,
            range: { start: { line: 4, character: 2 }, end: { line: 6, character: 3 } },
            selectionRange: { start: { line: 4, character: 2 }, end: { line: 4, character: 11 } },
          },
        ],
      },
    ])
    expect(symbols).toHaveLength(1)
    expect(symbols[0]?.name).toBe('GitService')
    expect(symbols[0]?.line).toBe(1)
    expect(symbols[0]?.column).toBe(7)
    expect(symbols[0]?.children[0]?.name).toBe('subscribe')
    expect(symbols[0]?.children[0]?.line).toBe(5)
  })

  test('maps flat SymbolInformation', () => {
    const symbols = normalizeDocumentSymbols([
      {
        name: 'foo',
        kind: LspSymbolKind.Function,
        location: {
          uri: 'file:///x.ts',
          range: { start: { line: 2, character: 0 }, end: { line: 4, character: 1 } },
        },
      },
    ])
    expect(symbols[0]?.name).toBe('foo')
    expect(symbols[0]?.line).toBe(3)
  })
})

describe('resolveOutlineLanguage', () => {
  test('prefers languageId then path extension', () => {
    expect(resolveOutlineLanguage('markdown')).toBe('markdown')
    expect(resolveOutlineLanguage('plaintext', '/x/readme.md')).toBe('markdown')
    expect(resolveOutlineLanguage('4dm')).toBe('4d')
  })
})

describe('parseOutlineHeuristics', () => {
  test('parses 4D method files (vars and arrays at file scope)', () => {
    const content = [
      '//%attributes = ""',
      '',
      'var $1 : Text',
      'var $2 : Pointer',
      '',
      'var $String : Text',
      'var $iMax : Integer',
      'ARRAY TEXT($aFields; 56)',
      '$aFields{1}:="RdvId:"',
    ].join('\n')
    const symbols = parseOutlineHeuristics(content, '4d')
    expect(symbols.map((s) => s.name)).toEqual(['$1', '$2', '$String', '$iMax', '$aFields'])
    expect(symbols[0]?.kind).toBe(LspSymbolKind.Field)
    expect(symbols[0]?.detail).toBe('Text')
    expect(symbols[2]?.kind).toBe(LspSymbolKind.Variable)
    expect(symbols[4]?.kind).toBe(LspSymbolKind.Array)
    expect(symbols[4]?.detail).toBe('ARRAY TEXT')
  })

  test('parses 4D properties, constructor, functions, and nested vars', () => {
    const content = [
      'property running : Boolean',
      'property task : Text',
      '',
      'shared singleton Class constructor()',
      '\tThis.running:=False',
      '',
      'exposed Function get status() : Object',
      '\treturn {}',
      '',
      'exposed Function run($flow : Object)',
      '\tvar $nodes : Collection',
      '\tvar $node; $next : Object',
      '\treturn',
    ].join('\n')
    const symbols = parseOutlineHeuristics(content, '4d')
    expect(symbols.map((s) => s.name)).toEqual([
      'running',
      'task',
      'Constructor',
      'get status',
      'run',
    ])
    expect(symbols.find((s) => s.name === 'running')?.kind).toBe(LspSymbolKind.Property)
    expect(symbols.find((s) => s.name === 'run')?.children.map((c) => c.name)).toEqual([
      '$nodes',
      '$node',
      '$next',
    ])
    expect(outlineSymbolCount(symbols)).toBe(8)
  })

  test('parses 4D class extends with nested methods', () => {
    const content = [
      'Class extends Object',
      '',
      'Function subscribe()',
      '\treturn 1',
      '',
      'Function getStatus()',
      '\treturn This.status',
    ].join('\n')
    const symbols = parseOutlineHeuristics(content, '4d')
    expect(symbols[0]?.name).toContain('Class extends')
    expect(symbols[0]?.children.map((c) => c.name)).toEqual(['subscribe', 'getStatus'])
  })

  test('parses markdown headings as a tree', () => {
    const symbols = parseOutlineHeuristics(
      '# Title\n\n## Section\n\n### Nested\n\n## Other\n',
      'markdown'
    )
    expect(symbols).toHaveLength(1)
    expect(symbols[0]?.name).toBe('Title')
    expect(symbols[0]?.children.map((c) => c.name)).toEqual(['Section', 'Other'])
    expect(symbols[0]?.children[0]?.children[0]?.name).toBe('Nested')
  })

  test('parses html headings and ids', () => {
    const symbols = parseOutlineHeuristics(
      '<main>\n  <h1>Hello</h1>\n  <div id="card">x</div>\n</main>\n',
      'html'
    )
    expect(symbols.map((s) => s.name)).toEqual(['<main>', 'Hello', '#card'])
  })

  test('parses json arrays with indices and property details', () => {
    const content = `[
    {
        "name": "index.html",
        "path": "index.html",
        "type": "file",
        "content": "<html>Hello World</html>"
    },
    {
        "name": "style.css",
        "path": "style.css",
        "type": "file",
        "content": "body { background-color: #f0f0f0; }"
    }
]
`
    const symbols = parseOutlineHeuristics(content, 'json')
    expect(symbols.map((s) => s.name)).toEqual(['0', '1'])
    expect(symbols[0]?.kind).toBe(LspSymbolKind.Object)
    expect(symbols[0]?.children.map((c) => c.name)).toEqual(['name', 'path', 'type', 'content'])
    expect(symbols[0]?.children[0]?.detail).toBe('index.html')
    expect(symbols[0]?.children[0]?.kind).toBe(LspSymbolKind.String)
    expect(symbols[1]?.children[0]?.detail).toBe('style.css')
    expect(symbols[0]?.line).toBe(2)
  })

  test('parses json object roots as properties', () => {
    const symbols = parseOutlineHeuristics(
      '{\n  "name": "x",\n  "nested": {\n    "child": 1\n  }\n}\n',
      'json'
    )
    expect(symbols.map((s) => s.name)).toEqual(['name', 'nested'])
    expect(symbols[0]?.detail).toBe('x')
    expect(symbols[1]?.kind).toBe(LspSymbolKind.Object)
    expect(symbols[1]?.children[0]?.name).toBe('child')
    expect(symbols[1]?.children[0]?.detail).toBe('1')
    expect(symbols[1]?.children[0]?.line).toBe(4)
  })

  test('parses TypeScript-like functions', () => {
    const symbols = parseOutlineHeuristics(
      'export function hello() {}\nclass Foo {}\n',
      'typescript'
    )
    expect(symbols.map((s) => s.name)).toEqual(['hello', 'Foo'])
  })

  test('infers markdown from path when language is plaintext', () => {
    const symbols = parseOutlineHeuristics('# Hi\n', 'plaintext', '/docs/readme.md')
    expect(symbols[0]?.name).toBe('Hi')
  })
})
