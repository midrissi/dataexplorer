import type { EnvTemplateFilter } from '@4d/ui'
import { md5, sha1 } from '@noble/hashes/legacy.js'
import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
import type { DynamicGenerateOptions } from './dynamic'

const HASH_ALGORITHMS = {
  md5,
  sha1,
  sha256,
  sha384,
  sha512,
} as const

type HashAlgorithm = keyof typeof HASH_ALGORITHMS

const ZERO_ARG_TRANSFORMS = new Set([
  'lower',
  'upper',
  'snake',
  'camel',
  'pascal',
  'kebab',
  'slug',
  'trim',
  'ltrim',
  'rtrim',
  'lstrip',
  'rstrip',
  'capitalize',
  'title',
  'reverse',
  'unwrap',
  'squeeze',
  'strip_newlines',
  'length',
  'initials',
  'url_encode',
  'url_decode',
  'escape',
  'unescape',
  'base64',
  'unbase64',
])

const TRANSFORM_ALIASES: Record<string, string> = {
  lstrip: 'ltrim',
  rstrip: 'rtrim',
  slice: 'substring',
}

/** Transforms that can legally run on a `$this` value that still looks like `{{…}}`. */
const EMBEDDED_TEMPLATE_TRANSFORMS = new Set([
  'unwrap',
  'replace',
  'replace_first',
  'remove',
  'remove_first',
])

const TRANSFORM_NAMES = new Set([
  ...ZERO_ARG_TRANSFORMS,
  ...Object.keys(TRANSFORM_ALIASES),
  'hash',
  'replace',
  'replace_first',
  'remove',
  'remove_first',
  'substring',
  'first',
  'last',
  'drop',
  'truncate',
  'truncatewords',
  'append',
  'prepend',
  'wrap',
  'repeat',
  'pad_start',
  'pad_end',
  'pad',
  'default',
  'take_before',
  'take_after',
])

const GENERATOR_OPTION_NAMES = new Set([
  'female',
  'male',
  'min',
  'max',
  'between',
  'after',
  'before',
  'length',
])

const MAX_PAD_OR_REPEAT = 10_000

function isHashAlgorithm(value: string): value is HashAlgorithm {
  return Object.hasOwn(HASH_ALGORITHMS, value)
}

/** Lexicographic bounds for YYYY-MM-DD (Math.min/max are number-only in newer libs). */
function isoDateBounds(a: string, b: string): { after: string; before: string } {
  if (a <= b) return { after: a, before: b }
  return { after: b, before: a }
}

function isFiniteNumber(value: string): number | null {
  if (!/^-?\d+(\.\d+)?$/.test(value.trim())) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function parseIntArg(value: string): number | null {
  const trimmed = value.trim()
  if (!/^-?\d+$/.test(trimmed)) return null
  const n = Number(trimmed)
  return Number.isSafeInteger(n) ? n : null
}

function parseNonNegIntArg(value: string, max = MAX_PAD_OR_REPEAT): number | null {
  const n = parseIntArg(value)
  if (n === null || n < 0 || n > max) return null
  return n
}

function words(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase())
}

function toCamel(value: string): string {
  const parts = words(value)
  if (parts.length === 0) return ''
  return parts
    .map((part, index) => (index === 0 ? part : `${part.charAt(0).toUpperCase()}${part.slice(1)}`))
    .join('')
}

function toPascal(value: string): string {
  return words(value)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join('')
}

function toSnake(value: string): string {
  return words(value).join('_')
}

function toKebab(value: string): string {
  return words(value).join('-')
}

function toSlug(value: string): string {
  return words(value)
    .join('-')
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function hashHex(value: string, algorithm: HashAlgorithm): string {
  return bytesToHex(HASH_ALGORITHMS[algorithm](utf8ToBytes(value)))
}

function canonicalizeTransformName(name: string): string {
  const lower = name.toLowerCase()
  return TRANSFORM_ALIASES[lower] ?? lower
}

function padChar(args: readonly string[]): string {
  const raw = args[1]
  if (raw === undefined || raw.length === 0) return ' '
  return raw
}

function utf8ToBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin)
}

