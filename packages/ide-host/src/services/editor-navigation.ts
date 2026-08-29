import { createUri } from '@4d/ide-extension-api'
import { useSyncExternalStore } from 'react'
import {
  type EditorNavigationEntry,
  EditorNavigationHistory,
} from '../lib/editor-navigation-history'
import { dispatchEditorReveal, setPendingEditorReveal } from '../lib/pending-editor-reveal'
import { useWorkbenchStore } from '../workbench/workbench-store'

export const editorNavigationHistory = new EditorNavigationHistory()

/** Last known cursor per path — used when switching tabs before the editor reports. */
const lastCursorByPath = new Map<string, { line: number; column: number }>()

export function rememberEditorCursor(path: string, line: number, column: number): void {
  lastCursorByPath.set(path, { line: Math.max(1, line), column: Math.max(1, column) })
}

export function getRememberedEditorCursor(
  path: string
): { line: number; column: number } | undefined {
  return lastCursorByPath.get(path)
}

export function clearEditorNavigationHistory(): void {
  editorNavigationHistory.clear()
  lastCursorByPath.clear()
}

export function recordEditorNavigation(entry: EditorNavigationEntry): void {
  rememberEditorCursor(entry.path, entry.line, entry.column)
  editorNavigationHistory.notify(entry)
}

/**
 * Record navigation for an activated tab (cursor from memory or top of file).
 */
export function recordTabNavigation(path: string): void {
  const remembered = lastCursorByPath.get(path)
  recordEditorNavigation({
    path,
    line: remembered?.line ?? 1,
    column: remembered?.column ?? 1,
  })
}

async function restoreNavigationEntry(entry: EditorNavigationEntry): Promise<void> {
  const store = useWorkbenchStore.getState()
  const openInGroup = store.editorGroups.some((group) =>
    group.tabs.some((tab) => tab.uri.path === entry.path)
  )

  setPendingEditorReveal(entry.path, entry.line, entry.column)

  if (openInGroup) {
    store.setActiveTab(createUri(entry.path))
  } else {
    try {
      await store.executeCommand('4d.explorer.openFile', entry.path, { preview: false })
    } catch {
      // Command may be unavailable during teardown.
      return
    }
  }

  // Let the editor mount / activate, then reveal.
  requestAnimationFrame(() => {
    dispatchEditorReveal(entry.path, entry.line, entry.column)
  })
}

export async function navigateEditorBack(): Promise<boolean> {
  if (!editorNavigationHistory.canGoBack()) return false
  editorNavigationHistory.beginNavigating()
  try {
    const entry = editorNavigationHistory.goBack()
    if (!entry) return false
    await restoreNavigationEntry(entry)
    return true
  } finally {
    // Keep the flag through React commit + cursor restore so we don't push a duplicate.
    window.setTimeout(() => editorNavigationHistory.endNavigating(), 100)
  }
}

export async function navigateEditorForward(): Promise<boolean> {
  if (!editorNavigationHistory.canGoForward()) return false
  editorNavigationHistory.beginNavigating()
  try {
    const entry = editorNavigationHistory.goForward()
    if (!entry) return false
    await restoreNavigationEntry(entry)
    return true
  } finally {
    window.setTimeout(() => editorNavigationHistory.endNavigating(), 100)
  }
}

function subscribeHistory(onStoreChange: () => void): () => void {
  return editorNavigationHistory.subscribe(onStoreChange)
}

export function useEditorNavigationState(): {
  canGoBack: boolean
  canGoForward: boolean
} {
  const canGoBack = useSyncExternalStore(
    subscribeHistory,
    () => editorNavigationHistory.canGoBack(),
    () => false
  )
  const canGoForward = useSyncExternalStore(
    subscribeHistory,
    () => editorNavigationHistory.canGoForward(),
    () => false
  )
  return { canGoBack, canGoForward }
}

/**
 * Attach Monaco cursor tracking for navigate back/forward.
 * Returns a dispose function.
 */
export function attachEditorNavigationTracking(
  editor: {
    getPosition: () => { lineNumber: number; column: number } | null
    onDidChangeCursorPosition: (
      listener: (e: { position: { lineNumber: number; column: number }; reason: number }) => void
    ) => { dispose: () => void }
  },
  path: string
): () => void {
  const position = editor.getPosition()
  if (position) {
    recordEditorNavigation({
      path,
      line: position.lineNumber,
      column: position.column,
    })
  }

  // Monaco CursorChangeReason.ContentFlush === 1 — ignore model swaps.
  const CONTENT_FLUSH = 1
  const sub = editor.onDidChangeCursorPosition((event) => {
    if (event.reason === CONTENT_FLUSH) return
    recordEditorNavigation({
      path,
      line: event.position.lineNumber,
      column: event.position.column,
    })
  })

  return () => sub.dispose()
}
