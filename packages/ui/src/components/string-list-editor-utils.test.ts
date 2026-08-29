import { describe, expect, it } from 'bun:test'
import {
  applyPasteAtIndex,
  commitStringListDraft,
  compactStringList,
  removeStringListItem,
  splitStringListLines,
  updateStringListItem,
} from './string-list-editor-utils'

describe('splitStringListLines', () => {
  it('splits on newlines and trims empty lines', () => {
    expect(splitStringListLines('a\nb\n\nc')).toEqual(['a', 'b', 'c'])
    expect(splitStringListLines('  x  \r\n  y  ')).toEqual(['x', 'y'])
  })

  it('returns empty for blank input', () => {
    expect(splitStringListLines('')).toEqual([])
    expect(splitStringListLines('  \n  ')).toEqual([])
  })
})

describe('applyPasteAtIndex', () => {
  it('replaces the target item with pasted lines', () => {
    expect(applyPasteAtIndex(['a', 'b', 'c'], 1, 'x\ny')).toEqual(['a', 'x', 'y', 'c'])
  })

  it('no-ops when paste has no content', () => {
    expect(applyPasteAtIndex(['a', 'b'], 0, '  \n  ')).toEqual(['a', 'b'])
  })
})

describe('updateStringListItem', () => {
  it('updates a single entry including empty string', () => {
    expect(updateStringListItem(['a', 'b'], 0, 'z')).toEqual(['z', 'b'])
    expect(updateStringListItem(['a', 'b'], 1, '')).toEqual(['a', ''])
  })

  it('returns a copy when index is out of range', () => {
    const items = ['a']
    expect(updateStringListItem(items, -1, 'x')).toEqual(['a'])
    expect(updateStringListItem(items, 2, 'x')).toEqual(['a'])
  })
})

describe('removeStringListItem', () => {
  it('removes by index', () => {
    expect(removeStringListItem(['a', 'b', 'c'], 1)).toEqual(['a', 'c'])
  })

  it('returns a copy when index is out of range', () => {
    expect(removeStringListItem(['a'], 3)).toEqual(['a'])
  })
})

describe('compactStringList', () => {
  it('trims and drops blanks', () => {
    expect(compactStringList(['  a  ', '', 'b', '   '])).toEqual(['a', 'b'])
  })
})

describe('commitStringListDraft', () => {
  it('appends trimmed draft', () => {
    expect(commitStringListDraft(['a'], '  b  ')).toEqual(['a', 'b'])
  })

  it('returns null for blank draft', () => {
    expect(commitStringListDraft(['a'], '   ')).toBeNull()
    expect(commitStringListDraft([], '')).toBeNull()
  })
})
