import type {
  DiagnosticChangeEvent,
  DiagnosticCollection,
  DiagnosticEntry,
  DiagnosticItem,
  DiagnosticsService,
  Uri,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'

type ChangeListener = (event: DiagnosticChangeEvent) => void

/** Normalize file:// URIs and OS paths to a comparable absolute path key. */
export function normalizeDiagnosticPath(uriOrPath: string | Uri): string {
  const raw = typeof uriOrPath === 'string' ? uriOrPath : uriOrPath.path
  let path = raw.startsWith('file://') ? decodeURIComponent(raw.slice('file://'.length)) : raw
  // file:///C:/... on Windows → /C:/... → C:/...
  if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1)
  return path.replace(/\\/g, '/')
}

/**
 * Host store for Problems panel + editor markers.
 * Keyed by `(owner, path)` so LSP and extension collections coexist.
 */
export class DiagnosticRegistry implements DiagnosticsService {
  private readonly byOwner = new Map<string, Map<string, DiagnosticItem[]>>()
  private readonly listeners = new Set<ChangeListener>()

  createCollection(name: string): DiagnosticCollection {
    const owner = name.trim() || 'unnamed'
    const collection: DiagnosticCollection = {
      name: owner,
      set: (uri, items) => {
        this.set(owner, uri, [...items])
      },
      clear: () => {
        this.clearOwner(owner)
      },
      dispose: () => {
        this.clearOwner(owner)
      },
    }
    return collection
  }

  set(owner: string, uri: string | Uri, items: DiagnosticItem[]): void {
    const path = normalizeDiagnosticPath(uri)
    let ownerMap = this.byOwner.get(owner)
    if (!ownerMap) {
      ownerMap = new Map()
      this.byOwner.set(owner, ownerMap)
    }
    if (items.length === 0) {
      ownerMap.delete(path)
      if (ownerMap.size === 0) this.byOwner.delete(owner)
    } else {
      ownerMap.set(path, items)
    }
    this.emit([path])
  }

  clearOwner(owner: string): void {
    const ownerMap = this.byOwner.get(owner)
    if (!ownerMap) return
    const uris = [...ownerMap.keys()]
    this.byOwner.delete(owner)
    this.emit(uris)
  }

  getAll(): DiagnosticEntry[] {
    const entries: DiagnosticEntry[] = []
    for (const [owner, ownerMap] of this.byOwner) {
      for (const [uri, diagnostics] of ownerMap) {
        for (const diagnostic of diagnostics) {
          entries.push({ uri, owner, diagnostic })
        }
      }
    }
    return entries
  }

  getForUri(uri: string | Uri): DiagnosticEntry[] {
    const path = normalizeDiagnosticPath(uri)
    const entries: DiagnosticEntry[] = []
    for (const [owner, ownerMap] of this.byOwner) {
      const diagnostics = ownerMap.get(path)
      if (!diagnostics) continue
      for (const diagnostic of diagnostics) {
        entries.push({ uri: path, owner, diagnostic })
      }
    }
    return entries
  }

  onDidChangeDiagnostics(listener: ChangeListener) {
    this.listeners.add(listener)
    return toDisposable(() => {
      this.listeners.delete(listener)
    })
  }

  private emit(uris: string[]): void {
    const event: DiagnosticChangeEvent = { uris }
    for (const listener of this.listeners) {
      listener(event)
    }
  }
}

export const diagnosticRegistry = new DiagnosticRegistry()

/** Built-in owner for 4D language server push/pull diagnostics. */
export const LSP_DIAGNOSTICS_OWNER = '4d-lsp'
