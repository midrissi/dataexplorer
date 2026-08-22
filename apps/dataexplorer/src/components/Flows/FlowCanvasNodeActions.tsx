import { createContext, type ReactNode, useContext } from 'react'

export type FlowCanvasNodeActions = {
  setNodeDisabled: (nodeId: string, disabled: boolean) => void
  setNodeBreakpoint: (nodeId: string, breakpoint: boolean) => void
  duplicateNode: (nodeId: string) => void
  requestDeleteNode: (nodeId: string) => void
}

const FlowCanvasNodeActionsContext = createContext<FlowCanvasNodeActions | null>(null)

export function FlowCanvasNodeActionsProvider({
  value,
  children,
}: {
  value: FlowCanvasNodeActions
  children: ReactNode
}) {
  return (
    <FlowCanvasNodeActionsContext.Provider value={value}>
      {children}
    </FlowCanvasNodeActionsContext.Provider>
  )
}

export function useFlowCanvasNodeActions(): FlowCanvasNodeActions | null {
  return useContext(FlowCanvasNodeActionsContext)
}
