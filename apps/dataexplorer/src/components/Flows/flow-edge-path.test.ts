import { describe, expect, test } from 'bun:test'
import { Position } from '@xyflow/react'
import { getFlowEdgePath, preferStraightFlowEdge } from './flow-edge-path'

describe('preferStraightFlowEdge', () => {
  test('is true when handles are level', () => {
    expect(
      preferStraightFlowEdge({
        sourceX: 0,
        sourceY: 40,
        targetX: 200,
        targetY: 40,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      })
    ).toBe(true)
  })

  test('is false when handles diverge vertically', () => {
    expect(
      preferStraightFlowEdge({
        sourceX: 0,
        sourceY: 40,
        targetX: 200,
        targetY: 80,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      })
    ).toBe(false)
  })
})

describe('getFlowEdgePath', () => {
  test('uses a straight path when aligned', () => {
    const [path] = getFlowEdgePath({
      sourceX: 10,
      sourceY: 50,
      targetX: 210,
      targetY: 52,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    })
    expect(path.startsWith('M')).toBe(true)
    expect(path.includes('C')).toBe(false)
  })

  test('uses a cubic when not aligned', () => {
    const [path] = getFlowEdgePath({
      sourceX: 10,
      sourceY: 50,
      targetX: 210,
      targetY: 120,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    })
    expect(path.includes('C')).toBe(true)
  })
})
