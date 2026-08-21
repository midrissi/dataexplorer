import { getBezierPath, getStraightPath, type Position } from '@xyflow/react'

/** Prefer a straight segment when handles share (nearly) the same Y after layout. */
export const FLOW_EDGE_STRAIGHT_Y_TOLERANCE = 8

export type FlowEdgePathArgs = {
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  sourcePosition: Position
  targetPosition: Position
}

export function preferStraightFlowEdge(args: FlowEdgePathArgs): boolean {
  return Math.abs(args.sourceY - args.targetY) <= FLOW_EDGE_STRAIGHT_Y_TOLERANCE
}

/** Straight when aligned; flatter Bezier otherwise (avoids deep arcs on short hops). */
export function getFlowEdgePath(
  args: FlowEdgePathArgs
): [path: string, labelX: number, labelY: number, offsetX: number, offsetY: number] {
  if (preferStraightFlowEdge(args)) {
    return getStraightPath(args)
  }
  return getBezierPath({ ...args, curvature: 0.18 })
}
