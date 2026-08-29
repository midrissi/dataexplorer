import { describe, expect, test } from 'bun:test'
import { conflictInlineHighlights } from './conflict-inline-highlights'
import { parseMergeConflicts } from './merge-conflicts'

describe('conflictInlineHighlights', () => {
  test('marks current and incoming sides separately', () => {
    const text = `keep
<<<<<<< HEAD
ours
=======
theirs
>>>>>>> feature
`
    const highlights = conflictInlineHighlights(parseMergeConflicts(text))
    expect(highlights).toEqual([
      { startLine: 1, endLine: 2, variant: 'current' },
      { startLine: 4, endLine: 5, variant: 'incoming' },
    ])
  })
})
