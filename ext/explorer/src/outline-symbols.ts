import type { EditorDocument } from '@4d/ide-extension-api'
import { inferLanguageId } from '@4d/ide-project'
import {
  LspClient,
  LspSymbolKind,
  type LspSymbolKindValue,
  type OutlineSymbol,
} from '@4d/ide-protocol'
import { tryGetExplorerContext } from './explorer-runtime'
import { parseJsonDocumentOutline } from './json-outline'

export type { OutlineSymbol }

const FOUR_D_LANGS = new Set(['4d', '4dm'])

/** Resolve language for outline heuristics (languageId, then path extension). */
export function resolveOutlineLanguage(languageId: string, path?: string): string {
  const id = languageId.trim().toLowerCase()
  if (id && id !== 'plaintext' && id !== 'text') return id === '4dm' ? '4d' : id
  if (path) {
    const inferred = inferLanguageId(path)
    return inferred === '4dm' ? '4d' : inferred
  }
  return id || 'plaintext'
}

/** Lightweight heuristics when LSP has no / incomplete document symbols. */
export function parseOutlineHeuristics(
  content: string,
  languageId: string,
  path?: string
): OutlineSymbol[] {
  const lang = resolveOutlineLanguage(languageId, path)
  const lines = content.split(/\r?\n/)
  switch (lang) {
    case '4d':
      return parse4dOutline(lines)
    case 'json':
    case 'jsonc':
      return parseJsonOutline(content)
    case 'markdown':
      return parseMarkdownOutline(lines)
    case 'html':
    case 'xml':
      return parseHtmlOutline(lines)
    case 'css':
    case 'scss':
    case 'less':
      return parseCssOutline(lines)
    case 'yaml':
      return parseYamlOutline(lines)
    default:
      return parseGenericOutline(lines)
  }
}

const FOUR_D_PREFIX = String.raw`(?:(?:shared|singleton|exposed|local)\s+)*`

