import type { LspClient } from '@4d/ide-protocol'
import { DEFAULT_FOUR_D_SEMANTIC_LEGEND, FOUR_D_LANGUAGE_ID } from '@4d/ui/lib/monaco-4d'
import type * as Monaco from 'monaco-editor'

function modelPath(model: Monaco.editor.ITextModel): string {
  if (model.uri.path && model.uri.path !== '/') return model.uri.path
  return model.uri.fsPath
}

export function registerFourDLspProviders(
  monaco: typeof Monaco,
  getClient: () => LspClient | null,
): { dispose: () => void; refresh: () => void } {
  const semanticTokensChanged = new monaco.Emitter<void>()
  const disposables: Monaco.IDisposable[] = []

  disposables.push(
    monaco.languages.registerDocumentSemanticTokensProvider(FOUR_D_LANGUAGE_ID, {
      onDidChange: semanticTokensChanged.event,
      getLegend: () => getClient()?.getSemanticLegend() ?? DEFAULT_FOUR_D_SEMANTIC_LEGEND,
      provideDocumentSemanticTokens: async (model) => {
        const client = getClient()
        if (!client) return null
        const path = modelPath(model)
        const result = await client.semanticTokensFull({ scheme: 'file', path })
        if (!result?.data.length) return null
        return { data: Uint32Array.from(result.data) }
      },
      releaseDocumentSemanticTokens: () => {},
    }),
  )

  disposables.push(
    monaco.languages.registerCompletionItemProvider(FOUR_D_LANGUAGE_ID, {
      triggerCharacters: ['.', '$', ':'],
      provideCompletionItems: async (model, position) => {
        const client = getClient()
        if (!client) return { suggestions: [] }
        const path = modelPath(model)
        const result = (await client.completion(
          { scheme: 'file', path },
          position.lineNumber - 1,
          position.column - 1,
        )) as { items?: Monaco.languages.CompletionItem[]; isIncomplete?: boolean } | null
        if (!result) return { suggestions: [] }
        if (Array.isArray(result)) {
          return { suggestions: result as Monaco.languages.CompletionItem[] }
        }
        return { suggestions: result.items ?? [] }
      },
    }),
  )

  return {
    dispose: () => {
      for (const disposable of disposables) disposable.dispose()
      semanticTokensChanged.dispose()
    },
    refresh: () => semanticTokensChanged.fire(undefined),
  }
}

export { FOUR_D_LANGUAGE_ID }
