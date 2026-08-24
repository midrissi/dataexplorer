import { isExecutableFlowNodeType } from './blocks/registry'
import type { FlowDocument, FlowNode } from './types'

export type FlowNodeFlagPatch = {
  disabled?: boolean
  breakpoint?: boolean
}

function withUpdatedAt(doc: FlowDocument, nodes: FlowNode[]): FlowDocument {
  return { ...doc, nodes, updatedAt: new Date().toISOString() }
}

/** Patch disable / breakpoint flags on one node. */
export function patchFlowNodeFlags(
  doc: FlowDocument,
  nodeId: string,
  patch: FlowNodeFlagPatch
): FlowDocument {
  let changed = false
  const nodes = doc.nodes.map((node) => {
    if (node.id !== nodeId) return node
    if (!isExecutableFlowNodeType(node.type)) return node
    const disabled = patch.disabled !== undefined ? patch.disabled : node.data.disabled
    const breakpoint = patch.breakpoint !== undefined ? patch.breakpoint : node.data.breakpoint
    if (
      Boolean(node.data.disabled) === Boolean(disabled) &&
      Boolean(node.data.breakpoint) === Boolean(breakpoint)
    ) {
      return node
    }
    changed = true
    return {
      ...node,
      data: { ...node.data, disabled, breakpoint },
    }
  })
  return changed ? withUpdatedAt(doc, nodes) : doc
}

/** Clear `disabled` on the given node ids (no-op when none are disabled). */
export function enableFlowNodes(doc: FlowDocument, nodeIds: readonly string[]): FlowDocument {
  if (nodeIds.length === 0) return doc
  const idSet = new Set(nodeIds)
  let changed = false
  const nodes = doc.nodes.map((node) => {
    if (!idSet.has(node.id) || !node.data.disabled) return node
    changed = true
    return { ...node, data: { ...node.data, disabled: false } }
  })
  return changed ? withUpdatedAt(doc, nodes) : doc
}
