import { createContext, useContext } from 'react'

/** Select + focus a flow node from log / outline. */
export const FlowLogSelectNodeContext = createContext<((nodeId: string) => void) | null>(null)

export function useFlowLogSelectNode(): ((nodeId: string) => void) | null {
  return useContext(FlowLogSelectNodeContext)
}
