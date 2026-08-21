import { describe, expect, it } from 'bun:test'
import { sortFlowNodesByLinkOrder } from './outline-order'
import type { FlowEdge, FlowNode, FlowNodeType } from './types'

function node(id: string, type: FlowNodeType, y = 0): FlowNode {
  return {
    id,
    type,
    position: { x: 0, y },
    data: {
      name: id,
      inputs: [{ name: 'in' }],
      outputs: [{ name: 'stdout' }, { name: 'error' }],
      config: {},
    },
  }
}

function edge(source: string, target: string, sourceHandle = 'stdout'): FlowEdge {
  return { id: `${source}->${target}`, source, target, sourceHandle, targetHandle: 'in' }
}

describe('sortFlowNodesByLinkOrder', () => {
  it('follows edges from Start even when other nodes sit higher on the canvas', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [node('gen', 'generate', 0), node('create', 'create', 80), node('start', 'manual', 240)],
      [edge('start', 'gen'), edge('gen', 'create')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['start', 'gen', 'create'])
  })

  it('walks a linear chain in link order', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [node('c', 'log'), node('a', 'manual'), node('b', 'set')],
      [edge('a', 'b'), edge('b', 'c')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['a', 'b', 'c'])
  })

  it('emits fan-out targets in source-port order', () => {
    const start: FlowNode = {
      id: 'start',
      type: 'if',
      position: { x: 0, y: 0 },
      data: {
        name: 'If',
        inputs: [{ name: 'in' }],
        outputs: [{ name: 'true' }, { name: 'false' }],
        config: {},
      },
    }
    const ordered = sortFlowNodesByLinkOrder(
      [node('no', 'log'), node('yes', 'log'), start],
      [edge('start', 'no', 'false'), edge('start', 'yes', 'true')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['start', 'yes', 'no'])
  })

  it('places unlinked orphans before the wired chain', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [node('note', 'note', 0), node('start', 'manual', 200), node('log', 'log', 200)],
      [edge('start', 'log')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['note', 'start', 'log'])
  })

  it('keeps several orphans in document order ahead of Start', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [
        node('gen', 'generate'),
        node('photos', 'create'),
        node('options', 'create'),
        node('start', 'manual'),
        node('size', 'set'),
      ],
      [edge('start', 'size')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['gen', 'photos', 'options', 'start', 'size'])
  })

  it('keeps a disconnected chain after Start', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [node('g1', 'generate'), node('g2', 'create'), node('start', 'manual'), node('log', 'log')],
      [edge('g1', 'g2'), edge('start', 'log')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['start', 'log', 'g1', 'g2'])
  })

  it('treats an unlinked Start as an orphan', () => {
    const ordered = sortFlowNodesByLinkOrder(
      [node('gen', 'generate'), node('start', 'manual'), node('log', 'log'), node('size', 'set')],
      [edge('log', 'size')]
    )
    expect(ordered.map((n) => n.id)).toEqual(['gen', 'start', 'log', 'size'])
  })
})
