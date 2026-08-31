import type { LspClient } from '@4d/ide-protocol'
import { DEFAULT_FOUR_D_SEMANTIC_LEGEND, FOUR_D_LANGUAGE_ID } from '@4d/ui/lib/monaco-4d'
import type * as Monaco from 'monaco-editor'
import {
  dispatchGotoLocation,
  extractCommandIdsFromMarkdown,
  isSameDefinitionFile,
  mapCompletionResult,
  mapDefinitionResult,
  mapHoverResult,
  mapSignatureHelpResult,
  uriToPath,
} from './lsp-monaco-mappers'
import { createMonacoHoverCommandRegistry } from './monaco-hover-commands'

function modelPath(model: Monaco.editor.ITextModel): string {
  if (model.uri.path && model.uri.path !== '/') return model.uri.path
  return model.uri.fsPath
}

function defaultReplaceRange(
  model: Monaco.editor.ITextModel,
  position: Monaco.Position
): Monaco.IRange {
  const word = model.getWordUntilPosition(position)
  return {
    startLineNumber: position.lineNumber,
    startColumn: word.startColumn,
    endLineNumber: position.lineNumber,
    endColumn: word.endColumn,
  }
}

export function registerFourDLspProviders(
  monaco: typeof Monaco,
  getClient: () => LspClient | null,
  options?: { openExternalUrl?: (url: string) => Promise<void> }
): { dispose: () => void; refresh: () => void } {
  const semanticTokensChanged = new monaco.Emitter<void>()
  const disposables: Monaco.IDisposable[] = []
  const hoverCommands = createMonacoHoverCommandRegistry(monaco, getClient, options)
  disposables.push({ dispose: () => hoverCommands.dispose() })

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
    })
  )

  disposables.push(
    monaco.languages.registerCompletionItemProvider(FOUR_D_LANGUAGE_ID, {
      triggerCharacters: ['.', '$', ':'],
      provideCompletionItems: async (model, position, context) => {
        const client = getClient()
        if (!client) return { suggestions: [] }
        const path = modelPath(model)
        try {
          const result = await client.completion(
            { scheme: 'file', path },
            position.lineNumber - 1,
            position.column - 1,
            {
              triggerKind: context.triggerKind,
              triggerCharacter: context.triggerCharacter,
            }
          )
          if (!result) return { suggestions: [] }
          return mapCompletionResult(result, monaco, defaultReplaceRange(model, position))
        } catch {
          return { suggestions: [] }
        }
      },
    })
  )

  disposables.push(
    monaco.languages.registerHoverProvider(FOUR_D_LANGUAGE_ID, {
      provideHover: async (model, position) => {
        const client = getClient()
        if (!client) return null
        const path = modelPath(model)
        const result = await client.hover(
          { scheme: 'file', path },
          position.lineNumber - 1,
          position.column - 1
        )
        const hover = mapHoverResult(result)
        if (hover?.contents) {
          const commandIds = hover.contents.flatMap((entry) =>
            typeof entry === 'string' ? [] : extractCommandIdsFromMarkdown(entry.value)
          )
          hoverCommands.ensureRegistered(commandIds)
        }
        return hover
      },
    })
  )

  disposables.push(
    monaco.languages.registerSignatureHelpProvider(FOUR_D_LANGUAGE_ID, {
      signatureHelpTriggerCharacters: ['(', ','],
      provideSignatureHelp: async (model, position) => {
        const client = getClient()
        if (!client) return null
        const path = modelPath(model)
        try {
          const result = await client.signatureHelp(
            { scheme: 'file', path },
            position.lineNumber - 1,
            position.column - 1
          )
          const value = mapSignatureHelpResult(result)
          if (!value) return null
          return { value, dispose: () => {} }
        } catch {
          return null
        }
      },
    })
  )

  disposables.push(
    monaco.languages.registerDefinitionProvider(FOUR_D_LANGUAGE_ID, {
      provideDefinition: async (model, position) => {
        const client = getClient()
        if (!client) return null
        const path = modelPath(model)
        let result: unknown
        try {
          result = await client.definition(
            { scheme: 'file', path },
            position.lineNumber - 1,
            position.column - 1
          )
        } catch {
          return null
        }
        const mapped = mapDefinitionResult(result, monaco)
        if (!mapped) return null

        const locations = Array.isArray(mapped) ? mapped : [mapped]
        // Split-pane models use `file://path#groupId`. LSP returns `file://path`.
        // Monaco only jumps if Location.uri matches the current model URI.
        const sameFile: typeof locations = []
        let external: (typeof locations)[number] | undefined
        for (const location of locations) {
          if (isSameDefinitionFile(location.uri.toString(), path)) {
            sameFile.push({ uri: model.uri, range: location.range })
          } else if (!external) {
            external = location
          }
        }
        if (external) {
          const target = external.range
          dispatchGotoLocation(
            uriToPath(external.uri.toString()),
            target.startLineNumber,
            target.startColumn
          )
          return null
        }
        if (sameFile.length === 0) return null
        return sameFile.length === 1 ? sameFile[0] : sameFile
      },
    })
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
