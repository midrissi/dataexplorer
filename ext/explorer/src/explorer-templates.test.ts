import { describe, expect, test } from 'bun:test'
import { baseName, joinPath, parentPath } from './explorer-templates'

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
})

describe('parentPath / baseName', () => {
  test('parent of absolute file', () => {
    expect(parentPath('/Users/simo/Project/Notes/test.4dnotes')).toBe('/Users/simo/Project/Notes')
    expect(baseName('/Users/simo/Project/Notes/test.4dnotes')).toBe('test.4dnotes')
  })
})
