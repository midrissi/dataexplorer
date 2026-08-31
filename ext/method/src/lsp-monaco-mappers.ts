import type * as Monaco from 'monaco-editor'

interface LspRange {
  start: { line: number; character: number }
  end: { line: number; character: number }
}

interface LspTextEdit {
  range?: LspRange
  insert?: LspRange
  replace?: LspRange
  newText: string
}

interface LspCompletionItem {
  label: string | { label: string; detail?: string }
  kind?: number
  detail?: string
  documentation?: string | { kind: string; value: string }
  sortText?: string
  filterText?: string
  insertText?: string
  insertTextFormat?: number
  textEdit?: LspTextEdit
}

interface LspCompletionList {
  items?: LspCompletionItem[]
  isIncomplete?: boolean
}

interface LspLocation {
  uri: string
  range: LspRange
}

interface LspLocationLink {
  originSelectionRange?: LspRange
  targetUri: string
  targetRange: LspRange
  targetSelectionRange?: LspRange
}

interface LspHover {
  contents:
    | string
    | { kind: string; value: string }
    | Array<string | { kind: string; value: string }>
  range?: LspRange
}

const COMMAND_URI_PREFIX = 'command:'

export function parseMarkdownCommandUri(href: string): { command: string; args: unknown[] } | null {
  if (!href.startsWith(COMMAND_URI_PREFIX)) return null
  const rest = href.slice(COMMAND_URI_PREFIX.length)
  const queryIndex = rest.indexOf('?')
  const command = decodeURIComponent(queryIndex >= 0 ? rest.slice(0, queryIndex) : rest)
  if (!command) return null

  let args: unknown[] = []
  if (queryIndex >= 0) {
    try {
      const parsed = JSON.parse(decodeURIComponent(rest.slice(queryIndex + 1)))
      args = Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      args = []
    }
  }
  return { command, args }
}

export function extractCommandIdsFromMarkdown(markdown: string): string[] {
  const ids = new Set<string>()
  const pattern = /\]\((command:[^)]+)\)/g
  for (const match of markdown.matchAll(pattern)) {
    const uri = match[1]
    if (!uri) continue
    const parsed = parseMarkdownCommandUri(uri)
    if (parsed) ids.add(parsed.command)
  }
  return [...ids]
}

function hoverMarkdownValue(entry: string | { kind: string; value: string }): string | null {
  if (typeof entry === 'string') return entry
  if (entry && typeof entry === 'object' && 'value' in entry) return String(entry.value)
  return null
}

function mapHoverMarkdown(value: string): {
  value: string
  isTrusted: true | { enabledCommands: string[] }
} {
  const commandIds = extractCommandIdsFromMarkdown(value)
  return {
    value,
    isTrusted: commandIds.length > 0 ? { enabledCommands: commandIds } : true,
  }
}

export function uriToPath(uri: string): string {
  let path = uri
  if (path.startsWith('file://')) {
    path = path.slice('file://'.length)
    try {
      path = decodeURIComponent(path)
    } catch {
      /* keep raw */
    }
  }
  const hash = path.indexOf('#')
  if (hash >= 0) path = path.slice(0, hash)
  return path
}

/** True when an LSP/Monaco URI refers to the same file as the editor model path. */
export function isSameDefinitionFile(targetUri: string, modelPath: string): boolean {
  return uriToPath(targetUri) === uriToPath(modelPath)
}

export function mapLspRange(range: LspRange): Monaco.IRange {
  return {
    startLineNumber: range.start.line + 1,
    startColumn: range.start.character + 1,
    endLineNumber: range.end.line + 1,
    endColumn: range.end.character + 1,
  }
}

function mapCompletionKind(
  kind: number | undefined,
  monaco: typeof Monaco
): Monaco.languages.CompletionItemKind {
  const table: Record<number, Monaco.languages.CompletionItemKind> = {
    1: monaco.languages.CompletionItemKind.Text,
    2: monaco.languages.CompletionItemKind.Method,
    3: monaco.languages.CompletionItemKind.Function,
    4: monaco.languages.CompletionItemKind.Constructor,
    5: monaco.languages.CompletionItemKind.Field,
    6: monaco.languages.CompletionItemKind.Variable,
    7: monaco.languages.CompletionItemKind.Class,
    8: monaco.languages.CompletionItemKind.Interface,
    9: monaco.languages.CompletionItemKind.Module,
    10: monaco.languages.CompletionItemKind.Property,
    11: monaco.languages.CompletionItemKind.Unit,
    12: monaco.languages.CompletionItemKind.Value,
    13: monaco.languages.CompletionItemKind.Enum,
    14: monaco.languages.CompletionItemKind.Keyword,
    15: monaco.languages.CompletionItemKind.Snippet,
    16: monaco.languages.CompletionItemKind.Color,
    17: monaco.languages.CompletionItemKind.File,
    18: monaco.languages.CompletionItemKind.Reference,
    19: monaco.languages.CompletionItemKind.Folder,
    20: monaco.languages.CompletionItemKind.EnumMember,
    21: monaco.languages.CompletionItemKind.Constant,
    22: monaco.languages.CompletionItemKind.Struct,
    23: monaco.languages.CompletionItemKind.Event,
    24: monaco.languages.CompletionItemKind.Operator,
    25: monaco.languages.CompletionItemKind.TypeParameter,
  }
  return kind != null && table[kind] != null
    ? table[kind]
    : monaco.languages.CompletionItemKind.Text
}

