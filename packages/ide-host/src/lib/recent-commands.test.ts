import { beforeEach, describe, expect, test } from 'bun:test'
import { addRecentCommand, getRecentCommandIds, isRecentCommandEligible } from './recent-commands'

function installMemoryLocalStorage() {
  const store = new Map<string, string>()
  const localStorageMock: Storage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => {
      store.delete(key)
    },
    setItem: (key, value) => {
      store.set(key, value)
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: localStorageMock,
    configurable: true,
  })
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      value: {
        dispatchEvent: () => true,
      },
      configurable: true,
    })
  } else if (typeof globalThis.window.dispatchEvent !== 'function') {
    globalThis.window.dispatchEvent = () => true
  }
  if (typeof globalThis.CustomEvent !== 'function') {
    globalThis.CustomEvent = class CustomEvent {
      type: string
      constructor(type: string) {
        this.type = type
      }
    } as typeof CustomEvent
  }
}

describe('recent commands', () => {
  beforeEach(() => {
    installMemoryLocalStorage()
    localStorage.removeItem('4d-ide:recent-commands')
  })

  test('excludes palette meta and recent-project synthetics', () => {
    expect(isRecentCommandEligible('workbench.showCommandPalette')).toBe(false)
    expect(isRecentCommandEligible('workbench.openRecent./tmp/a.4DProject')).toBe(false)
    expect(isRecentCommandEligible('workbench.reload')).toBe(true)
  })

  test('stores MRU order without duplicates', () => {
    addRecentCommand('workbench.reload')
    addRecentCommand('4d.preferences.open')
    addRecentCommand('workbench.reload')
    expect(getRecentCommandIds()).toEqual(['workbench.reload', '4d.preferences.open'])
  })
})
