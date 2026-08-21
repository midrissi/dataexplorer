import { describe, expect, test } from 'bun:test'
import {
  beginFlowNodeDrag,
  decodeFlowNodeDragType,
  encodeFlowNodeDragType,
  endFlowNodeDrag,
  FLOW_NODE_DND_MIME,
  FLOW_NODE_DND_TEXT_PREFIX,
  markFlowNodeDragDropped,
  peekFlowNodeDragType,
} from './create-node'

describe('flow node DnD payload', () => {
  test('encodes text/plain prefix', () => {
    expect(encodeFlowNodeDragType('csv')).toBe(`${FLOW_NODE_DND_TEXT_PREFIX}csv`)
  })

  test('tracks active drag in module state', () => {
    beginFlowNodeDrag('opSkip')
    expect(peekFlowNodeDragType()).toBe('opSkip')
    expect(endFlowNodeDrag()).toEqual({ didDrop: false })
    expect(peekFlowNodeDragType()).toBeNull()
  })

  test('markFlowNodeDragDropped clears type and flags didDrop', () => {
    beginFlowNodeDrag('csv')
    markFlowNodeDragDropped()
    expect(peekFlowNodeDragType()).toBeNull()
    expect(endFlowNodeDrag()).toEqual({ didDrop: true })
  })

  test('decodes active drag before DataTransfer', () => {
    beginFlowNodeDrag('for')
    const dt = {
      getData: () => '',
    } as unknown as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBe('for')
    endFlowNodeDrag()
  })

  test('decodes custom MIME first when no active drag', () => {
    endFlowNodeDrag()
    const dt = {
      getData: (type: string) => (type === FLOW_NODE_DND_MIME ? 'http' : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBe('http')
  })

  test('falls back to text/plain prefix', () => {
    endFlowNodeDrag()
    const dt = {
      getData: (type: string) => (type === 'text/plain' ? encodeFlowNodeDragType('timing') : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBe('timing')
  })

  test('ignores unrelated text', () => {
    endFlowNodeDrag()
    const dt = {
      getData: (type: string) => (type === 'text/plain' ? 'hello' : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBeNull()
  })
})
