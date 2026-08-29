import { describe, expect, test } from 'bun:test'
import type { EditorTab } from '../workbench/workbench-store'
import {
  confirmPreviewTabInList,
  insertTabBesideActive,
  moveTabInList,
  openPreviewTabInList,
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
  test('insertTabBesideActive opens to the right of the active tab', () => {
    const tabs = [tab('/a'), tab('/b'), tab('/c')]
    const next = insertTabBesideActive(tabs, tab('/d'), '/b')
    expect(next.map((item) => item.uri.path)).toEqual(['/a', '/b', '/d', '/c'])
  })

  test('insertTabBesideActive keeps unpinned tabs after pinned section', () => {
    const tabs = [tab('/a', true), tab('/b', true), tab('/c')]
    const next = insertTabBesideActive(tabs, tab('/d'), '/a')
    expect(next.map((item) => item.uri.path)).toEqual(['/a', '/b', '/d', '/c'])
  })

  test('insertTabBesideActive appends when there is no active tab', () => {
    const tabs = [tab('/a', true), tab('/b')]
    const next = insertTabBesideActive(tabs, tab('/c'), null)
    expect(next.map((item) => item.uri.path)).toEqual(['/a', '/b', '/c'])
  })

  test('openPreviewTabInList replaces the existing preview tab', () => {
    const tabs = [tab('/a'), { ...tab('/b'), isPreview: true }, tab('/c')]
    const { tabs: next, replacedPath } = openPreviewTabInList(tabs, tab('/d'), '/b')
    expect(replacedPath).toBe('/b')
    expect(next.map((item) => [item.uri.path, Boolean(item.isPreview)])).toEqual([
      ['/a', false],
      ['/d', true],
      ['/c', false],
    ])
  })

  test('openPreviewTabInList inserts when no preview exists', () => {
    const tabs = [tab('/a'), tab('/b')]
    const { tabs: next, replacedPath } = openPreviewTabInList(tabs, tab('/c'), '/a')
    expect(replacedPath).toBeNull()
    expect(next.map((item) => [item.uri.path, Boolean(item.isPreview)])).toEqual([
      ['/a', false],
      ['/c', true],
      ['/b', false],
    ])
  })

  test('confirmPreviewTabInList clears preview flag', () => {
    const tabs = [{ ...tab('/a'), isPreview: true }, tab('/b')]
    expect(confirmPreviewTabInList(tabs, '/a').map((item) => item.isPreview)).toEqual([
      false,
      undefined,
    ])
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
      })
    ).toBe('/a')
  })

  test('moveTabInList keeps pinned and unpinned sections separate', () => {
    const tabs = [tab('/a', true), tab('/b'), tab('/c')]
    expect(moveTabInList(tabs, 2, 1)?.map((item) => item.uri.path)).toEqual(['/a', '/c', '/b'])
    expect(moveTabInList(tabs, 0, 2)).toBeNull()
    expect(moveTabInList(tabs, 2, 0)).toBeNull()
  })
})
