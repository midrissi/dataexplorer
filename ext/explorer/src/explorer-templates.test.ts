import { describe, expect, test } from 'bun:test'
import { baseName, joinPath, normalizeCreateRelativePath, parentPath } from './explorer-templates'

describe('joinPath', () => {
  test('preserves absolute unix paths', () => {
    expect(joinPath('/Users/simo/Project/Notes', 'test.4dnotes')).toBe(
      '/Users/simo/Project/Notes/test.4dnotes'
    )
  })

  test('joins relative paths', () => {
    expect(joinPath('Notes', 'board.4dnotes')).toBe('Notes/board.4dnotes')
  })

  test('collapses duplicate separators and dots', () => {
    expect(joinPath('/repo/Project/', './Notes', 'a.4dnotes')).toBe('/repo/Project/Notes/a.4dnotes')
  })

  test('keeps windows drive paths', () => {
    expect(joinPath('C:/Users/simo/Project', 'Notes', 'a.4dnotes')).toBe(
      'C:/Users/simo/Project/Notes/a.4dnotes'
    )
  })

  test('joins nested relative create paths', () => {
    expect(joinPath('/Users/simo/Project', 'test/foo/bar/test.json')).toBe(
      '/Users/simo/Project/test/foo/bar/test.json'
    )
  })
})

describe('normalizeCreateRelativePath', () => {
  test('accepts nested paths', () => {
    expect(normalizeCreateRelativePath('test/foo/bar/test.json')).toBe('test/foo/bar/test.json')
    expect(normalizeCreateRelativePath('test/foo/bar')).toBe('test/foo/bar')
  })

  test('normalizes separators and dots', () => {
    expect(normalizeCreateRelativePath('test\\foo\\bar.json')).toBe('test/foo/bar.json')
    expect(normalizeCreateRelativePath('test/./foo/bar.json')).toBe('test/foo/bar.json')
  })

  test('rejects empty, absolute, and parent segments', () => {
    expect(normalizeCreateRelativePath('')).toBeNull()
    expect(normalizeCreateRelativePath('   ')).toBeNull()
    expect(normalizeCreateRelativePath('/abs/path')).toBeNull()
    expect(normalizeCreateRelativePath('../escape')).toBeNull()
    expect(normalizeCreateRelativePath('foo/../bar')).toBeNull()
    expect(normalizeCreateRelativePath('C:/Windows')).toBeNull()
  })
})

describe('parentPath / baseName', () => {
  test('parent of absolute file', () => {
    expect(parentPath('/Users/simo/Project/Notes/test.4dnotes')).toBe('/Users/simo/Project/Notes')
    expect(baseName('/Users/simo/Project/Notes/test.4dnotes')).toBe('test.4dnotes')
  })
})
