import { describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'
import {
  edgeHitSegmentsFromGraph,
  edgeIdFromInsertElement,
  hitEdgeForNodeMove,
  hitFlowEdgeInsertTarget,
  nearestEdgeOnSegments,
} from './hit-edge-insert'

function withDom(run: (dom: Window) => void): void {
  const dom = new Window()
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    Element: globalThis.Element,
  }
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.document,
    Element: dom.Element,
  })
  try {
    run(dom)
  } finally {
    Object.assign(globalThis, prev)
  }
}

function el(dom: Window, tag: string, attrs: Record<string, string>, parent?: Element): Element {
  const node = dom.document.createElement(tag) as unknown as Element
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  parent?.appendChild(node)
  return node
}

describe('edgeIdFromInsertElement', () => {
  test('reads data-flow-edge-insert from the target or an ancestor', () => {
    withDom((dom) => {
      const host = el(dom, 'div', { 'data-flow-edge-insert': 'e1' })
      const child = el(dom, 'span', {}, host)
      expect(edgeIdFromInsertElement(child)).toBe('e1')
    })
  })

  test('reads React Flow edge group id from a path', () => {
    withDom((dom) => {
      const group = el(dom, 'g', { class: 'react-flow__edge', 'data-id': 'e2' })
      const path = el(dom, 'path', { class: 'react-flow__edge-interaction' }, group)
      expect(edgeIdFromInsertElement(path)).toBe('e2')
    })
  })

  test('ignores unrelated elements', () => {
    withDom((dom) => {
      expect(edgeIdFromInsertElement(el(dom, 'div', { class: 'react-flow__pane' }))).toBeUndefined()
    })
  })
})

describe('hitFlowEdgeInsertTarget', () => {
  test('walks the hit stack past the pane onto the edge', () => {
    withDom((dom) => {
      const pane = el(dom, 'div', { class: 'react-flow__pane' })
      const group = el(dom, 'g', { class: 'react-flow__edge', 'data-id': 'wire' })
      const path = el(dom, 'path', { class: 'react-flow__edge-path' }, group)
      const root = {
        elementsFromPoint: () => [pane, path],
      }
      expect(hitFlowEdgeInsertTarget(10, 10, root)).toBe('wire')
    })
  })
})

describe('nearestEdgeOnSegments', () => {
  const segs = [
    { id: 'a', x1: 0, y1: 0, x2: 200, y2: 0 },
    { id: 'b', x1: 0, y1: 80, x2: 200, y2: 80 },
  ]

  test('returns the closest edge within the threshold', () => {
    expect(nearestEdgeOnSegments({ x: 80, y: 6 }, segs, 16)).toBe('a')
    expect(nearestEdgeOnSegments({ x: 80, y: 74 }, segs, 16)).toBe('b')
  })

  test('returns undefined when nothing is close enough', () => {
    expect(nearestEdgeOnSegments({ x: 80, y: 40 }, segs, 16)).toBeUndefined()
  })
})

describe('edgeHitSegmentsFromGraph', () => {
  test('uses the right side of the source and left side of the target', () => {
    const segs = edgeHitSegmentsFromGraph(
      [
        { id: 's', position: { x: 0, y: 0 }, width: 100, height: 40 },
        { id: 't', position: { x: 280, y: 0 }, width: 100, height: 40 },
      ],
      [{ id: 'e1', source: 's', target: 't' }]
    )
    expect(segs).toEqual([{ id: 'e1', x1: 100, y1: 20, x2: 280, y2: 20 }])
  })
})

describe('hitEdgeForNodeMove', () => {
  test('ignores edges already attached to the dragged node', () => {
    const nodes = [
      { id: 'a', position: { x: 0, y: 0 }, width: 100, height: 40 },
      { id: 'b', position: { x: 280, y: 0 }, width: 100, height: 40 },
      { id: 'c', position: { x: 0, y: 120 }, width: 100, height: 40 },
    ]
    const edges = [
      { id: 'ab', source: 'a', target: 'b' },
      { id: 'ac', source: 'a', target: 'c' },
    ]
    expect(hitEdgeForNodeMove(0, 0, { x: 140, y: 20 }, 'a', nodes, edges, 40)).toBeUndefined()
    expect(hitEdgeForNodeMove(0, 0, { x: 140, y: 20 }, 'c', nodes, edges, 40)).toBe('ab')
  })
})
