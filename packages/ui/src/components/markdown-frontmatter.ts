export type MarkdownFrontmatter = Record<string, unknown>

export type ParseMarkdownFrontmatterResult = {
  /** Parsed YAML-ish object, or null when absent / unparsable. */
  data: MarkdownFrontmatter | null
  /** Markdown body after the closing `---`. */
  body: string
  /** Raw YAML between fences (trimmed), or null. */
  raw: string | null
}

const OPEN = /^---(?:\r?\n|\r)/

/**
 * Split leading YAML frontmatter (`---` … `---`) from markdown source.
 * Supports a practical subset: scalars, quoted strings, nested maps, simple lists.
 */
export function parseMarkdownFrontmatter(source: string): ParseMarkdownFrontmatterResult {
  const text = source.replace(/^\uFEFF/, '')
  if (!OPEN.test(text)) {
    return { data: null, body: source, raw: null }
  }

  const openMatch = text.match(OPEN)
  const afterOpen = text.slice(openMatch?.[0].length ?? 0)
  const end = afterOpen.search(/\r?\n---(?:\r?\n|\r|$)/)
  if (end < 0) {
    return { data: null, body: source, raw: null }
  }

  const raw = afterOpen.slice(0, end)
  const rest = afterOpen.slice(end).replace(/^\r?\n---(?:\r?\n|\r)?/, '')
  const data = parseSimpleYaml(raw)
  if (data === null) {
    return { data: null, body: source, raw }
  }
  return { data, body: rest.replace(/^\r?\n/, ''), raw }
}

type Frame =
  | { kind: 'map'; indent: number; target: MarkdownFrontmatter }
  | { kind: 'list'; indent: number; target: unknown[]; parentMap: MarkdownFrontmatter; key: string }

function parseSimpleYaml(raw: string): MarkdownFrontmatter | null {
  try {
    const lines = raw.replace(/\t/g, '  ').split(/\r?\n/)
    const root: MarkdownFrontmatter = {}
    const stack: Frame[] = [{ kind: 'map', indent: -1, target: root }]

    const nextSignificant = (from: number): { indent: number; trimmed: string } | null => {
      for (let j = from; j < lines.length; j++) {
        const candidate = lines[j]
        if (!candidate || /^\s*(#|$)/.test(candidate)) continue
        return {
          indent: candidate.match(/^ */)?.[0].length ?? 0,
          trimmed: candidate.trim(),
        }
      }
      return null
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (!line || /^\s*(#|$)/.test(line)) continue

      const indent = line.match(/^ */)?.[0].length ?? 0
      const trimmed = line.trim()

      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
        stack.pop()
      }
      const parent = stack[stack.length - 1]
      if (!parent) return null

      if (trimmed.startsWith('- ')) {
        if (parent.kind !== 'list') return null
        const itemRaw = trimmed.slice(2).trim()
        if (!itemRaw) {
          const obj: MarkdownFrontmatter = {}
          parent.target.push(obj)
          stack.push({ kind: 'map', indent, target: obj })
          continue
        }
        if (/^[^:]+:(\s|$)/.test(itemRaw)) {
          const obj: MarkdownFrontmatter = {}
          parent.target.push(obj)
          stack.push({ kind: 'map', indent, target: obj })
          if (!assignMapLine(obj, itemRaw, indent, stack, nextSignificant, i + 1)) return null
          continue
        }
        parent.target.push(parseScalar(itemRaw))
        continue
      }

      if (parent.kind !== 'map') return null
      if (!assignMapLine(parent.target, trimmed, indent, stack, nextSignificant, i + 1)) {
        return null
      }
    }

    return root
  } catch {
    return null
  }
}

function assignMapLine(
  map: MarkdownFrontmatter,
  trimmed: string,
  indent: number,
  stack: Frame[],
  nextSignificant: (from: number) => { indent: number; trimmed: string } | null,
  nextIndex: number
): boolean {
  const colon = trimmed.indexOf(':')
  if (colon < 0) return false
  const key = trimmed.slice(0, colon).trim()
  if (!key) return false
  const rest = trimmed.slice(colon + 1).trim()

  if (!rest) {
    const next = nextSignificant(nextIndex)
    if (next && next.indent > indent && next.trimmed.startsWith('- ')) {
      const list: unknown[] = []
      map[key] = list
      stack.push({ kind: 'list', indent, target: list, parentMap: map, key })
      return true
    }
    const nested: MarkdownFrontmatter = {}
    map[key] = nested
    stack.push({ kind: 'map', indent, target: nested })
    return true
  }

  if (rest.startsWith('[') && rest.endsWith(']')) {
    map[key] = rest
      .slice(1, -1)
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map(parseScalar)
    return true
  }

  map[key] = parseScalar(rest)
  return true
}

function parseScalar(raw: string): string | number | boolean | null {
  if (raw === '~' || raw === 'null') return null
  if (raw === 'true') return true
  if (raw === 'false') return false
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1)
  }
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw)
  return raw
}

export type FrontmatterEntry = {
  key: string
  label: string
  value: string
  depth: number
  /** Section header row (nested map) with no scalar value. */
  section?: boolean
}

/** Flatten nested frontmatter into display rows. */
export function flattenFrontmatter(
  data: MarkdownFrontmatter,
  prefix = '',
  depth = 0
): FrontmatterEntry[] {
  const rows: FrontmatterEntry[] = []
  for (const [key, value] of Object.entries(data)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      rows.push({ key: path, label: key, value: '', depth, section: true })
      rows.push(...flattenFrontmatter(value as MarkdownFrontmatter, path, depth + 1))
      continue
    }
    if (Array.isArray(value)) {
      rows.push({
        key: path,
        label: key,
        value: value.map((item) => formatFrontmatterValue(item)).join(', '),
        depth,
      })
      continue
    }
    rows.push({ key: path, label: key, value: formatFrontmatterValue(value), depth })
  }
  return rows
}

export type FrontmatterBlock =
  | { type: 'field'; entry: FrontmatterEntry }
  | { type: 'section'; entry: FrontmatterEntry; children: FrontmatterBlock[] }

/** Group flat rows into nested section blocks for structured UI. */
export function groupFrontmatterRows(rows: FrontmatterEntry[], baseDepth = 0): FrontmatterBlock[] {
  const blocks: FrontmatterBlock[] = []
  let i = 0
  while (i < rows.length) {
    const row = rows[i]
    if (!row) break
    if (row.section && row.depth === baseDepth) {
      i += 1
      const start = i
      while (i < rows.length && (rows[i]?.depth ?? -1) > baseDepth) i += 1
      blocks.push({
        type: 'section',
        entry: row,
        children: groupFrontmatterRows(rows.slice(start, i), baseDepth + 1),
      })
      continue
    }
    if (!row.section && row.depth === baseDepth) {
      blocks.push({ type: 'field', entry: row })
      i += 1
      continue
    }
    i += 1
  }
  return blocks
}

export function formatFrontmatterValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean' || typeof value === 'number') return String(value)
  return String(value)
}

export function frontmatterTitle(data: MarkdownFrontmatter): string | null {
  for (const key of ['title', 'name', 'id']) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

export function frontmatterDescription(data: MarkdownFrontmatter): string | null {
  for (const key of ['description', 'summary', 'about']) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

/** Keys already shown as title / description. */
export const FRONTMATTER_HEADER_KEYS = new Set([
  'title',
  'name',
  'id',
  'description',
  'summary',
  'about',
])
