import { describe, expect, test } from 'bun:test'
import { type EditorLayoutNode, pruneLayoutToGroupIds } from './editor-groups'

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
