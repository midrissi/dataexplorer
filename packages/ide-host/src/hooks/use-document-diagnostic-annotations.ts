import type { DiagnosticEntry } from '@4d/ide-extension-api'
import { useMemo, useSyncExternalStore } from 'react'
import { diagnosticRegistry, normalizeDiagnosticPath } from '../services/diagnostic-registry'

export type EditorAnnotation = {
  row: number
  column: number
  text: string
  type?: 'error' | 'warning'
}

let generation = 0
const cache = new Map<string, { generation: number; entries: DiagnosticEntry[] }>()

function subscribe(onStoreChange: () => void): () => void {
  const disposable = diagnosticRegistry.onDidChangeDiagnostics(() => {
    generation += 1
    onStoreChange()
  })
  return () => disposable.dispose()
}

function getForPath(path: string): DiagnosticEntry[] {
  const key = normalizeDiagnosticPath(path)
  const cached = cache.get(key)
  if (cached && cached.generation === generation) return cached.entries
  const entries = diagnosticRegistry.getForUri(key)
  cache.set(key, { generation, entries })
  return entries
}

function toAnnotationType(severity: string): 'error' | 'warning' | undefined {
  if (severity === 'warning') return 'warning'
  if (severity === 'error') return 'error'
  // Map info/hint to warning so Monaco still shows a marker.
  if (severity === 'info' || severity === 'hint') return 'warning'
  return 'error'
}

/** Monaco `annotations` for the active document URI from the host diagnostic registry. */
export function useDocumentDiagnosticAnnotations(path: string): EditorAnnotation[] {
  const normalized = normalizeDiagnosticPath(path)
  const entries = useSyncExternalStore(
    subscribe,
    () => getForPath(normalized),
    () => [] as DiagnosticEntry[]
  )
  return useMemo(
    () =>
      entries.map((entry) => ({
        row: entry.diagnostic.range.start.line,
        column: entry.diagnostic.range.start.character,
        text: entry.diagnostic.message,
        type: toAnnotationType(entry.diagnostic.severity),
      })),
    [entries]
  )
}
