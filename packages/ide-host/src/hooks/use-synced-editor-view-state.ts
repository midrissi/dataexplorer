import type { EditorHistory } from '@4d/ide-extension-api'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { documentHistoryManager, EMPTY_HISTORY_SNAPSHOT } from '../lib/document-history'

/**
 * Subscribe to host undo/redo status for a document path.
 * Returns a stable snapshot; `generation` bumps only on undo/redo.
 */
export function useDocumentHistory(path: string | null | undefined): EditorHistory {
  const snapshot = useSyncExternalStore(
    (onStoreChange) => {
      if (!path) return () => {}
      return documentHistoryManager.subscribe(path, onStoreChange)
    },
    () => (path ? documentHistoryManager.snapshot(path) : EMPTY_HISTORY_SNAPSHOT),
    () => EMPTY_HISTORY_SNAPSHOT
  )
  return snapshot
}

/**
 * When `history.generation` changes (undo/redo), copy `viewState` into local UI.
 * Call `onViewStateChange` **before** `onChange` when an edit also changes selection
 * so the recorded step includes the post-edit view.
 */
export function useSyncedEditorViewState<T>(
  history: EditorHistory | undefined,
  viewState: unknown,
  apply: (state: T) => void
): void {
  const generation = history?.generation ?? 0
  const applyRef = useRef(apply)
  applyRef.current = apply
  const prevGeneration = useRef(generation)

  useEffect(() => {
    if (!history) return
    if (prevGeneration.current === generation) return
    prevGeneration.current = generation
    applyRef.current(viewState as T)
  }, [generation, history, viewState])
}

/**
 * Convenience: local state that seeds from `viewState` and re-syncs on undo/redo.
 */
export function useEditorViewStateField<T>(
  history: EditorHistory | undefined,
  viewState: unknown,
  key: keyof T & string,
  fallback: T[keyof T & string]
): [T[keyof T & string], (next: T[keyof T & string]) => void] {
  const saved = viewState as T | undefined
  const [value, setValue] = useState(() => saved?.[key] ?? fallback)

  useSyncedEditorViewState<T>(history, viewState, (state) => {
    if (state && key in (state as object)) {
      setValue((state as T)[key])
    }
  })

  return [value, setValue]
}
