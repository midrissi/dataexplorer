import { useCallback, useEffect, useRef, useState } from 'react'
import {
  EMPTY_SELECTION_HISTORY,
  normalizeSelectionHistory,
  pushSelectionHistory,
  type SelectionHistoryEntry,
  type SelectionHistoryState,
  stepSelectionHistory,
} from './selection-history'

/**
 * Browser-like back/forward stack for Relations selection + orbit center.
 * `push` truncates any forward entries; `back`/`forward` do not push.
 */
export function useRelationsSelectionHistory(resetKey: string) {
  const [history, setHistory] = useState<SelectionHistoryState>(EMPTY_SELECTION_HISTORY)
  const historyRef = useRef(history)
  historyRef.current = history
  const skipPushRef = useRef(false)

  // Reset when the relations focus (dataclass + key) changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetKey is the intentional trigger
  useEffect(() => {
    setHistory(EMPTY_SELECTION_HISTORY)
  }, [resetKey])

  const push = useCallback((entry: SelectionHistoryEntry) => {
    if (!entry.selectedId || !entry.orbitCenterId || skipPushRef.current) return
    setHistory((prev) => pushSelectionHistory(prev, entry))
  }, [])

  const hydrate = useCallback((raw: unknown) => {
    const next = normalizeSelectionHistory(raw)
    setHistory(next)
    historyRef.current = next
  }, [])

  const snapshot = useCallback((): SelectionHistoryState => historyRef.current, [])

  const back = useCallback((): SelectionHistoryEntry | null => {
    const { next, target } = stepSelectionHistory(historyRef.current, -1)
    if (target) setHistory(next)
    return target
  }, [])

  const forward = useCallback((): SelectionHistoryEntry | null => {
    const { next, target } = stepSelectionHistory(historyRef.current, 1)
    if (target) setHistory(next)
    return target
  }, [])

  /** Run a selection change that should not append history (back/forward). */
  const runWithoutPush = useCallback(async (fn: () => void | Promise<void>) => {
    skipPushRef.current = true
    try {
      await fn()
    } finally {
      skipPushRef.current = false
    }
  }, [])

  const canGoBack = history.index > 0
  const canGoForward = history.index >= 0 && history.index < history.entries.length - 1

  return {
    push,
    hydrate,
    snapshot,
    back,
    forward,
    runWithoutPush,
    canGoBack,
    canGoForward,
    history,
  }
}
