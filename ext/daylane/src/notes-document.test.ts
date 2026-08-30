import { describe, expect, it } from 'bun:test'
import {
  columnFromLegacy,
  createBoardList,
  createNote,
  emptyNotesDocument,
  moveNoteToColumnAt,
  notesByColumn,
  notesSummary,
  parseNotesDocument,
  progressPercent,
  reorderLists,
  reorderListsAt,
  resolveLists,
  serializeNotesDocument,
  stickerTiltDegrees,
  withColumn,
} from './notes-document'

describe('daylane document', () => {
  it('parses empty and round-trips with columns + lists', () => {
    expect(parseNotesDocument('')).toEqual({ ok: true, document: emptyNotesDocument() })
    const doc = {
      version: 1 as const,
      lists: resolveLists(undefined),
      notes: [createNote({ id: '1', title: 'Ship', column: 'doing' })],
    }
    const parsed = parseNotesDocument(serializeNotesDocument(doc))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.document.notes[0]?.column).toBe('doing')
    expect(parsed.document.notes[0]?.done).toBe(false)
    expect(parsed.document.lists.map((list) => list.id)).toEqual([
      'later',
      'today',
      'doing',
      'done',
    ])
  })

  it('migrates legacy done/pinned into columns and default lists', () => {
    const raw = JSON.stringify({
      version: 1,
      notes: [
        { id: 'a', title: 'A', body: '', color: 'amber', done: true, pinned: false },
        { id: 'b', title: 'B', body: '', color: 'sky', done: false, pinned: true },
        { id: 'c', title: 'C', body: '', color: 'rose', done: false, pinned: false },
      ],
    })
    const parsed = parseNotesDocument(raw)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.document.notes.map((n) => n.column)).toEqual(['done', 'today', 'later'])
    expect(parsed.document.lists).toHaveLength(4)
  })

  it('keeps custom lists and remaps unknown columns', () => {
    const custom = createBoardList({ id: 'blocked', label: 'Blocked', accent: 'rose' })
    const raw = serializeNotesDocument({
      version: 1,
      lists: [...resolveLists(undefined), custom],
      notes: [createNote({ id: '1', column: 'blocked', title: 'Wait' })],
    })
    const parsed = parseNotesDocument(raw)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.document.lists.some((list) => list.id === 'blocked')).toBe(true)
    expect(parsed.document.notes[0]?.column).toBe('blocked')
  })

  it('groups and summarizes for the board', () => {
    const notes = [
      createNote({ id: '1', column: 'today' }),
      createNote({ id: '2', column: 'doing' }),
      createNote({ id: '3', column: 'done' }),
      createNote({ id: '4', column: 'later' }),
    ]
    const buckets = notesByColumn(notes)
    expect(buckets.today).toHaveLength(1)
    expect(buckets.doing).toHaveLength(1)
    expect(notesSummary(notes)).toEqual({
      total: 4,
      open: 3,
      done: 1,
      today: 1,
      doing: 1,
    })
    expect(progressPercent(notes)).toBe(25)
  })

  it('preserves document order within a column', () => {
    const notes = [
      createNote({ id: 'a', column: 'today', title: 'First' }),
      createNote({ id: 'b', column: 'today', title: 'Second' }),
      createNote({ id: 'c', column: 'doing', title: 'Other' }),
      createNote({ id: 'd', column: 'today', title: 'Third' }),
    ]
    expect(notesByColumn(notes).today?.map((n) => n.id)).toEqual(['a', 'b', 'd'])
  })

  it('moves a note to a column at a specific index', () => {
    const notes = [
      createNote({ id: 'a', column: 'today' }),
      createNote({ id: 'b', column: 'today' }),
      createNote({ id: 'c', column: 'doing' }),
      createNote({ id: 'd', column: 'today' }),
    ]
    const moved = moveNoteToColumnAt(notes, 'c', 'today', 1)
    expect(notesByColumn(moved).today?.map((n) => n.id)).toEqual(['a', 'c', 'b', 'd'])
    expect(moved.find((n) => n.id === 'c')?.column).toBe('today')
  })

  it('reorders a note within the same column', () => {
    const notes = [
      createNote({ id: 'a', column: 'today' }),
      createNote({ id: 'b', column: 'today' }),
      createNote({ id: 'c', column: 'today' }),
    ]
    const moved = moveNoteToColumnAt(notes, 'c', 'today', 0)
    expect(notesByColumn(moved).today?.map((n) => n.id)).toEqual(['c', 'a', 'b'])
  })

  it('moves columns with withColumn', () => {
    const note = createNote({ column: 'later' })
    const moved = withColumn(note, 'done')
    expect(moved.column).toBe('done')
    expect(moved.done).toBe(true)
    expect(columnFromLegacy(false, true)).toBe('today')
  })

  it('reorders lists', () => {
    const lists = resolveLists(undefined)
    const reordered = reorderLists(lists, 'done', 'later')
    expect(reordered.map((list) => list.id)).toEqual(['done', 'later', 'today', 'doing'])
  })

  it('reorders lists at an insert index', () => {
    const lists = resolveLists(undefined)
    expect(reorderListsAt(lists, 'doing', 0).map((list) => list.id)).toEqual([
      'doing',
      'later',
      'today',
      'done',
    ])
    expect(reorderListsAt(lists, 'later', 3).map((list) => list.id)).toEqual([
      'today',
      'doing',
      'done',
      'later',
    ])
  })

  it('computes stable sticker tilts', () => {
    expect(stickerTiltDegrees('abc')).toBe(stickerTiltDegrees('abc'))
    expect(Math.abs(stickerTiltDegrees('abc'))).toBeLessThanOrEqual(2.5)
  })
})
