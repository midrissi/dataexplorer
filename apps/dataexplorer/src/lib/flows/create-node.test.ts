import { describe, expect, test } from 'bun:test'
import {
  decodeFlowNodeDragType,
  encodeFlowNodeDragType,
  FLOW_NODE_DND_MIME,
  FLOW_NODE_DND_TEXT_PREFIX,
} from './create-node'

describe('flow node DnD payload', () => {
  test('encodes text/plain prefix', () => {
    expect(encodeFlowNodeDragType('csv')).toBe(`${FLOW_NODE_DND_TEXT_PREFIX}csv`)
  })

  test('decodes custom MIME first', () => {
    const dt = {
      getData: (type: string) => (type === FLOW_NODE_DND_MIME ? 'http' : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBe('http')
  })

  test('falls back to text/plain prefix', () => {
    const dt = {
      getData: (type: string) => (type === 'text/plain' ? encodeFlowNodeDragType('timing') : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBe('timing')
  })

  test('ignores unrelated text', () => {
    const dt = {
      getData: (type: string) => (type === 'text/plain' ? 'hello' : ''),
    } as DataTransfer
    expect(decodeFlowNodeDragType(dt)).toBeNull()
  })
})
