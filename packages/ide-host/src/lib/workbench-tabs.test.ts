import { describe, expect, test } from 'bun:test'
import type { EditorTab } from '../workbench/workbench-store'
import {
  insertTabAfterPinned,
  moveTabInList,
  pinTabAtIndex,
  resolveActiveTabAfterClose,
  unpinTabAtIndex,
} from './workbench-tabs'

function tab(path: string, isPinned = false): EditorTab {
  return {
    uri: { scheme: 'file', path },
    languageId: 'plaintext',
    label: path.split('/').pop() ?? path,
    isPinned,
  }
}

describe('workbench-tabs', () => {
  test('insertTabAfterPinned adds new tabs after pinned section', () => {
    const tabs = [tab('/a', true), tab('/b'), tab('/c')]
    const next = insertTabAfterPinned(tabs, tab('/d'))
    expect(next.map((item) => item.uri.path)).toEqual(['/a', '/d', '/b', '/c'])
  })

  test('pinTabAtIndex moves tab into pinned section', () => {
    const tabs = [tab('/a', true), tab('/b'), tab('/c')]
    const next = pinTabAtIndex(tabs, 2)
    expect(next.map((item) => [item.uri.path, item.isPinned])).toEqual([
      ['/a', true],
      ['/c', true],
      ['/b', false],
    ])
  })

  test('unpinTabAtIndex moves tab into unpinned section', () => {
    const tabs = [tab('/a', true), tab('/b', true), tab('/c')]
    const next = unpinTabAtIndex(tabs, 0)
    expect(next.map((item) => [item.uri.path, item.isPinned])).toEqual([
      ['/b', true],
      ['/a', false],
      ['/c', false],
    ])
  })

  test('resolveActiveTabAfterClose prefers MRU tab', () => {
    const remainingTabs = [tab('/a'), tab('/b')]
    expect(
      resolveActiveTabAfterClose({
        activeTabUri: '/c',
        closedPath: '/c',
        closedIndex: 2,
        remainingTabs,
        tabActivationOrder: ['/c', '/a', '/b'],
      }),
    ).toBe('/a')
  })

  test('moveTabInList keeps pinned and unpinned sections separate', () => {
    const tabs = [tab('/a', true), tab('/b'), tab('/c')]
    expect(moveTabInList(tabs, 2, 1)?.map((item) => item.uri.path)).toEqual(['/a', '/c', '/b'])
    expect(moveTabInList(tabs, 0, 2)).toBeNull()
    expect(moveTabInList(tabs, 2, 0)).toBeNull()
  })
})
