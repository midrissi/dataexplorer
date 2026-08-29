import { describe, expect, test } from 'bun:test'
import { EditorNavigationHistory } from './editor-navigation-history'

describe('EditorNavigationHistory', () => {
  test('records locations and navigates back/forward', () => {
    const history = new EditorNavigationHistory(50, 10)
    history.notify({ path: '/a.4dm', line: 1, column: 1 })
    history.notify({ path: '/b.4dm', line: 5, column: 2 })
    history.notify({ path: '/c.4dm', line: 10, column: 1 })

    expect(history.canGoBack()).toBe(true)
    expect(history.canGoForward()).toBe(false)

    expect(history.goBack()).toEqual({ path: '/b.4dm', line: 5, column: 2 })
    expect(history.goBack()).toEqual({ path: '/a.4dm', line: 1, column: 1 })
    expect(history.canGoBack()).toBe(false)

    expect(history.goForward()).toEqual({ path: '/b.4dm', line: 5, column: 2 })
    expect(history.canGoForward()).toBe(true)
  })

  test('replaces nearby cursor moves in the same file', () => {
    const history = new EditorNavigationHistory(50, 10)
    history.notify({ path: '/a.4dm', line: 20, column: 1 })
    history.notify({ path: '/a.4dm', line: 25, column: 3 })
    expect(history.snapshot().stack).toEqual([{ path: '/a.4dm', line: 25, column: 3 }])

    history.notify({ path: '/a.4dm', line: 50, column: 1 })
    expect(history.snapshot().stack).toEqual([
      { path: '/a.4dm', line: 25, column: 3 },
      { path: '/a.4dm', line: 50, column: 1 },
    ])
  })

  test('clears forward stack when navigating after going back', () => {
    const history = new EditorNavigationHistory()
    history.notify({ path: '/a.4dm', line: 1, column: 1 })
    history.notify({ path: '/b.4dm', line: 1, column: 1 })
    history.notify({ path: '/c.4dm', line: 1, column: 1 })
    history.goBack()
    history.notify({ path: '/d.4dm', line: 1, column: 1 })
    expect(history.snapshot().stack.map((e) => e.path)).toEqual(['/a.4dm', '/b.4dm', '/d.4dm'])
    expect(history.canGoForward()).toBe(false)
  })

  test('does not push while navigating', () => {
    const history = new EditorNavigationHistory()
    history.notify({ path: '/a.4dm', line: 1, column: 1 })
    history.notify({ path: '/b.4dm', line: 1, column: 1 })
    history.beginNavigating()
    history.goBack()
    history.notify({ path: '/a.4dm', line: 3, column: 1 })
    history.endNavigating()
    expect(history.snapshot().stack).toEqual([
      { path: '/a.4dm', line: 3, column: 1 },
      { path: '/b.4dm', line: 1, column: 1 },
    ])
    expect(history.snapshot().index).toBe(0)
  })
})
