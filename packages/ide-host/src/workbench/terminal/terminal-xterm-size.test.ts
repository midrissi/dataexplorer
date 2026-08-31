import { describe, expect, test } from 'bun:test'
import { containerHasUsableSize, shouldNotifyPtyResize } from './terminal-xterm-size'

describe('containerHasUsableSize', () => {
  test('rejects empty or 1px boxes (fit would stay at default 80 cols)', () => {
    expect(containerHasUsableSize(0, 100)).toBe(false)
    expect(containerHasUsableSize(100, 0)).toBe(false)
    expect(containerHasUsableSize(1, 1)).toBe(false)
  })

  test('accepts a laid-out pane', () => {
    expect(containerHasUsableSize(2, 2)).toBe(true)
    expect(containerHasUsableSize(800, 200)).toBe(true)
  })
})

describe('shouldNotifyPtyResize', () => {
  test('notifies while the PTY gate is closed so COLUMNS matches the fitted pane', () => {
    expect(shouldNotifyPtyResize(false, false)).toBe(true)
    expect(shouldNotifyPtyResize(true, false)).toBe(true)
  })

  test('skips SIGWINCH after restore once the gate is open (shell would clear)', () => {
    expect(shouldNotifyPtyResize(true, true)).toBe(false)
  })

  test('notifies after the user types (protect lifted)', () => {
    expect(shouldNotifyPtyResize(false, true)).toBe(true)
  })
})
