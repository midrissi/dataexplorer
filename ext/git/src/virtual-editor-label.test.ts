import { describe, expect, test } from 'bun:test'
import { gitDiffTabLabel, gitMergeTabLabel, pathBasename } from './virtual-editor-label'

describe('virtual-editor-label', () => {
  test('pathBasename', () => {
    expect(pathBasename('Project/Sources/Methods/Foo.4dm')).toBe('Foo.4dm')
  })

  test('gitDiffTabLabel kinds', () => {
    expect(gitDiffTabLabel('Project/Sources/Methods/Foo.4dm', 'working')).toBe(
      'Foo.4dm (Working Tree)'
    )
    expect(gitDiffTabLabel('a/b.ts', 'staged')).toBe('b.ts (Staged)')
    expect(gitDiffTabLabel('a/b.ts', 'conflict')).toBe('b.ts (Conflict)')
    expect(gitDiffTabLabel('a/b.ts', 'commit', 'abcdef0123')).toBe('b.ts @ abcdef0')
  })

  test('gitMergeTabLabel', () => {
    expect(gitMergeTabLabel('src/App.tsx')).toBe('App.tsx (Merge)')
  })
})
