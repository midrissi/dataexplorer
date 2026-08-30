import { afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { EXT_ID } from './manifest'
import {
  loadScmCollapsedDirs,
  loadScmListExpandedDirs,
  saveScmCollapsedDirs,
  saveScmListExpandedDirs,
} from './scm-view-state'

function installMemoryLocalStorage() {
  const map = new Map<string, string>()
  const storage = {
    getItem(key: string) {
      return map.get(key) ?? null
    },
    setItem(key: string, value: string) {
      map.set(key, String(value))
    },
    removeItem(key: string) {
      map.delete(key)
    },
    clear() {
      map.clear()
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  })
}

beforeAll(() => {
  installMemoryLocalStorage()
})

afterEach(() => {
  localStorage.removeItem(`${EXT_ID}:scmTreeCollapsed`)
  localStorage.removeItem(`${EXT_ID}:scmListExpanded`)
})

describe('scm-view-state', () => {
  it('round-trips collapsed dirs per section', () => {
    expect(loadScmCollapsedDirs('staged').size).toBe(0)
    saveScmCollapsedDirs('staged', new Set(['ext', 'packages/ui']))
    expect([...loadScmCollapsedDirs('staged')].sort()).toEqual(['ext', 'packages/ui'])
    expect(loadScmCollapsedDirs('working').size).toBe(0)
  })

  it('clears section when empty', () => {
    saveScmCollapsedDirs('working', new Set(['a']))
    saveScmCollapsedDirs('working', new Set())
    expect(loadScmCollapsedDirs('working').size).toBe(0)
  })

  it('round-trips list expanded dirs', () => {
    saveScmListExpandedDirs('working', new Set(['vendor']))
    expect([...loadScmListExpandedDirs('working')]).toEqual(['vendor'])
  })

  it('ignores corrupt storage', () => {
    localStorage.setItem(`${EXT_ID}:scmTreeCollapsed`, '{not-json')
    expect(loadScmCollapsedDirs('staged').size).toBe(0)
  })
})
