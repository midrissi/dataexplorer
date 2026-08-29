import { describe, expect, test } from 'bun:test'
import {
  buildMergeResult,
  emptyResolutions,
  layoutMergeResult,
  parseMergeSegments,
  resolutionLabel,
  sequentialNeedleRanges,
  setAllSide,
  setSide,
  toMergeHighlights,
  unresolvedConflictIds,
} from './merge-model'

const worktree = `prefix
<<<<<<< HEAD
ours
=======
theirs
>>>>>>> feature
suffix
`

describe('parseMergeSegments / buildMergeResult', () => {
  test('starts the result from the merge base, not conflict markers', () => {
    const segments = parseMergeSegments(worktree, 'original')
    const resolutions = emptyResolutions(segments)
    expect(buildMergeResult(segments, resolutions)).toBe('prefix\noriginal\nsuffix\n')
    expect(unresolvedConflictIds(segments, resolutions)).toEqual(['c0'])
  })

  test('accepts incoming, current, both, and ignore', () => {
    const segments = parseMergeSegments(worktree, 'original')
    let resolutions = emptyResolutions(segments)
    resolutions = setSide(resolutions, 'c0', 'incoming', true)
    expect(buildMergeResult(segments, resolutions)).toBe('prefix\ntheirs\nsuffix\n')
    resolutions = setSide(resolutions, 'c0', 'current', true)
    expect(buildMergeResult(segments, resolutions)).toBe('prefix\ntheirs\nours\nsuffix\n')
    expect(resolutionLabel(resolutions.c0)).toBe('both')
    resolutions = setSide(resolutions, 'c0', 'incoming', false)
    expect(buildMergeResult(segments, resolutions)).toBe('prefix\nours\nsuffix\n')
  })

  test('accept all incoming resolves every conflict', () => {
    const text = `<<<<<<< HEAD
a
=======
b
>>>>>>> one
keep
<<<<<<< HEAD
c
=======
d
>>>>>>> two
`
    const segments = parseMergeSegments(text)
    const resolutions = setAllSide(segments, emptyResolutions(segments), 'incoming', true)
    expect(unresolvedConflictIds(segments, resolutions)).toHaveLength(0)
    expect(buildMergeResult(segments, resolutions)).toBe('b\nkeep\nd')
  })

  test('layoutMergeResult reports a line range for each conflict', () => {
    const segments = parseMergeSegments(worktree, 'original')
    const layout = layoutMergeResult(segments, emptyResolutions(segments))
    expect(layout.conflicts).toEqual([{ id: 'c0', range: { startLine: 1, endLine: 1 } }])
    expect(layout.text.split('\n')[1]).toBe('original')
  })

  test('sequentialNeedleRanges finds each hunk in order', () => {
    const incoming = `header
theirs
keep
second
`
    expect(sequentialNeedleRanges(incoming, ['theirs', 'second'])).toEqual([
      { startLine: 1, endLine: 1 },
      { startLine: 3, endLine: 3 },
    ])
  })

  test('toMergeHighlights marks the focused conflict as active', () => {
    const highlights = toMergeHighlights(
      ['c0', 'c1'],
      [
        { startLine: 1, endLine: 2 },
        { startLine: 8, endLine: 10 },
      ],
      'c1',
      { c0: { incoming: true, current: false }, c1: { incoming: false, current: false } }
    )
    expect(highlights[0]).toEqual({ startLine: 1, endLine: 2, active: false, resolved: true })
    expect(highlights[1]).toEqual({ startLine: 8, endLine: 10, active: true, resolved: false })
  })
})
