import { describe, expect, it } from 'bun:test'
import type { Tab } from '~/store/tabs'
import { getTabDisplayName } from './utils'

describe('getTabDisplayName', () => {
  const t = (key: string) => (key === 'tabs.entityOrbit' ? 'Relations' : key)

  it('shows dataclass · key for a focused Relations tab', () => {
    const tab = {
      id: 'orbit-1',
      type: 'entity-orbit',
      isPinned: false,
      dataclassName: 'Employee',
      entityKey: '42',
    } as Tab
    expect(getTabDisplayName(tab, t)).toBe('Employee · 42')
  })

  it('falls back to Relations when no record is focused', () => {
    const tab = {
      id: 'orbit-1',
      type: 'entity-orbit',
      isPinned: false,
    } as Tab
    expect(getTabDisplayName(tab, t)).toBe('Relations')
  })
})
