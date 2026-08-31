import { beforeEach, describe, expect, test } from 'bun:test'
import { collectLayoutSessionIds, horizontalLayoutFromSessionIds } from './terminal-layout'
import {
  clearTerminalSnapshot,
  readTerminalSnapshot,
  remapSnapshotLayout,
  type TerminalSnapshot,
  writeTerminalSnapshot,
} from './terminal-persist'

const sessionMemory = new Map<string, string>()
const localMemory = new Map<string, string>()

function makeStorage(memory: Map<string, string>): Storage {
  return {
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
}

function installStorageMocks(): void {
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: makeStorage(sessionMemory),
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: makeStorage(localMemory),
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
    installStorageMocks()
    sessionMemory.clear()
    localMemory.clear()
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

  test('writes to localStorage for cold-start restore', () => {
    writeTerminalSnapshot(
      snap({
        sessions: [
          {
            id: 'a',
            name: 'a',
            title: 'a',
            cwd: '/tmp',
            shell: 'zsh',
            exited: false,
            scrollback: 'pwd',
          },
        ],
      })
    )
    sessionMemory.clear()
    const saved = readTerminalSnapshot()
    expect(saved?.sessions[0]?.scrollback).toBe('pwd')
  })

  test('remapSnapshotLayout rewrites leaf ids', () => {
    const layout = remapSnapshotLayout(
      {
        type: 'branch',
        id: 's',
        direction: 'horizontal',
        children: [
          { type: 'leaf', sessionId: 'old-a' },
          { type: 'leaf', sessionId: 'old-b' },
        ],
        sizes: [0.5, 0.5],
      },
      new Map([
        ['old-a', 'new-a'],
        ['old-b', 'new-b'],
      ])
    )
    expect(layout?.type).toBe('branch')
    if (layout?.type !== 'branch') return
    expect(layout.children).toEqual([
      { type: 'leaf', sessionId: 'new-a' },
      { type: 'leaf', sessionId: 'new-b' },
    ])
  })

  test('migrates v1 layout into a group on write/read', () => {
    writeTerminalSnapshot(
      snap({
        version: 1,
        sessions: [
          {
            id: 'a',
            name: 'a',
            title: 'a',
            cwd: '/tmp',
            shell: 'zsh',
            exited: false,
            scrollback: '',
          },
          {
            id: 'b',
            name: 'b',
            title: 'b',
            cwd: '/tmp',
            shell: 'zsh',
            exited: false,
            scrollback: '',
          },
        ],
        layout: {
          type: 'branch',
          id: 's',
          direction: 'horizontal',
          children: [
            { type: 'leaf', sessionId: 'a' },
            { type: 'leaf', sessionId: 'b' },
          ],
          sizes: [0.5, 0.5],
        },
      })
    )
    const saved = readTerminalSnapshot()
    expect(saved?.version).toBe(2)
    expect(saved?.groups).toHaveLength(1)
    expect(saved?.groups?.[0] && collectLayoutSessionIds(saved.groups[0].layout)).toEqual([
      'a',
      'b',
    ])
  })

  test('round-trips fitted cols/rows for restore', () => {
    writeTerminalSnapshot(
      snap({
        version: 2,
        sessions: [
          {
            id: 'a',
            name: 'a',
            title: 'a',
            cwd: '/tmp',
            shell: 'zsh',
            exited: false,
            scrollback: 'prompt',
            cols: 160,
            rows: 32,
          },
        ],
      })
    )
    const saved = readTerminalSnapshot()
    expect(saved?.sessions[0]?.cols).toBe(160)
    expect(saved?.sessions[0]?.rows).toBe(32)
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
