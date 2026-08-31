import { describe, expect, it } from 'bun:test'
import {
  closeEditorTabsIfMissing,
  isProtectedGitEditorPath,
  shouldCloseTabForMissingFile,
  toAbsoluteGitPath,
} from './close-removed-tabs'

describe('toAbsoluteGitPath', () => {
  it('joins repo-relative paths to the repo root', () => {
    expect(toAbsoluteGitPath('/repo', 'src/a.ts')).toBe('/repo/src/a.ts')
    expect(toAbsoluteGitPath('/repo/', 'src/a.ts')).toBe('/repo/src/a.ts')
  })

  it('leaves absolute paths unchanged', () => {
    expect(toAbsoluteGitPath('/repo', '/repo/src/a.ts')).toBe('/repo/src/a.ts')
  })

  it('maps "." to the repo root', () => {
    expect(toAbsoluteGitPath('/repo', '.')).toBe('/repo')
  })
})

describe('isProtectedGitEditorPath', () => {
  it('skips virtual git diff and merge editors', () => {
    expect(isProtectedGitEditorPath('/repo/.git/4d-ide-diffs/working-a.json')).toBe(true)
    expect(isProtectedGitEditorPath('/repo/.git/4d-ide-merges/a.json')).toBe(true)
    expect(isProtectedGitEditorPath('/repo/src/a.ts')).toBe(false)
  })
})

describe('shouldCloseTabForMissingFile', () => {
  it('closes missing real files', () => {
    expect(shouldCloseTabForMissingFile({ path: '/repo/a.ts', exists: false })).toBe(true)
  })

  it('keeps files that still exist', () => {
    expect(shouldCloseTabForMissingFile({ path: '/repo/a.ts', exists: true })).toBe(false)
  })

  it('skips virtual documents and git preview editors', () => {
    expect(shouldCloseTabForMissingFile({ path: '/repo/a.ts', exists: false, virtual: true })).toBe(
      false
    )
    expect(
      shouldCloseTabForMissingFile({
        path: '/repo/.git/4d-ide-diffs/x.json',
        exists: false,
      })
    ).toBe(false)
  })
})

describe('closeEditorTabsIfMissing', () => {
  it('closes missing files and folders, skipping survivors and previews', async () => {
    const closed: string[] = []
    const disk = new Set(['/repo/keep.ts'])
    await closeEditorTabsIfMissing({
      repoRoot: '/repo',
      paths: [
        'gone.ts',
        'gone.ts',
        'keep.ts',
        'folder',
        '/repo/.git/4d-ide-diffs/working-gone.json',
        '/repo/virtual.ts',
      ],
      exists: async (path) => disk.has(path),
      isVirtual: (path) => path === '/repo/virtual.ts',
      closePath: (path) => closed.push(path),
    })
    expect(closed).toEqual(['/repo/gone.ts', '/repo/folder'])
  })

  it('does not close when exists() throws', async () => {
    const closed: string[] = []
    await closeEditorTabsIfMissing({
      repoRoot: '/repo',
      paths: ['a.ts'],
      exists: async () => {
        throw new Error('stat failed')
      },
      closePath: (path) => closed.push(path),
    })
    expect(closed).toEqual([])
  })
})
