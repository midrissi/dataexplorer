import type { EditorDocument, LspDiagnostic, Uri } from '@4d/ide-extension-api'

function pathFromFileUri(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri
}

export function createLspDiagnosticsHandler(): (uri: string, diagnostics: LspDiagnostic[]) => void {
  return (uri, diagnostics) => {
    window.dispatchEvent(
      new CustomEvent('ide-diagnostics', {
        detail: { path: pathFromFileUri(uri), messages: diagnostics.map((d) => d.message) },
      }),
    )
  }
}

export type { EditorDocument, LspDiagnostic, Uri }
