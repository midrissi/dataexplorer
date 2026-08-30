import { LspSymbolKind, type LspSymbolKindValue, type OutlineSymbol } from '@4d/ide-protocol'
import { loader } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'

function pathMatchesModel(model: Monaco.editor.ITextModel, filePath: string): boolean {
  const uriPath = decodeURIComponent(model.uri.path)
  if (uriPath === filePath) return true
  const withoutFragment = model.uri.toString().split('#')[0] ?? ''
  return (
    withoutFragment === `file://${filePath}` ||
    withoutFragment.endsWith(filePath) ||
    uriPath.endsWith(filePath)
  )
}

function mapMonacoSymbol(symbol: Monaco.languages.DocumentSymbol): OutlineSymbol {
  const children = (symbol.children ?? []).map(mapMonacoSymbol)
  return {
    name: symbol.name,
    detail: symbol.detail || undefined,
    kind: (symbol.kind as LspSymbolKindValue) || LspSymbolKind.Variable,
    line: symbol.selectionRange?.startLineNumber ?? symbol.range.startLineNumber,
    column: symbol.selectionRange?.startColumn ?? symbol.range.startColumn,
    children,
  }
}

function ensureJsonDocumentSymbols(monaco: typeof Monaco): void {
  try {
    const defaults = monaco.json.jsonDefaults
    defaults.setModeConfiguration({
      ...defaults.modeConfiguration,
      documentSymbols: true,
      completionItems: true,
      hovers: true,
      diagnostics: true,
    })
  } catch {
    /* language contribution may not be loaded yet */
  }
}

const NONE_TOKEN: Monaco.CancellationToken = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
}

/**
 * Query Monaco’s registered document-symbol providers (JSON/HTML/TS/CSS workers).
 * Returns null when Monaco is unavailable or no provider/model matches.
 */
export async function queryMonacoDocumentSymbols(
  filePath: string
): Promise<OutlineSymbol[] | null> {
  if (typeof window === 'undefined') return null
  try {
    const monaco = await loader.init()
    ensureJsonDocumentSymbols(monaco)
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })

    const models = monaco.editor
      .getModels()
      .filter((model: Monaco.editor.ITextModel) => pathMatchesModel(model, filePath))
    const model = models[0]
    if (!model) return null

    const { StandaloneServices } = await import(
      'monaco-editor/esm/vs/editor/standalone/browser/standaloneServices.js'
    )
    const { ILanguageFeaturesService } = await import(
      'monaco-editor/esm/vs/editor/common/services/languageFeatures.js'
    )

    const features = StandaloneServices.get(ILanguageFeaturesService) as {
      documentSymbolProvider: {
        ordered: (model: Monaco.editor.ITextModel) => Monaco.languages.DocumentSymbolProvider[]
      }
    }
    const providers = features.documentSymbolProvider.ordered(model)
    for (const provider of providers) {
      const result = await provider.provideDocumentSymbols(model, NONE_TOKEN)
      if (result && result.length > 0) {
        return result.map(mapMonacoSymbol)
      }
    }
    return null
  } catch {
    return null
  }
}