function parse4dOutline(lines: string[]): OutlineSymbol[] {
  const root: OutlineSymbol[] = []
  let currentClass: OutlineSymbol | null = null
  let currentMember: OutlineSymbol | null = null
  let fileLevelCount = 0
  const MAX_FILE_LEVEL = 200

  const pushLocal = (symbol: OutlineSymbol) => {
    if (currentMember) {
      currentMember.children.push(symbol)
      return
    }
    if (currentClass) {
      currentClass.children.push(symbol)
      return
    }
    if (fileLevelCount >= MAX_FILE_LEVEL) return
    fileLevelCount += 1
    root.push(symbol)
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('//')) continue
    if (trimmed.startsWith('/*') || trimmed.startsWith('*')) continue

    const propMatch = /^property\s+(\w+)\b/i.exec(trimmed)
    if (propMatch?.[1]) {
      const symbol: OutlineSymbol = {
        name: propMatch[1],
        detail: propertyTypeDetail(trimmed),
        kind: LspSymbolKind.Property,
        line: i + 1,
        column: Math.max(1, line.indexOf(propMatch[1]) + 1),
        children: [],
      }
      if (currentClass) currentClass.children.push(symbol)
      else root.push(symbol)
      continue
    }

    const extendsMatch = new RegExp(`^${FOUR_D_PREFIX}Class\\s+extends\\s+(\\S+)`, 'i').exec(
      trimmed
    )
    if (extendsMatch) {
      currentClass = {
        name: `Class extends ${extendsMatch[1]}`,
        kind: LspSymbolKind.Class,
        line: i + 1,
        column: 1,
        children: [],
      }
      currentMember = null
      root.push(currentClass)
      continue
    }

    const ctorMatch = new RegExp(`^${FOUR_D_PREFIX}Class\\s+constructor\\b`, 'i').exec(trimmed)
    if (ctorMatch) {
      const symbol: OutlineSymbol = {
        name: 'Constructor',
        kind: LspSymbolKind.Constructor,
        line: i + 1,
        column: 1,
        children: [],
      }
      currentMember = symbol
      if (currentClass) currentClass.children.push(symbol)
      else root.push(symbol)
      continue
    }

    const fnMatch = new RegExp(
      `^${FOUR_D_PREFIX}Function\\s+((?:get|set)\\s+[^(\\s]+|[^(\\s]+)\\s*(?:\\(|:|$)`,
      'i'
    ).exec(trimmed)
    if (fnMatch?.[1]) {
      const name = fnMatch[1].trim()
      const symbol: OutlineSymbol = {
        name,
        kind: /constructor/i.test(name) ? LspSymbolKind.Constructor : LspSymbolKind.Method,
        line: i + 1,
        column: 1,
        children: [],
      }
      currentMember = symbol
      if (currentClass) currentClass.children.push(symbol)
      else root.push(symbol)
      continue
    }

    // Method / class locals: var, ARRAY …, classic C_* declarations.
    const varMatch = /^var\s+(.+)$/i.exec(trimmed)
    if (varMatch?.[1]) {
      const typeDetail = propertyTypeDetail(trimmed)
      for (const name of extract4dVarNames(varMatch[1])) {
        pushLocal({
          name,
          detail: typeDetail,
          kind: is4dParameterName(name) ? LspSymbolKind.Field : LspSymbolKind.Variable,
          line: i + 1,
          column: Math.max(1, line.toLowerCase().indexOf(name.toLowerCase()) + 1),
          children: [],
        })
      }
      continue
    }

    const arrayMatch = /^ARRAY\s+(\w+)\s*\(\s*(\$?[\w]+)\s*(?:;|,|\))/i.exec(trimmed)
    if (arrayMatch?.[1] && arrayMatch[2]) {
      pushLocal({
        name: arrayMatch[2],
        detail: `ARRAY ${arrayMatch[1]}`,
        kind: LspSymbolKind.Array,
        line: i + 1,
        column: Math.max(1, line.indexOf(arrayMatch[2]) + 1),
        children: [],
      })
      continue
    }

    const classicMatch = /^C_([A-Z0-9_]+)\s*\(([^)]*)\)/i.exec(trimmed)
    if (classicMatch?.[2]) {
      for (const name of extract4dVarNames(classicMatch[2])) {
        pushLocal({
          name,
          detail: classicMatch[1]?.toUpperCase(),
          kind: is4dParameterName(name) ? LspSymbolKind.Field : LspSymbolKind.Variable,
          line: i + 1,
          column: Math.max(1, line.indexOf(name) + 1),
          children: [],
        })
      }
    }
  }

  return root
}

function is4dParameterName(name: string): boolean {
  return /^\$\d+$/.test(name)
}

function propertyTypeDetail(trimmed: string): string | undefined {
  const match = /:\s*(.+)$/.exec(trimmed)
  return match?.[1]?.trim() || undefined
}

/** Parse `var $a; $b : Object` / `$runner; $flow` names. */
function extract4dVarNames(segment: string): string[] {
  const beforeType = segment.split(':')[0] ?? segment
  const names: string[] = []
  for (const part of beforeType.split(/[;,]/)) {
    const token = part.trim()
    if (!token) continue
    const match = /^(\$?[\w]+)/.exec(token)
    if (match?.[1]) names.push(match[1])
  }
  return names
}

function parseJsonOutline(content: string): OutlineSymbol[] {
  return parseJsonDocumentOutline(content)
}

function parseMarkdownOutline(lines: string[]): OutlineSymbol[] {
  const root: OutlineSymbol[] = []
  const stack: Array<{ level: number; symbol: OutlineSymbol }> = []

  for (let i = 0; i < lines.length; i++) {
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i] ?? '')
    if (!match?.[1] || !match[2]) continue
    const level = match[1].length
    const name = match[2].replace(/#+\s*$/, '').trim()
    if (!name) continue
    const symbol: OutlineSymbol = {
      name,
      kind: LspSymbolKind.String,
      detail: `H${level}`,
      line: i + 1,
      column: 1,
      children: [],
    }
    while (stack.length > 0 && (stack[stack.length - 1]?.level ?? 0) >= level) {
      stack.pop()
    }
    const parent = stack[stack.length - 1]
    if (parent) parent.symbol.children.push(symbol)
    else root.push(symbol)
    stack.push({ level, symbol })
  }
  return root
}

