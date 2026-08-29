import { describe, expect, it } from 'bun:test'
import {
  beginExplorerDrag,
  endExplorerDrag,
  isExplorerMoveDrag,
  isValidExplorerDropTarget,
  parseExplorerDragItems,
  peekExplorerDragPaths,
  peekExplorerDropTarget,
  setExplorerDropTarget,
} from './explorer-dnd'

describe('explorer-dnd', () => {
  it('tracks an in-memory multi-path drag session', () => {
    endExplorerDrag()
    expect(peekExplorerDragPaths()).toBeNull()
    expect(isExplorerMoveDrag()).toBe(false)

    beginExplorerDrag([
      { path: '/a', kind: 'directory' },
      { path: '/b', kind: 'file' },
      { path: '/a/nested', kind: 'file' },
    ])
    expect(peekExplorerDragPaths()).toEqual(['/a', '/b', '/a/nested'])
    expect(isExplorerMoveDrag()).toBe(true)
    expect(parseExplorerDragItems({ getData: () => '' } as unknown as DataTransfer)).toEqual([
      { path: '/a', kind: 'directory' },
      { path: '/b', kind: 'file' },
      { path: '/a/nested', kind: 'file' },
    ])

    endExplorerDrag()
    expect(peekExplorerDragPaths()).toBeNull()
  })

  it('rejects dropping into self or descendants', () => {
    expect(isValidExplorerDropTarget('/proj/Methods', ['/proj/Methods'])).toBe(false)
    expect(isValidExplorerDropTarget('/proj/Methods/nested', ['/proj/Methods'])).toBe(false)
    expect(isValidExplorerDropTarget('/proj/Classes', ['/proj/Methods/a.4dm'])).toBe(true)
  })

  it('tracks drop target for highlight', () => {
    endExplorerDrag()
    beginExplorerDrag([{ path: '/a', kind: 'file' }])
    setExplorerDropTarget('/b')
    expect(peekExplorerDropTarget()).toBe('/b')
    endExplorerDrag()
    expect(peekExplorerDropTarget()).toBeNull()
  })
})
