import { afterEach, describe, expect, it } from 'bun:test'
import { useConsoleStore } from '~/store/console'
import {
  attachFileStats,
  countDirKinds,
  formatDirListingSummary,
  formatEntryMeta,
  mapPool,
  resetStatCoalesceForTests,
  sumKnownFileSizes,
} from './dir-summary'
import type { TrustedFolderDirEntry } from './types'

const t = (key: string, params?: Record<string, string | number>) => {
  if (params?.count != null) return `${key}:${params.count}`
  return key
}

const formatBytes = (n: number) => `${n}B`

function file(name: string, extra?: Partial<TrustedFolderDirEntry>): TrustedFolderDirEntry {
  return { name, path: `/tmp/${name}`, kind: 'file', ...extra }
}

function dir(name: string, extra?: Partial<TrustedFolderDirEntry>): TrustedFolderDirEntry {
  return { name, path: `/tmp/${name}`, kind: 'directory', ...extra }
}

afterEach(() => {
  resetStatCoalesceForTests()
  useConsoleStore.setState({ entries: [] })
})

describe('dir-summary', () => {
  it('counts folders and files', () => {
    expect(countDirKinds([dir('a'), dir('b'), file('c.jpg')])).toEqual({ folders: 2, files: 1 })
  })

  it('sums known file sizes only', () => {
    expect(sumKnownFileSizes([file('a', { size: 10 }), file('b'), dir('c')])).toBe(10)
    expect(sumKnownFileSizes([dir('c')])).toBe(null)
  })

  it('formats directory and file meta', () => {
    expect(formatEntryMeta(dir('White'), t, formatBytes)).toBe(null)
    expect(formatEntryMeta(dir('White', { childCount: 0 }), t, formatBytes)).toBe(
      'trustedFolders.emptyFolderBadge'
    )
    expect(formatEntryMeta(dir('White', { childCount: 1 }), t, formatBytes)).toBe(
      'trustedFolders.itemCountOne'
    )
    expect(formatEntryMeta(dir('White', { childCount: 12 }), t, formatBytes)).toBe(
      'trustedFolders.itemCount:12'
    )
    expect(formatEntryMeta(file('car.png', { size: 2048 }), t, formatBytes)).toBe('2048B')
  })

  it('joins listing summary parts and omits empty kinds', () => {
    expect(formatDirListingSummary({ folders: 6, files: 0 }, t)).toBe(
      'trustedFolders.folderCount:6'
    )
    expect(formatDirListingSummary({ folders: 1, files: 1 }, t)).toBe(
      'trustedFolders.folderCountOne · trustedFolders.fileCountOne'
    )
    expect(formatDirListingSummary({ folders: 0, files: 2 }, t, 1536)).toContain('1.5 KB')
  })

  it('attaches file stats without rewriting directories', async () => {
    const entries = [dir('White', { childCount: 3 }), file('car.png')]
    const next = await attachFileStats(entries, async () => ({
      size: 99,
      modifiedMs: 1,
      createdMs: 2,
      accessedMs: 3,
      isDirectory: false,
    }))
    expect(next[0]).toEqual(entries[0])
    expect(next[1]).toMatchObject({
      name: 'car.png',
      size: 99,
      modifiedMs: 1,
      createdMs: 2,
      accessedMs: 3,
    })
  })

  it('maps a pool in order', async () => {
    const values = await mapPool([1, 2, 3, 4], 2, async (n) => n * 10)
    expect(values).toEqual([10, 20, 30, 40])
  })

  it('skips stats when file size is already present', async () => {
    let calls = 0
    const listed = [file('car.png', { size: 2048, modifiedMs: 9 })]
    const next = await attachFileStats(listed, async () => {
      calls += 1
      return {
        size: 1,
        modifiedMs: 1,
        createdMs: 1,
        accessedMs: 1,
        isDirectory: false,
      }
    })
    expect(calls).toBe(0)
    expect(next[0]?.size).toBe(2048)
    expect(next[0]?.modifiedMs).toBe(9)
  })

  it('does not log bulk stats to the console', async () => {
    await attachFileStats([file('a.png'), file('b.png')], async () => ({
      size: 1,
      modifiedMs: 1,
      createdMs: 1,
      accessedMs: 1,
      isDirectory: false,
    }))
    expect(useConsoleStore.getState().entries.filter((e) => e.level === 'file')).toHaveLength(0)
  })

  it('coalesces in-flight stats for the same path', async () => {
    let calls = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const statPath = async () => {
      calls += 1
      await gate
      return {
        size: 4,
        modifiedMs: 1,
        createdMs: 1,
        accessedMs: 1,
        isDirectory: false,
      }
    }
    const first = attachFileStats([file('a.png')], statPath)
    const second = attachFileStats([file('a.png')], statPath)
    release()
    await Promise.all([first, second])
    expect(calls).toBe(1)
  })
})
