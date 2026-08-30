/** Lightweight structural JSON outline (VS Code–compatible array indices + property details). */

import { LspSymbolKind, type OutlineSymbol } from '@4d/ide-protocol'

const MAX_SYMBOLS = 400
const MAX_DETAIL = 48

type ScanPos = { line: number; column: number }

class JsonOutlineScanner {
  offset = 0
  line = 1
  column = 1
  symbolCount = 0

  constructor(readonly text: string) {}

  pos(): ScanPos {
    return { line: this.line, column: this.column }
  }

  eof(): boolean {
    return this.offset >= this.text.length
  }

  peek(): string {
    return this.text[this.offset] ?? ''
  }

  advance(): string {
    const ch = this.text[this.offset] ?? ''
    this.offset += 1
    if (ch === '\n') {
      this.line += 1
      this.column = 1
    } else if (ch) {
      this.column += 1
    }
    return ch
  }

  skipWs(): void {
    while (!this.eof()) {
      const ch = this.peek()
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        this.advance()
        continue
      }
      break
    }
  }

  match(expected: string): boolean {
    this.skipWs()
    if (this.peek() !== expected) return false
    this.advance()
    return true
  }

  expect(expected: string): boolean {
    return this.match(expected)
  }
}

function truncateDetail(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length <= MAX_DETAIL) return trimmed
  return `${trimmed.slice(0, MAX_DETAIL - 1)}…`
}

function readString(scanner: JsonOutlineScanner): string | null {
  if (scanner.peek() !== '"') return null
  scanner.advance()
  let out = ''
  while (!scanner.eof()) {
    const ch = scanner.advance()
    if (ch === '"') return out
    if (ch === '\\') {
      const next = scanner.advance()
      if (!next) return null
      if (next === 'u') {
        const hex = scanner.text.slice(scanner.offset, scanner.offset + 4)
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null
        out += String.fromCharCode(Number.parseInt(hex, 16))
        scanner.offset += 4
        scanner.column += 4
        continue
      }
      const escapes: Record<string, string> = {
        '"': '"',
        '\\': '\\',
        '/': '/',
        b: '\b',
        f: '\f',
        n: '\n',
        r: '\r',
        t: '\t',
      }
      out += escapes[next] ?? next
      continue
    }
    out += ch
  }
  return null
}

function readLiteralOrNumber(scanner: JsonOutlineScanner): string | null {
  scanner.skipWs()
  const start = scanner.offset
  const ch = scanner.peek()
  if (ch === '-' || (ch >= '0' && ch <= '9')) {
    scanner.advance()
    while (!scanner.eof() && /[0-9.eE+-]/.test(scanner.peek())) scanner.advance()
    return scanner.text.slice(start, scanner.offset)
  }
  if (scanner.text.startsWith('true', scanner.offset)) {
    scanner.offset += 4
    scanner.column += 4
    return 'true'
  }
  if (scanner.text.startsWith('false', scanner.offset)) {
    scanner.offset += 5
    scanner.column += 5
    return 'false'
  }
  if (scanner.text.startsWith('null', scanner.offset)) {
    scanner.offset += 4
    scanner.column += 4
    return 'null'
  }
  return null
}

type ParsedNode = {
  /** Present for object / array values. */
  symbol: OutlineSymbol | null
  /** Primitive detail for parent property / array element. */
  detail?: string
  isArray?: boolean
  isObject?: boolean
}

function parseValue(scanner: JsonOutlineScanner): ParsedNode | null {
  scanner.skipWs()
  const ch = scanner.peek()
  if (ch === '{') return parseObject(scanner)
  if (ch === '[') return parseArray(scanner)
  if (ch === '"') {
    const value = readString(scanner)
    if (value == null) return null
    return { symbol: null, detail: truncateDetail(value) }
  }
  const lit = readLiteralOrNumber(scanner)
  if (lit != null) return { symbol: null, detail: truncateDetail(lit) }
  return null
}

function parseObject(scanner: JsonOutlineScanner): ParsedNode | null {
  const start = scanner.pos()
  if (!scanner.expect('{')) return null
  const children: OutlineSymbol[] = []

  scanner.skipWs()
  if (scanner.match('}')) {
    return {
      symbol: {
        name: '{}',
        kind: LspSymbolKind.Object,
        line: start.line,
        column: start.column,
        children,
      },
      isObject: true,
      detail: '{}',
    }
  }

  while (!scanner.eof() && scanner.symbolCount < MAX_SYMBOLS) {
    scanner.skipWs()
    const keyPos = scanner.pos()
    const key = readString(scanner)
    if (key == null) break
    if (!scanner.expect(':')) break
    const value = parseValue(scanner)
    if (!value) break

    scanner.symbolCount += 1
    if (value.symbol) {
      children.push({
        name: key,
        kind: value.isArray ? LspSymbolKind.Array : LspSymbolKind.Object,
        line: keyPos.line,
        column: keyPos.column + 1,
        children: value.symbol.children,
      })
    } else {
      children.push({
        name: key,
        detail: value.detail,
        kind: LspSymbolKind.String,
        line: keyPos.line,
        column: keyPos.column + 1,
        children: [],
      })
    }

    scanner.skipWs()
    if (scanner.match('}')) break
    if (!scanner.match(',')) break
  }

  return {
    symbol: {
      name: '{}',
      kind: LspSymbolKind.Object,
      line: start.line,
      column: start.column,
      children,
    },
    isObject: true,
    detail: '{…}',
  }
}

function parseArray(scanner: JsonOutlineScanner): ParsedNode | null {
  const start = scanner.pos()
  if (!scanner.expect('[')) return null
  const children: OutlineSymbol[] = []
  let index = 0

  scanner.skipWs()
  if (scanner.match(']')) {
    return {
      symbol: {
        name: '[]',
        kind: LspSymbolKind.Array,
        line: start.line,
        column: start.column,
        children,
      },
      isArray: true,
      detail: '[]',
    }
  }

  while (!scanner.eof() && scanner.symbolCount < MAX_SYMBOLS) {
    scanner.skipWs()
    const itemPos = scanner.pos()
    const value = parseValue(scanner)
    if (!value) break

    scanner.symbolCount += 1
    const name = String(index)
    if (value.symbol) {
      children.push({
        name,
        kind: value.isArray ? LspSymbolKind.Array : LspSymbolKind.Object,
        line: itemPos.line,
        column: itemPos.column,
        children: value.symbol.children,
      })
    } else {
      children.push({
        name,
        detail: value.detail,
        kind: LspSymbolKind.String,
        line: itemPos.line,
        column: itemPos.column,
        children: [],
      })
    }
    index += 1

    scanner.skipWs()
    if (scanner.match(']')) break
    if (!scanner.match(',')) break
  }

  return {
    symbol: {
      name: '[]',
      kind: LspSymbolKind.Array,
      line: start.line,
      column: start.column,
      children,
    },
    isArray: true,
    detail: '[…]',
  }
}

/** VS Code–style JSON outline: root array → `0`/`1`/… objects with property children. */
export function parseJsonDocumentOutline(content: string): OutlineSymbol[] {
  const scanner = new JsonOutlineScanner(content)
  const parsed = parseValue(scanner)
  if (!parsed?.symbol) return []
  // Unwrap root container so the outline starts with object keys or array indices.
  return parsed.symbol.children
}
