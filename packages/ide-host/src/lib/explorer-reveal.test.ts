import { describe, expect, test } from 'bun:test'
import { ancestorFolderPaths, mergeExpandedPaths, projectRelativePath } from './explorer-reveal'

describe('explorer-reveal', () => {
  test('ancestorFolderPaths returns parent folders', () => {
    expect(ancestorFolderPaths('Sources/Classes/Agency.4dm')).toEqual([
      'Sources',
      'Sources/Classes',
    ])
  })

  test('projectRelativePath resolves from project dir', () => {
    expect(projectRelativePath('/proj/Project', '/proj/Project/Sources/Foo.4dm')).toBe(
      'Sources/Foo.4dm'
    )
    expect(projectRelativePath('/proj/Project', '/other/Foo.4dm')).toBeNull()
  })

  test('projectRelativePath resolves from the database package root', () => {
    expect(projectRelativePath('/proj', '/proj/Project/Sources/Foo.4dm')).toBe(
      'Project/Sources/Foo.4dm'
    )
    expect(projectRelativePath('/proj', '/proj/Resources/logo.png')).toBe('Resources/logo.png')
    expect(projectRelativePath('/proj', '/proj/WebFolder/index.html')).toBe('WebFolder/index.html')
  })

  test('mergeExpandedPaths keeps existing expansion', () => {
    expect(mergeExpandedPaths(['Logs'], 'Sources/Classes/Foo.4dm')).toEqual([
      'Logs',
      'Sources',
      'Sources/Classes',
    ])
  })
})
