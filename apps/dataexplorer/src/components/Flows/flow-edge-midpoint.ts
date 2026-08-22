export type FlowEdgeMidpointMode = 'delete' | 'insert'

/** Midpoint chrome is hover/drop only — selection must not draw a disc on the stroke. */
export function flowEdgeMidpointMode(args: {
  hovered: boolean
  paletteDragging: boolean
  dropReady: boolean
  insertTargeted?: boolean
}): FlowEdgeMidpointMode | null {
  if (args.dropReady || args.insertTargeted) return 'insert'
  if (args.paletteDragging) return null
  if (args.hovered) return 'delete'
  return null
}
