/** LSP SymbolKind (https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#symbolKind) */
export const LspSymbolKind = {
  File: 1,
  Module: 2,
  Namespace: 3,
  Package: 4,
  Class: 5,
  Method: 6,
  Property: 7,
  Field: 8,
  Constructor: 9,
  Enum: 10,
  Interface: 11,
  Function: 12,
  Variable: 13,
  Constant: 14,
  String: 15,
  Number: 16,
  Boolean: 17,
  Array: 18,
  Object: 19,
  Key: 20,
  Null: 21,
  EnumMember: 22,
  Struct: 23,
  Event: 24,
  Operator: 25,
  TypeParameter: 26,
} as const

export type LspSymbolKindValue = (typeof LspSymbolKind)[keyof typeof LspSymbolKind]

export type LspPosition = { line: number; character: number }
export type LspRange = { start: LspPosition; end: LspPosition }

/** Hierarchical document symbol (LSP 3.17). */
export type LspDocumentSymbol = {
  name: string
  detail?: string
  kind: LspSymbolKindValue
  range: LspRange
  selectionRange: LspRange
  children?: LspDocumentSymbol[]
}

/** Flat SymbolInformation (legacy LSP response). */
export type LspSymbolInformation = {
  name: string
  kind: LspSymbolKindValue
  location: { uri: string; range: LspRange }
  containerName?: string
}

export type OutlineSymbol = {
  name: string
  detail?: string
  kind: LspSymbolKindValue
  /** 1-based line for editor reveal. */
  line: number
  /** 1-based column for editor reveal. */
  column: number
  children: OutlineSymbol[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value != null
}

function isLspRange(value: unknown): value is LspRange {
  if (!isRecord(value)) return false
  const start = value.start
  const end = value.end
  return (
    isRecord(start) &&
    typeof start.line === 'number' &&
    typeof start.character === 'number' &&
    isRecord(end) &&
    typeof end.line === 'number' &&
    typeof end.character === 'number'
  )
}

function fromDocumentSymbol(raw: unknown): OutlineSymbol | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || typeof raw.kind !== 'number') return null
  const selection = isLspRange(raw.selectionRange)
    ? raw.selectionRange
    : isLspRange(raw.range)
      ? raw.range
      : null
  if (!selection) return null
  const childrenRaw = Array.isArray(raw.children) ? raw.children : []
  const children = childrenRaw
    .map(fromDocumentSymbol)
    .filter((child): child is OutlineSymbol => child != null)
  return {
    name: raw.name,
    detail: typeof raw.detail === 'string' ? raw.detail : undefined,
    kind: raw.kind as LspSymbolKindValue,
    line: selection.start.line + 1,
    column: selection.start.character + 1,
    children,
  }
}

function fromSymbolInformation(raw: unknown): OutlineSymbol | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || typeof raw.kind !== 'number') return null
  const location = raw.location
  if (!isRecord(location) || !isLspRange(location.range)) return null
  return {
    name: raw.name,
    kind: raw.kind as LspSymbolKindValue,
    line: location.range.start.line + 1,
    column: location.range.start.character + 1,
    children: [],
  }
}

/** Normalize LSP documentSymbol result (hierarchical or flat) into an outline tree. */
export function normalizeDocumentSymbols(result: unknown): OutlineSymbol[] {
  if (!Array.isArray(result) || result.length === 0) return []
  const first = result[0]
  if (isRecord(first) && (isLspRange(first.range) || isLspRange(first.selectionRange))) {
    return result.map(fromDocumentSymbol).filter((s): s is OutlineSymbol => s != null)
  }
  if (isRecord(first) && isRecord(first.location)) {
    return result.map(fromSymbolInformation).filter((s): s is OutlineSymbol => s != null)
  }
  return []
}