function parseHtmlOutline(lines: string[]): OutlineSymbol[] {
  const symbols: OutlineSymbol[] = []
  const headingRe = /<(h[1-6])\b[^>]*>(.*?)<\/\1>/i
  const idRe = /<(?<tag>[\w-]+)([^>]*\sid\s*=\s*["']([^"']+)["'][^>]*)>/i
  const landmarkRe = /<(?<tag>main|nav|header|footer|section|article|aside)\b([^>]*)>/i

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const heading = headingRe.exec(line)
    if (heading?.[1] && heading[2]) {
      const text = heading[2].replace(/<[^>]+>/g, '').trim()
      if (text) {
        symbols.push({
          name: text,
          detail: heading[1].toLowerCase(),
          kind: LspSymbolKind.String,
          line: i + 1,
          column: 1,
          children: [],
        })
        continue
      }
    }
    const withId = idRe.exec(line)
    if (withId?.[1] && withId[3]) {
      symbols.push({
        name: `#${withId[3]}`,
        detail: withId[1].toLowerCase(),
        kind: LspSymbolKind.Key,
        line: i + 1,
        column: Math.max(1, line.indexOf(withId[3])),
        children: [],
      })
      continue
    }
    const landmark = landmarkRe.exec(line)
    if (landmark?.groups?.tag) {
      const tag = landmark.groups.tag.toLowerCase()
      symbols.push({
        name: `<${tag}>`,
        kind: LspSymbolKind.Module,
        line: i + 1,
        column: 1,
        children: [],
      })
    }
  }
  return symbols.slice(0, 120)
}