function mapDocumentation(
  documentation: LspCompletionItem['documentation']
): string | { value: string } | undefined {
  if (documentation == null) return undefined
  if (typeof documentation === 'string') return documentation
  return { value: documentation.value }
}

export function mapCompletionResult(
  result: unknown,
  monaco: typeof Monaco,
  defaultRange: Monaco.IRange
): Monaco.languages.CompletionList {
  const items = normalizeCompletionItems(result)
  return {
    suggestions: items.map((item) => mapCompletionItem(item, monaco, defaultRange)),
    incomplete: Array.isArray(result)
      ? false
      : Boolean((result as LspCompletionList)?.isIncomplete),
  }
}

function normalizeCompletionItems(result: unknown): LspCompletionItem[] {
  if (Array.isArray(result)) return result as LspCompletionItem[]
  if (result && typeof result === 'object' && Array.isArray((result as LspCompletionList).items)) {
    return (result as LspCompletionList).items ?? []
  }
  return []
}

function mapCompletionTextEdit(
  textEdit: LspTextEdit,
  defaultRange: Monaco.IRange
): {
  range: Monaco.IRange | { insert: Monaco.IRange; replace: Monaco.IRange }
  insertText: string
} {
  const insertText = textEdit.newText
  if (textEdit.insert && textEdit.replace) {
    return {
      range: {
        insert: mapLspRange(textEdit.insert),
        replace: mapLspRange(textEdit.replace),
      },
      insertText,
    }
  }
  if (textEdit.range) {
    return { range: mapLspRange(textEdit.range), insertText }
  }
  return { range: defaultRange, insertText }
}

function mapCompletionItem(
  item: LspCompletionItem,
  monaco: typeof Monaco,
  defaultRange: Monaco.IRange
): Monaco.languages.CompletionItem {
  const label = typeof item.label === 'string' ? item.label : item.label.label
  const mappedEdit = item.textEdit
    ? mapCompletionTextEdit(item.textEdit, defaultRange)
    : { range: defaultRange, insertText: item.insertText ?? label }

  const suggestion: Monaco.languages.CompletionItem = {
    label,
    kind: mapCompletionKind(item.kind, monaco),
    detail: item.detail,
    documentation: mapDocumentation(item.documentation),
    insertText: mappedEdit.insertText,
    range: mappedEdit.range,
    sortText: item.sortText,
    filterText: item.filterText || label,
  }

  if (item.insertTextFormat === 2) {
    suggestion.insertTextRules = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
  }

  return suggestion
}

export function mapHoverResult(result: unknown): Monaco.languages.Hover | null {
  if (!result || typeof result !== 'object') return null
  const hover = result as LspHover
  const contents = Array.isArray(hover.contents) ? hover.contents : [hover.contents]
  const mapped = contents
    .map((entry) => {
      const value = hoverMarkdownValue(entry)
      return value ? mapHoverMarkdown(value) : null
    })
    .filter(
      (entry): entry is { value: string; isTrusted: true | { enabledCommands: string[] } } =>
        entry != null
    )

  if (mapped.length === 0) return null
  return {
    contents: mapped,
    range: hover.range ? mapLspRange(hover.range) : undefined,
  }
}

export function mapDefinitionResult(
  result: unknown,
  monaco: typeof Monaco
): Monaco.languages.Location | Monaco.languages.Location[] | null {
  if (!result) return null

  if (Array.isArray(result)) {
    const mapped = result
      .map((entry) => mapDefinitionEntry(entry, monaco))
      .filter((entry): entry is Monaco.languages.Location => entry != null)
    return mapped.length > 0 ? mapped : null
  }

  return mapDefinitionEntry(result, monaco)
}

function mapDefinitionEntry(
  entry: unknown,
  monaco: typeof Monaco
): Monaco.languages.Location | null {
  if (!entry || typeof entry !== 'object') return null

  if ('targetUri' in entry) {
    const link = entry as LspLocationLink
    const range = link.targetSelectionRange ?? link.targetRange
    return {
      uri: monaco.Uri.parse(link.targetUri),
      range: mapLspRange(range),
    }
  }

  const location = entry as LspLocation
  if (!location.uri || !location.range) return null
  return {
    uri: monaco.Uri.parse(location.uri),
    range: mapLspRange(location.range),
  }
}

export function dispatchGotoLocation(path: string, line: number, column: number): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('ide-goto-location', {
      detail: { path, line, column },
    })
  )
}

export function mapSignatureHelpResult(result: unknown): Monaco.languages.SignatureHelp | null {
  if (!result || typeof result !== 'object') return null
  const help = result as {
    signatures?: Array<{
      label: string
      documentation?: string | { value: string }
      parameters?: Array<{
        label: string | [number, number]
        documentation?: string | { value: string }
      }>
    }>
    activeSignature?: number
    activeParameter?: number
  }
  if (!help.signatures?.length) return null
  return {
    signatures: help.signatures.map((signature) => ({
      label: signature.label,
      documentation:
        typeof signature.documentation === 'string'
          ? signature.documentation
          : signature.documentation?.value,
      parameters:
        signature.parameters?.map((parameter) => ({
          label: parameter.label,
          documentation:
            typeof parameter.documentation === 'string'
              ? parameter.documentation
              : parameter.documentation?.value,
        })) ?? [],
    })),
    activeSignature: help.activeSignature ?? 0,
    activeParameter: help.activeParameter ?? 0,
  }
}