function base64ToUtf8(value: string): string | null {
  try {
    const bin = atob(value.trim())
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function unescapeHtml(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}

function unwrapMustache(value: string): string {
  let out = value.trim()
  while (out.startsWith('{{') && out.endsWith('}}') && out.length >= 4) {
    out = out.slice(2, -2).trim()
  }
  return out.replaceAll('{{', '').replaceAll('}}', '')
}

function wrapValue(value: string, left: string, right: string): string {
  return `${left}${value}${right}`
}

function replaceAllLiteral(value: string, search: string, replacement: string): string {
  if (search.length === 0) return value
  return value.replaceAll(search, replacement)
}

function replaceFirstLiteral(value: string, search: string, replacement: string): string {
  if (search.length === 0) return value
  const index = value.indexOf(search)
  if (index === -1) return value
  return `${value.slice(0, index)}${replacement}${value.slice(index + search.length)}`
}

function truncateChars(value: string, max: number, ellipsis: string): string {
  if (value.length <= max) return value
  if (ellipsis.length >= max) return value.slice(0, max)
  return `${value.slice(0, max - ellipsis.length)}${ellipsis}`
}

function truncateWords(value: string, max: number, ellipsis: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= max) return value
  return `${parts.slice(0, max).join(' ')}${ellipsis}`
}

function padCenter(value: string, length: number, fill: string): string {
  if (value.length >= length) return value
  const total = length - value.length
  const left = Math.floor(total / 2)
  return value.padStart(value.length + left, fill).padEnd(length, fill)
}

function initials(value: string): string {
  return words(value)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

function titleCase(value: string): string {
  return value
    .split(/(\s+)/)
    .map((part) =>
      /^\s+$/.test(part) ? part : `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`
    )
    .join('')
}

/**
 * Normalize a transform filter (aliases + arity). Returns `null` when args are invalid.
 */
export function normalizeTransformFilter(
  name: string,
  args: readonly string[]
): EnvTemplateFilter | null {
  const canonical = canonicalizeTransformName(name)
  if (!TRANSFORM_NAMES.has(canonical) && !TRANSFORM_NAMES.has(name.toLowerCase())) return null

  if (canonical === 'hash') {
    if (args.length !== 1) return null
    const algo = (args[0] ?? '').trim().toLowerCase()
    if (!isHashAlgorithm(algo)) return null
    return { name: 'hash', args: [algo] }
  }

  if (ZERO_ARG_TRANSFORMS.has(canonical)) {
    return args.length === 0 ? { name: canonical, args: [] } : null
  }

  if (canonical === 'replace' || canonical === 'replace_first') {
    if (args.length < 1 || args.length > 2) return null
    return { name: canonical, args: [args[0] ?? '', args[1] ?? ''] }
  }

  if (canonical === 'remove' || canonical === 'remove_first') {
    if (args.length !== 1) return null
    return { name: canonical, args: [args[0] ?? ''] }
  }

  if (canonical === 'substring') {
    if (args.length < 1 || args.length > 2) return null
    const start = parseIntArg(args[0] ?? '')
    if (start === null) return null
    if (args.length === 1) return { name: 'substring', args: [String(start)] }
    const end = parseIntArg(args[1] ?? '')
    if (end === null) return null
    return { name: 'substring', args: [String(start), String(end)] }
  }

  if (canonical === 'first' || canonical === 'last') {
    if (args.length === 0) return { name: canonical, args: [] }
    if (args.length !== 1) return null
    const n = parseNonNegIntArg(args[0] ?? '')
    if (n === null) return null
    return { name: canonical, args: [String(n)] }
  }

  if (canonical === 'drop' || canonical === 'repeat') {
    if (args.length !== 1) return null
    const n = parseNonNegIntArg(args[0] ?? '')
    if (n === null) return null
    return { name: canonical, args: [String(n)] }
  }

  if (canonical === 'truncate' || canonical === 'truncatewords') {
    if (args.length < 1 || args.length > 2) return null
    const n = parseNonNegIntArg(args[0] ?? '')
    if (n === null) return null
    const ellipsis = args[1] ?? '...'
    return { name: canonical, args: [String(n), ellipsis] }
  }

  if (canonical === 'append' || canonical === 'prepend' || canonical === 'default') {
    if (args.length !== 1) return null
    return { name: canonical, args: [args[0] ?? ''] }
  }

  if (canonical === 'wrap') {
    if (args.length === 1) return { name: 'wrap', args: [args[0] ?? '', args[0] ?? ''] }
    if (args.length === 2) return { name: 'wrap', args: [args[0] ?? '', args[1] ?? ''] }
    return null
  }

  if (canonical === 'pad_start' || canonical === 'pad_end' || canonical === 'pad') {
    if (args.length < 1 || args.length > 2) return null
    const n = parseNonNegIntArg(args[0] ?? '')
    if (n === null) return null
    return { name: canonical, args: args.length === 1 ? [String(n)] : [String(n), args[1] ?? ' '] }
  }

  if (canonical === 'take_before' || canonical === 'take_after') {
    if (args.length !== 1) return null
    return { name: canonical, args: [args[0] ?? ''] }
  }

  return null
}

/**
 * Split filters into generator options (for `$dynamic` generate) and transform filters.
 * Returns `null` when a filter name is unknown or args are invalid.
 */
export function extractGeneratorOptions(filters: readonly EnvTemplateFilter[]): {
  options: DynamicGenerateOptions
  transforms: EnvTemplateFilter[]
} | null {
  const options: DynamicGenerateOptions = {}
  const transforms: EnvTemplateFilter[] = []

  for (const filter of filters) {
    const name = filter.name.toLowerCase()
    // `| length:n` is a generator option for `$faker.string.*`; bare `| length` stays a transform.
    if (name === 'length' && filter.args.length === 1) {
      const n = isFiniteNumber(filter.args[0] ?? '')
      if (n === null || n < 0 || !Number.isInteger(n)) return null
      options.length = n
      continue
    }
    if (TRANSFORM_NAMES.has(name) || TRANSFORM_ALIASES[name]) {
      const normalized = normalizeTransformFilter(name, filter.args)
      if (!normalized) return null
      transforms.push(normalized)
      continue
    }
    if (!GENERATOR_OPTION_NAMES.has(name)) {
      return null
    }

    if (name === 'female') {
      if (filter.args.length > 0) return null
      options.gender = 'female'
      continue
    }
    if (name === 'male') {
      if (filter.args.length > 0) return null
      options.gender = 'male'
      continue
    }
    if (name === 'min') {
      if (filter.args.length !== 1) return null
      const n = isFiniteNumber(filter.args[0] ?? '')
      if (n === null) return null
      options.min = n
      continue
    }
    if (name === 'max') {
      if (filter.args.length !== 1) return null
      const n = isFiniteNumber(filter.args[0] ?? '')
      if (n === null) return null
      options.max = n
      continue
    }
    if (name === 'between') {
      if (filter.args.length !== 2) return null
      const a = filter.args[0] ?? ''
      const b = filter.args[1] ?? ''
      const na = isFiniteNumber(a)
      const nb = isFiniteNumber(b)
      if (na !== null && nb !== null) {
        options.min = Math.min(na, nb)
        options.max = Math.max(na, nb)
        continue
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(a) && /^\d{4}-\d{2}-\d{2}$/.test(b)) {
        const bounds = isoDateBounds(a, b)
        options.after = bounds.after
        options.before = bounds.before
        continue
      }
      return null
    }
    if (name === 'after') {
      if (filter.args.length !== 1) return null
      const d = filter.args[0] ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
      options.after = d
      continue
    }
    if (name === 'before') {
      if (filter.args.length !== 1) return null
      const d = filter.args[0] ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
      options.before = d
      continue
    }
    return null
  }

  return { options, transforms }
}

/**
 * Apply transform filters left-to-right.
 * Returns `null` if any filter is unknown or cannot be applied.
 */
export function applyTransforms(
  value: string,
  filters: readonly EnvTemplateFilter[]
): string | null {
  let out = value
  for (const filter of filters) {
    const applied = applyOneTransform(out, filter)
    if (applied === null) return null
    out = applied
  }
  return out
}

function applyOneTransform(value: string, filter: EnvTemplateFilter): string | null {
  const name = canonicalizeTransformName(filter.name)
  const args = filter.args

  switch (name) {
    case 'hash': {
      if (args.length !== 1) return null
      const algo = (args[0] ?? '').trim().toLowerCase()
      if (!isHashAlgorithm(algo)) return null
      return hashHex(value, algo)
    }
    case 'lower':
      return value.toLowerCase()
    case 'upper':
      return value.toUpperCase()
    case 'snake':
      return toSnake(value)
    case 'camel':
      return toCamel(value)
    case 'pascal':
      return toPascal(value)
    case 'kebab':
      return toKebab(value)
    case 'slug':
      return toSlug(value)
    case 'trim':
      return value.trim()
    case 'ltrim':
      return value.trimStart()
    case 'rtrim':
      return value.trimEnd()
    case 'capitalize':
      if (value.length === 0) return value
      return `${value.charAt(0).toUpperCase()}${value.slice(1).toLowerCase()}`
    case 'title':
      return titleCase(value)
    case 'reverse':
      return [...value].reverse().join('')
    case 'unwrap':
      return unwrapMustache(value)
    case 'squeeze':
      return value.replace(/\s+/g, ' ').trim()
    case 'strip_newlines':
      return value.replace(/[\n\r]+/g, '')
    case 'length':
      return String(value.length)
    case 'initials':
      return initials(value)
    case 'url_encode':
      return encodeURIComponent(value)
    case 'url_decode':
      try {
        return decodeURIComponent(value)
      } catch {
        return null
      }
    case 'escape':
      return escapeHtml(value)
    case 'unescape':
      return unescapeHtml(value)
    case 'base64':
      return utf8ToBase64(value)
    case 'unbase64':
      return base64ToUtf8(value)
    case 'replace':
      return replaceAllLiteral(value, args[0] ?? '', args[1] ?? '')
    case 'replace_first':
      return replaceFirstLiteral(value, args[0] ?? '', args[1] ?? '')
    case 'remove':
      return replaceAllLiteral(value, args[0] ?? '', '')
    case 'remove_first':
      return replaceFirstLiteral(value, args[0] ?? '', '')
    case 'substring': {
      const start = parseIntArg(args[0] ?? '')
      if (start === null) return null
      if (args.length < 2) return value.slice(start)
      const end = parseIntArg(args[1] ?? '')
      if (end === null) return null
      return value.slice(start, end)
    }
    case 'first': {
      const n = args.length === 0 ? 1 : parseNonNegIntArg(args[0] ?? '')
      if (n === null) return null
      return value.slice(0, n)
    }
    case 'last': {
      const n = args.length === 0 ? 1 : parseNonNegIntArg(args[0] ?? '')
      if (n === null) return null
      return n === 0 ? '' : value.slice(-n)
    }
    case 'drop': {
      const n = parseNonNegIntArg(args[0] ?? '')
      if (n === null) return null
      return value.slice(n)
    }
    case 'truncate':
      return truncateChars(value, Number(args[0]), args[1] ?? '...')
    case 'truncatewords':
      return truncateWords(value, Number(args[0]), args[1] ?? '...')
    case 'append':
      return `${value}${args[0] ?? ''}`
    case 'prepend':
      return `${args[0] ?? ''}${value}`
    case 'wrap':
      return wrapValue(value, args[0] ?? '', args[1] ?? args[0] ?? '')
    case 'repeat': {
      const n = parseNonNegIntArg(args[0] ?? '')
      if (n === null) return null
      return value.repeat(n)
    }
    case 'pad_start':
      return value.padStart(Number(args[0]), padChar(args))
    case 'pad_end':
      return value.padEnd(Number(args[0]), padChar(args))
    case 'pad':
      return padCenter(value, Number(args[0]), padChar(args))
    case 'default':
      return value.trim().length === 0 ? (args[0] ?? '') : value
    case 'take_before': {
      const needle = args[0] ?? ''
      if (needle.length === 0) return value
      const index = value.indexOf(needle)
      return index === -1 ? value : value.slice(0, index)
    }
    case 'take_after': {
      const needle = args[0] ?? ''
      if (needle.length === 0) return value
      const index = value.indexOf(needle)
      return index === -1 ? '' : value.slice(index + needle.length)
    }
    default:
      return null
  }
}

/** True when any filter is a generator option (not a string transform). */
export function hasGeneratorOptionFilters(filters: readonly EnvTemplateFilter[]): boolean {
  return filters.some((f) => GENERATOR_OPTION_NAMES.has(f.name.toLowerCase()))
}

/** True when transforms may run on a `$this` string that still contains `{{`. */
export function transformAllowsEmbeddedTemplates(filters: readonly EnvTemplateFilter[]): boolean {
  return filters.some((f) => EMBEDDED_TEMPLATE_TRANSFORMS.has(canonicalizeTransformName(f.name)))
}

/** Transform filter names (case/style, replace/slice, encoding, hash). Exported for resolve / helpers. */
export const TRANSFORM_FILTER_NAMES = TRANSFORM_NAMES
