import { describe, expect, it } from 'bun:test'
import {
  DEFAULT_LIST_COLUMNS,
  listColumnLabelKey,
  listGridTemplate,
  normalizeListColumns,
  toggleListColumn,
} from './list-columns'

describe('list-columns', () => {
  it('falls back to default columns', () => {
    expect(normalizeListColumns(undefined)).toEqual(DEFAULT_LIST_COLUMNS)
    expect(normalizeListColumns(['nope', 'size'])).toEqual(['size'])
  })

  it('keeps a stable column order when toggling', () => {
    expect(toggleListColumn(['size', 'kind'], 'modified')).toEqual(['modified', 'size', 'kind'])
    expect(toggleListColumn(['modified', 'size', 'kind'], 'size')).toEqual(['modified', 'kind'])
  })

  it('builds a name-first grid template', () => {
    const template = listGridTemplate(['modified', 'kind'])
    expect(template.startsWith('minmax(10rem, 1fr) ')).toBe(true)
    expect(template).toContain('minmax(9.5rem, 11rem)')
    expect(template.endsWith('4.5rem')).toBe(true)
  })

  it('maps header and picker label keys', () => {
    expect(listColumnLabelKey('modified', 'header')).toBe('trustedFolders.modified')
    expect(listColumnLabelKey('modified', 'picker')).toBe('trustedFolders.columnModified')
    expect(listColumnLabelKey('kind', 'picker')).toBe('trustedFolders.kind')
  })
})
