import type { Disposable } from './disposable'
import type { Uri } from './uri'

/** Severity shared by LSP diagnostics and the Problems panel. */
export type DiagnosticSeverity = 'error' | 'warning' | 'info' | 'hint'

export interface DiagnosticRange {
  start: { line: number; character: number }
  end: { line: number; character: number }
}

/** One problem contributed by LSP or an extension collection. */
export interface DiagnosticItem {
  message: string
  severity: DiagnosticSeverity
  range: DiagnosticRange
  source?: string
  code?: string | number
}

export interface DiagnosticCollection {
  readonly name: string
  /** Replace diagnostics for a URI. Pass empty array (or omit) to clear that URI. */
  set(uri: Uri | string, items: readonly DiagnosticItem[]): void
  clear(): void
  dispose(): void
}

export interface DiagnosticChangeEvent {
  /** Absolute filesystem paths whose diagnostics changed. Empty = full refresh. */
  uris: string[]
}

/** Flattened problem for UI / aggregation. */
export interface DiagnosticEntry {
  /** Absolute filesystem path. */
  uri: string
  /** Collection owner (`4d-lsp`, extension collection name, …). */
  owner: string
  diagnostic: DiagnosticItem
}

export interface DiagnosticsService {
  createCollection(name: string): DiagnosticCollection
  getAll(): DiagnosticEntry[]
  getForUri(uri: Uri | string): DiagnosticEntry[]
  onDidChangeDiagnostics: (listener: (event: DiagnosticChangeEvent) => void) => Disposable
}
