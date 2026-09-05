import { describe, expect, it } from 'bun:test'
import {
  EMPTY_SELECTION_HISTORY,
  normalizeSelectionHistory,
  pushSelectionHistory,
  stepSelectionHistory,
} from './selection-history'

describe('selection history', () => {
  it('normalizes persisted history and clamps index', () => {
    expect(normalizeSelectionHistory(null)).toEqual(EMPTY_SELECTION_HISTORY)
    expect(
      normalizeSelectionHistory({
        entries: [
          { selectedId: 'a', orbitCenterId: 'c' },
          { selectedId: 1, orbitCenterId: 'c' },
          { selectedId: 'b', orbitCenterId: 'c' },
        ],
        index: 99,
      })
    ).toEqual({
      entries: [
        { selectedId: 'a', orbitCenterId: 'c' },
        { selectedId: 'b', orbitCenterId: 'c' },
      ],
      index: 1,
    })
  })

  it('pushes and does not duplicate the current entry', () => {
    let state = EMPTY_SELECTION_HISTORY
    state = pushSelectionHistory(state, { selectedId: 'n1', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n1', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n2', orbitCenterId: 'c1' })
    expect(state.entries).toEqual([
      { selectedId: 'n1', orbitCenterId: 'c1' },
      { selectedId: 'n2', orbitCenterId: 'c1' },
    ])
    expect(state.index).toBe(1)
  })

  it('treats center change as a distinct entry', () => {
    let state = EMPTY_SELECTION_HISTORY
    state = pushSelectionHistory(state, { selectedId: 'n1', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n1', orbitCenterId: 'n1' })
    expect(state.entries).toHaveLength(2)
    expect(state.entries[1]).toEqual({ selectedId: 'n1', orbitCenterId: 'n1' })
  })

  it('truncates forward entries on push after back', () => {
    let state = EMPTY_SELECTION_HISTORY
    state = pushSelectionHistory(state, { selectedId: 'n1', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n2', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n3', orbitCenterId: 'c1' })
    const stepped = stepSelectionHistory(state, -1)
    state = stepped.next
    expect(stepped.target).toEqual({ selectedId: 'n2', orbitCenterId: 'c1' })
    state = pushSelectionHistory(state, { selectedId: 'n4', orbitCenterId: 'c1' })
    expect(state.entries).toEqual([
      { selectedId: 'n1', orbitCenterId: 'c1' },
      { selectedId: 'n2', orbitCenterId: 'c1' },
      { selectedId: 'n4', orbitCenterId: 'c1' },
    ])
  })

  it('moves forward and back within bounds', () => {
    let state = pushSelectionHistory(EMPTY_SELECTION_HISTORY, {
      selectedId: 'a',
      orbitCenterId: 'c',
    })
    state = pushSelectionHistory(state, { selectedId: 'b', orbitCenterId: 'c' })
    expect(stepSelectionHistory(state, 1).target).toBe(null)
    const back = stepSelectionHistory(state, -1)
    expect(back.target).toEqual({ selectedId: 'a', orbitCenterId: 'c' })
    expect(stepSelectionHistory(back.next, -1).target).toBe(null)
  })
})
