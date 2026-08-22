import { describe, expect, test } from 'bun:test'
import { flowEdgeEndpointTitle, flowEdgePortId } from './flow-inspector-edge'

describe('flowEdgeEndpointTitle', () => {
  test('uses the custom name when it differs from the type label', () => {
    expect(flowEdgeEndpointTitle('Users', 'Query')).toBe('Users')
  })

  test('falls back to the type label when unnamed', () => {
    expect(flowEdgeEndpointTitle(undefined, 'Query')).toBe('Query')
    expect(flowEdgeEndpointTitle('  ', 'Query')).toBe('Query')
    expect(flowEdgeEndpointTitle('Query', 'Query')).toBe('Query')
  })
})

describe('flowEdgePortId', () => {
  test('uses stdout/in fallbacks for empty or default handles', () => {
    expect(flowEdgePortId(null, 'stdout')).toBe('stdout')
    expect(flowEdgePortId(undefined, 'in')).toBe('in')
    expect(flowEdgePortId('default', 'stdout')).toBe('stdout')
  })

  test('keeps named handles', () => {
    expect(flowEdgePortId('item', 'stdout')).toBe('item')
    expect(flowEdgePortId('error', 'in')).toBe('error')
  })
})
