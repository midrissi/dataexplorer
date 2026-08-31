import { beforeEach, describe, expect, test } from 'bun:test'
import { horizontalLayoutFromSessionIds } from './terminal-layout'
import {
  clearTerminalSnapshot,
  readTerminalSnapshot,
  type TerminalSnapshot,
  writeTerminalSnapshot,
} from './terminal-persist'

const memory = new Map<string, string>()

function installSessionStorageMock(): void {
  const store: Storage = {
    get length() {
      return memory.size
    },
    clear() {
      memory.clear()
    },
    getItem(key) {
      return memory.has(key) ? (memory.get(key) ?? null) : null
    },
    key(index) {
      return [...memory.keys()][index] ?? null
    },
    removeItem(key) {
      memory.delete(key)
    },
    setItem(key, value) {
      memory.set(key, value)
    },
  }
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: store,
  })
}

function snap(
  partial: Partial<TerminalSnapshot> & Pick<TerminalSnapshot, 'sessions'>
): TerminalSnapshot {
  return {
    version: 1,
    activeSessionId: null,
    layout: null,
    ...partial,
  }
}

describe('terminal snapshot persistence', () => {
  beforeEach(() => {
    installSessionStorageMock()
    memory.clear()
    clearTerminalSnapshot()
  })

  test('empty write does not clobber a non-empty snapshot', () => {
    writeTerminalSnapshot(
      snap({
        sessions: [
          {
            id: 'a',
            name: 'a',
            title: 'zsh - a',
            cwd: '/tmp',
            shell: '/bin/zsh',
            exited: false,
            scrollback: 'hello',
          },
        ],
        layout: { type: 'leaf', sessionId: 'a' },
      })
    )
    writeTerminalSnapshot(snap({ sessions: [] }))
    const saved = readTerminalSnapshot()
    expect(saved?.sessions).toHaveLength(1)
    expect(saved?.sessions[0]?.scrollback).toBe('hello')
  })

  test('non-empty write replaces prior snapshot', () => {
    writeTerminalSnapshot(
      snap({
        sessions: [
          {
            id: 'a',
            name: 'a',
            title: 'a',
            cwd: '/',
            shell: 'zsh',
            exited: false,
            scrollback: 'old',
          },
        ],
      })
    )
    writeTerminalSnapshot(
      snap({
        sessions: [
          {
            id: 'b',
            name: 'b',
            title: 'b',
            cwd: '/',
            shell: 'zsh',
            exited: false,
            scrollback: 'new',
          },
        ],
        layout: {
          type: 'branch',
          id: 's',
          direction: 'horizontal',
          children: [
            { type: 'leaf', sessionId: 'b' },
            { type: 'leaf', sessionId: 'c' },
          ],
          sizes: [0.5, 0.5],
        },
      })
    )
    const saved = readTerminalSnapshot()
    expect(saved?.sessions[0]?.id).toBe('b')
    expect(saved?.layout?.type).toBe('branch')
  })
})

describe('horizontalLayoutFromSessionIds', () => {
  test('builds a flat horizontal split for 3 sessions', () => {
    const layout = horizontalLayoutFromSessionIds(['a', 'b', 'c'])
    expect(layout?.type).toBe('branch')
    if (layout?.type !== 'branch') return
    expect(layout.direction).toBe('horizontal')
    expect(layout.children).toHaveLength(3)
  })
})
