export type FlowEdgeMidpointMode = 'delete' | 'insert'

/** Midpoint chrome is hover/drop only — selection must not draw a disc on the stroke. */
export function flowEdgeMidpointMode(args: {
  hovered: boolean
  paletteDragging: boolean
  dropReady: boolean
}): FlowEdgeMidpointMode | null {
  if (args.paletteDragging || args.dropReady) return 'insert'
  if (args.hovered) return 'delete'
  return null
}