function parseCssOutline(lines: string[]): OutlineSymbol[] {
  const symbols: OutlineSymbol[] = []
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim()
    if (
      !trimmed ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('//')
    ) {
      continue
    }
    if (trimmed.startsWith('@')) {
      const at = /^@([\w-]+)([^{;]*)/.exec(trimmed)
      if (at?.[1]) {
        symbols.push({
          name: `@${at[1]}${(at[2] ?? '').trim() ? ` ${(at[2] ?? '').trim()}` : ''}`.slice(0, 60),
          kind: LspSymbolKind.Namespace,
          line: i + 1,
          column: 1,
          children: [],
        })
      }
      continue
    }
    if (trimmed.includes('{') || (i + 1 < lines.length && (lines[i + 1] ?? '').trim() === '{')) {
      const selector = trimmed.replace(/\s*\{.*$/, '').trim()
      if (selector && !selector.endsWith(';') && !/^[{}]$/.test(selector)) {
        symbols.push({
          name: selector.slice(0, 80),
          kind: LspSymbolKind.Key,
          line: i + 1,
          column: 1,
          children: [],
        })
      }
    }
  }
  return symbols.slice(0, 100)
}

function parseYamlOutline(lines: string[]): OutlineSymbol[] {
  const root: OutlineSymbol[] = []
  const stack: Array<{ indent: number; symbol: OutlineSymbol }> = []
  for (let i = 0; i < Math.min(lines.length, 400); i++) {
    const line = lines[i] ?? ''
    if (!line.trim() || line.trim().startsWith('#')) continue
    const match = /^(\s*)([\w.-]+)\s*:/.exec(line)
    if (!match?.[2]) continue
    const indent = match[1]?.length ?? 0
    const symbol: OutlineSymbol = {
      name: match[2],
      kind: LspSymbolKind.Property,
      line: i + 1,
      column: indent + 1,
      children: [],
    }
    while (stack.length > 0 && (stack[stack.length - 1]?.indent ?? 0) >= indent) {
      stack.pop()
    }
    const parent = stack[stack.length - 1]
    if (parent) parent.symbol.children.push(symbol)
    else root.push(symbol)
    stack.push({ indent, symbol })
  }
  return root
}

function parseGenericOutline(lines: string[]): OutlineSymbol[] {
  const symbols: OutlineSymbol[] = []
  const patterns: Array<{ re: RegExp; kind: LspSymbolKindValue }> = [
    { re: /^(?:export\s+)?(?:async\s+)?function\s+(\w+)/, kind: LspSymbolKind.Function },
    { re: /^(?:export\s+)?class\s+(\w+)/, kind: LspSymbolKind.Class },
    {
      re: /^(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\(/,
      kind: LspSymbolKind.Function,
    },
    { re: /^(?:export\s+)?interface\s+(\w+)/, kind: LspSymbolKind.Interface },
    { re: /^(?:export\s+)?type\s+(\w+)\s*=/, kind: LspSymbolKind.TypeParameter },
    { re: /^(?:export\s+)?enum\s+(\w+)/, kind: LspSymbolKind.Enum },
  ]
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim()
    for (const { re, kind } of patterns) {
      const match = re.exec(trimmed)
      if (match?.[1]) {
        symbols.push({ name: match[1], kind, line: i + 1, column: 1, children: [] })
        break
      }
    }
  }
  return symbols
}

function countSymbols(symbols: OutlineSymbol[]): number {
  let n = 0
  for (const symbol of symbols) {
    n += 1 + countSymbols(symbol.children)
  }
  return n
}

function countKind(symbols: OutlineSymbol[], kind: LspSymbolKindValue): number {
  let n = 0
  for (const symbol of symbols) {
    if (symbol.kind === kind) n += 1
    n += countKind(symbol.children, kind)
  }
  return n
}

export function outlineSymbolCount(symbols: OutlineSymbol[]): number {
  return countSymbols(symbols)
}

async function tryLspDocumentSymbols(
  document: EditorDocument,
  languageId: string
): Promise<OutlineSymbol[]> {
  const ctx = tryGetExplorerContext()
  const client = ctx?.lsp.getClientForLanguage(languageId)
  if (client instanceof LspClient) {
    try {
      return await client.documentSymbols(document.uri)
    } catch {
      return []
    }
  }
  if (client && typeof (client as { documentSymbols?: unknown }).documentSymbols === 'function') {
    try {
      return await (
        client as { documentSymbols: (uri: EditorDocument['uri']) => Promise<OutlineSymbol[]> }
      ).documentSymbols(document.uri)
    } catch {
      return []
    }
  }
  return []
}

/**
 * Prefer LSP / Monaco language workers when complete; for 4D fall back to heuristics
 * when LSP omits properties / nested locals that the local parser found.
 */
export async function resolveOutlineSymbols(
  document: EditorDocument | undefined
): Promise<{ symbols: OutlineSymbol[]; source: 'lsp' | 'heuristic' | 'local' | 'empty' }> {
  if (!document) return { symbols: [], source: 'empty' }
  const languageId = resolveOutlineLanguage(document.languageId || 'plaintext', document.uri.path)
  const heuristic = parseOutlineHeuristics(document.content, languageId, document.uri.path)

  const monacoLangs = new Set([
    'json',
    'jsonc',
    'html',
    'css',
    'scss',
    'less',
    'typescript',
    'javascript',
    'typescriptreact',
    'javascriptreact',
  ])
  if (monacoLangs.has(languageId)) {
    try {
      const { queryMonacoDocumentSymbols } = await import('@4d/ui/code-editor')
      const monacoSymbols = await queryMonacoDocumentSymbols(document.uri.path)
      if (monacoSymbols && monacoSymbols.length > 0) {
        return { symbols: monacoSymbols, source: 'lsp' }
      }
    } catch {
      /* Monaco not ready — heuristics below */
    }
  }

  const lsp = await tryLspDocumentSymbols(document, document.languageId || languageId)

  if (lsp.length > 0) {
    if (FOUR_D_LANGS.has(languageId) || languageId === '4d') {
      const heuristicBetter =
        countKind(heuristic, LspSymbolKind.Property) > countKind(lsp, LspSymbolKind.Property) ||
        countKind(heuristic, LspSymbolKind.Variable) > countKind(lsp, LspSymbolKind.Variable) ||
        outlineSymbolCount(heuristic) > outlineSymbolCount(lsp)
      if (heuristicBetter && heuristic.length > 0) {
        return { symbols: heuristic, source: 'heuristic' }
      }
    }
    return { symbols: lsp, source: 'lsp' }
  }

  if (heuristic.length > 0) {
    const structured = new Set([
      'json',
      'jsonc',
      'markdown',
      'html',
      'xml',
      'css',
      'scss',
      'less',
      'yaml',
    ])
    return {
      symbols: heuristic,
      source: structured.has(languageId) ? 'local' : 'heuristic',
    }
  }
  return { symbols: [], source: 'empty' }
}
