import { estimateNoteNodeSize, NOTE_GUIDE_GAP } from '../note-size'
import { defaultPortsForType } from '../ports'
import {
  FLOW_SCHEMA_VERSION,
  type FlowDocument,
  type FlowEdge,
  type FlowNode,
  type FlowNodeType,
  type FlowVariable,
} from '../types'

export const COL = 280
export const ROW = 140

export function col(i: number): number {
  return i * COL
}

export function row(i: number): number {
  return i * ROW
}

export function node(
  id: string,
  type: FlowNodeType,
  position: { x: number; y: number },
  data: {
    name: string
    notes?: string
    config?: Record<string, unknown>
    inputs?: FlowNode['data']['inputs']
    outputs?: FlowNode['data']['outputs']
  }
): FlowNode {
  const ports = defaultPortsForType(type)
  return {
    id,
    type,
    position,
    data: {
      name: data.name,
      notes: data.notes,
      inputs: data.inputs ?? ports.inputs,
      outputs: data.outputs ?? ports.outputs,
      config: data.config ?? {},
    },
  }
}

/** Sticky documentation card (not wired into the run graph). */
export function note(
  id: string,
  position: { x: number; y: number },
  text: string,
  name = 'How this flow works'
): FlowNode {
  const size = estimateNoteNodeSize(text)
  return {
    id,
    type: 'note',
    position,
    width: size.width,
    height: size.height,
    data: {
      name,
      inputs: [],
      outputs: [],
      config: { text },
    },
  }
}

/**
 * Template setup note: sit to the left of Start (x=0) with a gap so a tall
 * card never covers the pipeline, sized for the full markdown body.
 */
export function guideNote(text: string, name = 'How this flow works'): FlowNode {
  const size = estimateNoteNodeSize(text)
  return note('guide', { x: -(size.width + NOTE_GUIDE_GAP), y: 0 }, text, name)
}

export function edge(
  id: string,
  source: string,
  target: string,
  sourceHandle = 'stdout',
  targetHandle = 'in'
): FlowEdge {
  return { id, source, target, sourceHandle, targetHandle }
}

export function flowDocument(args: {
  id: string
  name: string
  description: string
  tags: string[]
  nodes: FlowNode[]
  edges: FlowEdge[]
  variables?: FlowVariable[]
}): FlowDocument {
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: args.id,
    name: args.name,
    description: args.description,
    tags: ['template', ...args.tags],
    updatedAt: new Date().toISOString(),
    variables: args.variables,
    nodes: args.nodes,
    edges: args.edges,
  }
}
