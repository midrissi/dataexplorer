import { parseTemplateExpression } from '@4d/ui'
import { ENV_TEMPLATE_RE } from '~/lib/env/resolve'
import { type FilesTemplateRef, TrustedFolderError } from './types'

const ALIAS_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const FILES_KEY_RE = /^\$files\.([A-Za-z_][A-Za-z0-9_]*)(?:\/(.*))?$/

export function isValidTrustedFolderAlias(alias: string): boolean {
  return ALIAS_RE.test(alias.trim())
}

export function isFilesTemplateKey(key: string): boolean {
  return FILES_KEY_RE.test(key.trim())
}

export function parseFilesKey(key: string): { alias: string; relativePath: string | null } | null {
  const match = FILES_KEY_RE.exec(key.trim())
  if (!match) return null
  const alias = match[1] ?? ''
  const relative = (match[2] ?? '').trim()
  return { alias, relativePath: relative.length > 0 ? relative : null }
}

function parseBooleanArg(raw: string | undefined): boolean | null {
  if (raw == null || raw === '') return null
  const lower = raw.trim().toLowerCase()
  if (lower === 'false' || lower === '0' || lower === 'no') return false
  if (lower === 'true' || lower === '1' || lower === 'yes') return true
  return null
}

function parseExtFilter(args: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const arg of args) {
    const ext = arg.trim().replace(/^\./, '').toLowerCase()
    if (!ext || seen.has(ext)) continue
    seen.add(ext)
    out.push(ext)
  }
  return out
}

/** Parse `$files.alias` / `$files.alias/rel` plus `ext` / `recursive` filters. */
export function parseFilesTemplateRef(
  key: string,
  filters: readonly { name: string; args: string[] }[]
): FilesTemplateRef | null {
  const parsed = parseFilesKey(key)
  if (!parsed) return null
  let extensions: string[] = []
  let recursive: boolean | null = null
  for (const filter of filters) {
    const name = filter.name.toLowerCase()
    if (name === 'ext') {
      extensions = parseExtFilter(filter.args)
      continue
    }
    if (name === 'recursive') {
      recursive = parseBooleanArg(filter.args[0]) ?? true
    }
  }
  return {
    alias: parsed.alias,
    relativePath: parsed.relativePath,
    extensions,
    recursive,
  }
}

/**
 * Extract a file-valued `$files` template from a field that must be *only* that token.
 * Mixed text (`prefix {{$files.x}}`) is rejected.
 */
export function parseStandaloneFilesTemplate(text: string): FilesTemplateRef {
  const trimmed = text.trim()
  if (!trimmed) {
    throw new TrustedFolderError('invalid-template', 'File template is empty')
  }
  const wrapped = trimmed.startsWith('{{') ? trimmed : `{{${trimmed}}}`
  const match = /^\{\{([^{}]+)\}\}$/.exec(wrapped)
  if (!match) {
    throw new TrustedFolderError(
      'invalid-template',
      'File template must be a single {{$files…}} expression'
    )
  }
  const expr = parseTemplateExpression(match[1] ?? '')
  if (!expr) {
    throw new TrustedFolderError('invalid-template', 'File template is empty')
  }
  const ref = parseFilesTemplateRef(expr.key, expr.filters)
  if (!ref) {
    throw new TrustedFolderError('invalid-template', `Not a $files template: ${expr.key}`)
  }
  return ref
}

export function collectFilesTemplateKeys(text: string): string[] {
  const keys: string[] = []
  const seen = new Set<string>()
  const re = new RegExp(ENV_TEMPLATE_RE.source, 'g')
  for (const match of text.matchAll(re)) {
    const expr = parseTemplateExpression(match[1] ?? '')
    const key = expr?.key ?? ''
    if (!key || !isFilesTemplateKey(key) || seen.has(key)) continue
    seen.add(key)
    keys.push(key)
  }
  return keys
}

export function filesTemplateToken(alias: string, relativePath?: string | null): string {
  const rel = relativePath?.replace(/\\/g, '/').replace(/^\/+/, '') ?? ''
  return rel ? `{{$files.${alias}/${rel}}}` : `{{$files.${alias}}}`
}

export function listFilesSuggestionKeys(aliases: readonly string[], maxKeys = 80): string[] {
  const out: string[] = []
  for (const alias of aliases) {
    const trimmed = alias.trim()
    if (!trimmed || !isValidTrustedFolderAlias(trimmed)) continue
    out.push(`$files.${trimmed}`)
    if (out.length >= maxKeys) break
  }
  return out
}
