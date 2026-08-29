import { describe, expect, test } from 'bun:test'
import {
  type EditorLayoutNode,
  pruneLayoutToGroupIds,
  resizeGroupSizes,
  splitGridTracks,
  updateBranchSizes,
} from './editor-groups'

describe('resizeGroupSizes', () => {
  test('moves ratio from the right sibling to the left', () => {
    expect(resizeGroupSizes([0.5, 0.5], 0, 0.1)).toEqual([0.6, 0.4])
  })

  test('clamps so neither pane drops below the minimum ratio', () => {
    expect(resizeGroupSizes([0.5, 0.5], 0, 0.5, 0.12)).toEqual([0.88, 0.12])
    expect(resizeGroupSizes([0.5, 0.5], 0, -0.5, 0.12)).toEqual([0.12, 0.88])
  })

  test('resizes a nested pair without touching other siblings', () => {
    expect(resizeGroupSizes([0.25, 0.5, 0.25], 1, 0.1)).toEqual([0.25, 0.6, 0.15])
  })
})

describe('splitGridTracks', () => {
  test('builds column/row tracks with a sash between panes', () => {
    expect(splitGridTracks([0.5, 0.5])).toBe('minmax(0, 0.5fr) 4px minmax(0, 0.5fr)')
    expect(splitGridTracks([0.2, 0.3, 0.5], 6)).toBe(
      'minmax(0, 0.2fr) 6px minmax(0, 0.3fr) 6px minmax(0, 0.5fr)'
    )
  })
})

describe('updateBranchSizes', () => {
  test('updates a nested vertical branch by id', () => {
    const layout: EditorLayoutNode = {
      type: 'branch',
      id: 'split-h',
      direction: 'horizontal',
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf', groupId: 'eg-a' },
        {
          type: 'branch',
          id: 'split-v',
          direction: 'vertical',
          sizes: [0.5, 0.5],
          children: [
            { type: 'leaf', groupId: 'eg-b' },
            { type: 'leaf', groupId: 'eg-c' },
          ],
        },
      ],
    }

    const next = updateBranchSizes(layout, 'split-v', [0.7, 0.3])
    expect(next).toMatchObject({
      id: 'split-h',
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf', groupId: 'eg-a' },
        { type: 'branch', id: 'split-v', sizes: [0.7, 0.3] },
      ],
    })
  })
})

describe('pruneLayoutToGroupIds', () => {
  test('keeps nested horizontal+vertical shape when all groups exist', () => {
    const layout: EditorLayoutNode = {
      type: 'branch',
      id: 'split-1',
      direction: 'horizontal',
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf', groupId: 'eg-a' },
        {
          type: 'branch',
          id: 'split-2',
          direction: 'vertical',
          sizes: [0.5, 0.5],
          children: [
            { type: 'leaf', groupId: 'eg-b' },
            { type: 'leaf', groupId: 'eg-c' },
          ],
        },
      ],
    }

    expect(pruneLayoutToGroupIds(layout, new Set(['eg-a', 'eg-b', 'eg-c']))).toEqual(layout)
  })

  test('collapses when a leaf group is missing', () => {
    const layout: EditorLayoutNode = {
      type: 'branch',
      id: 'split-1',
      direction: 'horizontal',
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf', groupId: 'eg-a' },
        {
          type: 'branch',
          id: 'split-2',
          direction: 'vertical',
          sizes: [0.5, 0.5],
          children: [
            { type: 'leaf', groupId: 'eg-b' },
            { type: 'leaf', groupId: 'eg-c' },
          ],
        },
      ],
    }

    expect(pruneLayoutToGroupIds(layout, new Set(['eg-a', 'eg-b']))).toEqual({
      type: 'branch',
      id: 'split-1',
      direction: 'horizontal',
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf', groupId: 'eg-a' },
        { type: 'leaf', groupId: 'eg-b' },
      ],
    })
  })
})
