import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

type FlowCanvasEdgeHoverActions = {
  setHoveredEdgeId: (id: string | null) => void
  clearHoveredEdgeIdSoon: () => void
  cancelClearHoveredEdgeId: () => void
}

let hoveredEdgeId: string | null = null
const hoverListeners = new Set<() => void>()

function emitHoverChange() {
  for (const listener of hoverListeners) listener()
}

function subscribeHover(listener: () => void): () => void {
  hoverListeners.add(listener)
  return () => {
    hoverListeners.delete(listener)
  }
}

const FlowCanvasEdgeHoverActionsContext = createContext<FlowCanvasEdgeHoverActions | null>(null)

export function FlowCanvasEdgeHoverProvider({ children }: { children: ReactNode }) {
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const setHoveredEdgeId = useCallback((id: string | null) => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current)
      clearTimerRef.current = null
    }
    if (hoveredEdgeId === id) return
    hoveredEdgeId = id
    emitHoverChange()
  }, [])

  const clearHoveredEdgeIdSoon = useCallback(() => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    clearTimerRef.current = setTimeout(() => {
      hoveredEdgeId = null
      clearTimerRef.current = null
      emitHoverChange()
    }, 120)
  }, [])

  const cancelClearHoveredEdgeId = useCallback(() => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current)
      clearTimerRef.current = null
    }
  }, [])

  const value = useMemo<FlowCanvasEdgeHoverActions>(
    () => ({
      setHoveredEdgeId,
      clearHoveredEdgeIdSoon,
      cancelClearHoveredEdgeId,
    }),
    [setHoveredEdgeId, clearHoveredEdgeIdSoon, cancelClearHoveredEdgeId]
  )

  return (
    <FlowCanvasEdgeHoverActionsContext.Provider value={value}>
      {children}
    </FlowCanvasEdgeHoverActionsContext.Provider>
  )
}

/** Stable actions — does not re-render when hover target changes. */
export function useFlowCanvasEdgeHover(): FlowCanvasEdgeHoverActions {
  const ctx = useContext(FlowCanvasEdgeHoverActionsContext)
  if (!ctx) {
    throw new Error('useFlowCanvasEdgeHover requires FlowCanvasEdgeHoverProvider')
  }
  return ctx
}

/**
 * Per-edge hover flag. Only edges whose boolean flips re-render when hover moves
 * (avoids O(n) edge updates on every mouse move).
 */
export function useIsFlowCanvasEdgeHovered(edgeId: string): boolean {
  return useSyncExternalStore(
    subscribeHover,
    () => hoveredEdgeId === edgeId,
    () => false
  )
}
