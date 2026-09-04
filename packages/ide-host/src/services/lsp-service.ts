import type { EditorDocument, LspDiagnostic, Uri } from '@4d/ide-extension-api'
import {
  diagnosticRegistry,
  LSP_DIAGNOSTICS_OWNER,
  normalizeDiagnosticPath,
} from './diagnostic-registry'

function pathFromFileUri(uri: string): string {
  return normalizeDiagnosticPath(uri)
}

/**
 * Feed LSP diagnostics into the host registry and keep the legacy
 * `ide-diagnostics` CustomEvent for any remaining message-only listeners.
 */
export function createLspDiagnosticsHandler(
  owner = LSP_DIAGNOSTICS_OWNER
): (uri: string, diagnostics: LspDiagnostic[]) => void {
  return (uri, diagnostics) => {
    const path = pathFromFileUri(uri)
    diagnosticRegistry.set(owner, path, diagnostics)
    window.dispatchEvent(
      new CustomEvent('ide-diagnostics', {
        detail: { path, messages: diagnostics.map((d) => d.message) },
      })
    )
  }
}

export type { EditorDocument, LspDiagnostic, Uri }
