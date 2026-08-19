import { describe, expect, it } from 'bun:test'
import {
  buildPreviewFacts,
  formatModifiedAt,
  isUsableImageSize,
  PREVIEW_FACT_PLACEHOLDER,
} from './preview-facts'
import type { TrustedFolderDirEntry } from './types'

const t = (key: string, params?: Record<string, string | number>) => {
  if (params?.count != null) return `${key}:${params.count}`
  if (params?.width != null && params?.height != null) return `${params.width}x${params.height}`
  return key
}

const formatBytes = (n: number) => `${n}B`

function file(name: string, extra?: Partial<TrustedFolderDirEntry>): TrustedFolderDirEntry {
  return { name, path: `/tmp/${name}`, kind: 'file', ...extra }
}

function dir(name: string, extra?: Partial<TrustedFolderDirEntry>): TrustedFolderDirEntry {
  return { name, path: `/tmp/${name}`, kind: 'directory', ...extra }
}

describe('isUsableImageSize', () => {
  it('rejects missing or zero sizes', () => {
    expect(isUsableImageSize(null)).toBe(false)
    expect(isUsableImageSize({ width: 0, height: 10 })).toBe(false)
    expect(isUsableImageSize({ width: 1920, height: 1080 })).toBe(true)
  })
})

describe('formatModifiedAt', () => {
  it('returns null for missing timestamps', () => {
    expect(formatModifiedAt(undefined, 'en')).toBeNull()
    expect(formatModifiedAt(Number.NaN, 'en')).toBeNull()
  })

  it('formats a finite timestamp', () => {
    const label = formatModifiedAt(1_700_000_000_000, 'en-US')
    expect(label).toBeTruthy()
    expect(label).toContain('2023')
  })
})

describe('buildPreviewFacts', () => {
  it('uses listing summary for folders when children are loaded', () => {
    const facts = buildPreviewFacts({
      entry: dir('Yellow', { childCount: 3, modifiedMs: 1_700_000_000_000 }),
      children: [dir('a'), file('car.png', { size: 2048 })],
      dimensions: null,
      t,
      formatBytes,
      locale: 'en-US',
    })
    expect(facts.map((row) => row.id)).toEqual(['contents', 'size', 'modified'])
    expect(facts.find((row) => row.id === 'contents')?.value).toBe(
      'trustedFolders.folderCountOne · trustedFolders.fileCountOne'
    )
    expect(facts.find((row) => row.id === 'size')).toEqual({
      id: 'size',
      label: 'trustedFolders.size',
      value: '2048B',
    })
    expect(facts.some((row) => row.id === 'modified' && !row.pending)).toBe(true)
  })

  it('reserves folder slots while the listing is not ready', () => {
    const facts = buildPreviewFacts({
      entry: dir('Yellow', { childCount: 12 }),
      children: null,
      dimensions: null,
      t,
      formatBytes,
      locale: 'en',
    })
    expect(facts).toEqual([
      { id: 'contents', label: 'trustedFolders.contents', value: 'trustedFolders.itemCount:12' },
      { id: 'size', label: 'trustedFolders.size', pending: true },
      { id: 'modified', label: 'trustedFolders.modified', pending: true },
    ])
  })

  it('shows empty contents for an empty listing without dropping rows', () => {
    const facts = buildPreviewFacts({
      entry: dir('Yellow', { childCount: 0 }),
      children: [],
      dimensions: null,
      t,
      formatBytes,
      locale: 'en',
    })
    expect(facts).toEqual([
      {
        id: 'contents',
        label: 'trustedFolders.contents',
        value: 'trustedFolders.emptyFolderBadge',
      },
      { id: 'size', label: 'trustedFolders.size', value: PREVIEW_FACT_PLACEHOLDER },
      { id: 'modified', label: 'trustedFolders.modified', value: PREVIEW_FACT_PLACEHOLDER },
    ])
  })

  it('includes size, type, and image dimensions for files', () => {
    const facts = buildPreviewFacts({
      entry: file('car.png', { size: 4096, modifiedMs: 1_700_000_000_000 }),
      children: null,
      dimensions: { width: 1920, height: 1080 },
      t,
      formatBytes,
      locale: 'en-US',
    })
    expect(facts.map((row) => row.id)).toEqual(['size', 'dimensions', 'type', 'modified'])
    expect(facts.find((row) => row.id === 'dimensions')?.value).toBe('1920x1080')
    expect(facts.find((row) => row.id === 'type')?.value).toBe('image/png')
  })

  it('reserves image dimensions and file size until they are known', () => {
    const facts = buildPreviewFacts({
      entry: file('car.png'),
      children: null,
      dimensions: null,
      t,
      formatBytes,
      locale: 'en',
      statPending: true,
    })
    expect(facts).toEqual([
      { id: 'size', label: 'trustedFolders.size', pending: true },
      { id: 'dimensions', label: 'trustedFolders.dimensions', pending: true },
      { id: 'type', label: 'trustedFolders.type', value: 'image/png' },
      { id: 'modified', label: 'trustedFolders.modified', pending: true },
    ])
  })
})
