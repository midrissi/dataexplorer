import { describe, expect, test } from 'bun:test'
import { DisposableStore, toDisposable } from './disposable'
import { createUri, monacoModelUri, uriEquals, uriToPath } from './uri'

describe('uri', () => {
  test('createUri and uriToPath round-trip path', () => {
    const uri = createUri('/Project/Sources/Method.4dm')
    expect(uri.scheme).toBe('file')
    expect(uriToPath(uri)).toBe('/Project/Sources/Method.4dm')
  })

  test('uriEquals compares scheme and path', () => {
    expect(uriEquals(createUri('/a'), createUri('/a'))).toBe(true)
    expect(uriEquals(createUri('/a'), createUri('/b'))).toBe(false)
  })

  test('monacoModelUri uses file:// for absolute paths and uniquifies by group', () => {
    expect(monacoModelUri('/Project/a.4dm')).toBe('file:///Project/a.4dm')
    expect(monacoModelUri('/Project/a.4dm', 'eg-2')).toBe('file:///Project/a.4dm#eg-2')
  })
})

describe('disposable', () => {
  test('toDisposable runs dispose callback once', () => {
    let calls = 0
    const disposable = toDisposable(() => {
      calls += 1
    })
    disposable.dispose()
    expect(calls).toBe(1)
  })

  test('DisposableStore disposes in reverse registration order', () => {
    const order: number[] = []
    const store = new DisposableStore()
    store.add(toDisposable(() => order.push(1)))
    store.add(toDisposable(() => order.push(2)))
    store.dispose()
    expect(order).toEqual([2, 1])
  })
})
