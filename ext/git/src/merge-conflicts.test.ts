import { describe, expect, test } from 'bun:test'
import {
  conflictSideRanges,
  hasConflictMarkers,
  parseMergeConflicts,
  replaceAllConflicts,
  replaceConflict,
} from './merge-conflicts'

const sample = `This is the main branch version.
Changed on main.
<<<<<<< HEAD
This is the main branch version.
Changed on main.
=======
This is the feature branch version.
Changed on feature/file-txt-change.
>>>>>>> feature/file-txt-change
`

describe('parseMergeConflicts', () => {
  test('parses a two-way conflict including labels', () => {
    const [conflict] = parseMergeConflicts(sample)
    expect(conflict).toMatchObject({
      startLine: 2,
      separatorLine: 5,
      endLine: 8,
      currentLabel: 'HEAD',
      incomingLabel: 'feature/file-txt-change',
      current: 'This is the main branch version.\nChanged on main.',
      incoming: 'This is the feature branch version.\nChanged on feature/file-txt-change.',
    })
    expect(hasConflictMarkers(sample)).toBe(true)
  })

  test('parses diff3 conflicts with a base section', () => {
    const text = `<<<<<<< ours
left
||||||| base
old
=======
right
>>>>>>> theirs
`
    const [conflict] = parseMergeConflicts(text)
    expect(conflict?.base).toBe('old')
    expect(conflict?.current).toBe('left')
    expect(conflict?.incoming).toBe('right')
  })

  test('parses multiple conflicts', () => {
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
    expect(parseMergeConflicts(text)).toHaveLength(2)
  })

  test('conflictSideRanges splits current and incoming including markers', () => {
    const [conflict] = parseMergeConflicts(sample)
    if (!conflict) throw new Error('expected a conflict')
    expect(conflictSideRanges(conflict)).toEqual({
      current: { startLine: 2, endLine: 4 },
      incoming: { startLine: 6, endLine: 8 },
    })
  })
})

describe('replaceConflict', () => {
  test('accepts current, incoming, and both', () => {
    const [conflict] = parseMergeConflicts(sample)
    if (!conflict) throw new Error('expected a conflict')
    expect(replaceConflict(sample, conflict, 'current')).toContain('Changed on main.')
    expect(replaceConflict(sample, conflict, 'current')).not.toContain('<<<<<<<')
    expect(replaceConflict(sample, conflict, 'incoming')).toContain('feature/file-txt-change.')
    expect(replaceConflict(sample, conflict, 'both')).toContain('Changed on main.')
    expect(replaceConflict(sample, conflict, 'both')).toContain('feature/file-txt-change.')
  })

  test('replaceAllConflicts resolves every region', () => {
    const text = `<<<<<<< HEAD
a
=======
b
>>>>>>> one
<<<<<<< HEAD
c
=======
d
>>>>>>> two
`
    expect(replaceAllConflicts(text, 'incoming')).toBe('b\nd\n')
    expect(hasConflictMarkers(replaceAllConflicts(text, 'current'))).toBe(false)
  })
})
