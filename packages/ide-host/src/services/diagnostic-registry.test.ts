import { describe, expect, test } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DiagnosticRegistry } from '../services/diagnostic-registry'
import {
  countProblemSeverities,
  groupProblemsByFile,
  problemFileLabel,
  problemLocationLabel,
} from '../workbench/problems-panel-helpers'

describe('DiagnosticRegistry', () => {
  test('stores diagnostics by owner and uri', () => {
    const registry = new DiagnosticRegistry()
    registry.set('4d-lsp', '/proj/A.4dm', [
      {
        message: 'Syntax error',
        severity: 'error',
        range: {
          start: { line: 2, character: 0 },
          end: { line: 2, character: 5 },
        },
      },
    ])
    registry.set('ext.lint', '/proj/A.4dm', [
      {
        message: 'Style',
        severity: 'warning',
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
    ])

    const forUri = registry.getForUri('/proj/A.4dm')
    expect(forUri).toHaveLength(2)
    expect(registry.getAll()).toHaveLength(2)
  })

  test('createCollection set/clear/dispose', () => {
    const registry = new DiagnosticRegistry()
    const collection = registry.createCollection('mine')
    collection.set(createUri('/x.4dm'), [
      {
        message: 'oops',
        severity: 'error',
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
    ])
    expect(registry.getAll()).toHaveLength(1)
    collection.clear()
    expect(registry.getAll()).toHaveLength(0)

    collection.set('/y.4dm', [
      {
        message: 'again',
        severity: 'warning',
        range: {
          start: { line: 1, character: 0 },
          end: { line: 1, character: 1 },
        },
      },
    ])
    collection.dispose()
    expect(registry.getAll()).toHaveLength(0)
  })

  test('normalizes file:// uris', () => {
    const registry = new DiagnosticRegistry()
    registry.set('owner', 'file:///Users/me/a.4dm', [
      {
        message: 'm',
        severity: 'error',
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
    ])
    expect(registry.getForUri('/Users/me/a.4dm')).toHaveLength(1)
  })

  test('onDidChangeDiagnostics fires with uris', () => {
    const registry = new DiagnosticRegistry()
    const events: string[][] = []
    registry.onDidChangeDiagnostics((e) => events.push(e.uris))
    registry.set('o', '/a.4dm', [
      {
        message: 'm',
        severity: 'error',
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
    ])
    expect(events).toEqual([['/a.4dm']])
  })
})

describe('problems panel helpers', () => {
  test('groupProblemsByFile sorts and labels relative to project', () => {
    const groups = groupProblemsByFile(
      [
        {
          uri: '/proj/Project/Sources/B.4dm',
          owner: '4d-lsp',
          diagnostic: {
            message: 'second',
            severity: 'warning',
            range: {
              start: { line: 5, character: 0 },
              end: { line: 5, character: 1 },
            },
          },
        },
        {
          uri: '/proj/Project/Sources/A.4dm',
          owner: '4d-lsp',
          diagnostic: {
            message: 'first',
            severity: 'error',
            range: {
              start: { line: 1, character: 2 },
              end: { line: 1, character: 3 },
            },
          },
        },
      ],
      '/proj'
    )
    expect(groups).toHaveLength(2)
    expect(groups[0]?.label).toBe('Project/Sources/A.4dm')
    expect(groups[0]?.errorCount).toBe(1)
    expect(groups[1]?.label).toBe('Project/Sources/B.4dm')
  })

  test('countProblemSeverities and location label', () => {
    const entries = [
      {
        uri: '/a',
        owner: 'x',
        diagnostic: {
          message: 'e',
          severity: 'error' as const,
          range: {
            start: { line: 3, character: 4 },
            end: { line: 3, character: 5 },
          },
        },
      },
      {
        uri: '/a',
        owner: 'x',
        diagnostic: {
          message: 'w',
          severity: 'warning' as const,
          range: {
            start: { line: 0, character: 0 },
            end: { line: 0, character: 1 },
          },
        },
      },
    ]
    expect(countProblemSeverities(entries)).toEqual({
      errors: 1,
      warnings: 1,
      infos: 0,
      hints: 0,
      total: 2,
    })
    const [first] = entries
    expect(first).toBeDefined()
    if (!first) return
    expect(problemLocationLabel(first)).toBe('4:5')
    expect(problemFileLabel('/proj/foo/bar.4dm', '/proj')).toBe('foo/bar.4dm')
  })
})
