/** Delimited-text parsing and separator detection for the CSV/TSV preview editor. */

export type CsvDelimiter = ',' | ';' | '\t' | '|'

export const CSV_DELIMITER_CANDIDATES: readonly CsvDelimiter[] = [',', ';', '\t', '|']

export type CsvDelimiterMode = 'auto' | CsvDelimiter

export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? ''
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
      continue
    }
    if (ch === delimiter) {
      row.push(cell)
      cell = ''
      continue
    }
    if (ch === '\n' || (ch === '\r' && text[i + 1] === '\n')) {
      if (ch === '\r') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      continue
    }
    if (ch === '\r') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      continue
    }
    cell += ch
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.length > 0) || r.length > 1)
}

function sampleLines(text: string, maxLines: number): string[] {
  const lines: string[] = []
  let start = 0
  for (let i = 0; i < text.length && lines.length < maxLines; i++) {
    const ch = text[i]
    if (ch === '\n' || ch === '\r') {
      const line = text.slice(start, i)
      if (line.trim().length > 0) lines.push(line)
      if (ch === '\r' && text[i + 1] === '\n') i++
      start = i + 1
    }
  }
  if (lines.length < maxLines && start < text.length) {
    const line = text.slice(start)
    if (line.trim().length > 0) lines.push(line)
  }
  return lines
}

function scoreDelimiter(lines: readonly string[], delimiter: CsvDelimiter): number {
  if (lines.length === 0) return -1
  const counts = lines.map((line) => parseDelimited(`${line}\n`, delimiter)[0]?.length ?? 0)
  const max = Math.max(...counts)
  const min = Math.min(...counts)
  if (max < 2) return -1
  // Prefer consistent column counts; then more columns.
  const consistency = min / max
  const variancePenalty = max - min
  return consistency * 1000 + max * 10 - variancePenalty * 25
}

/**
 * Pick the delimiter that yields the most consistent multi-column layout
 * on the first sample lines. `.tsv` paths bias toward tab when tied.
 */
export function detectCsvDelimiter(
  text: string,
  options?: { path?: string; maxSampleLines?: number }
): CsvDelimiter {
  const path = (options?.path ?? '').replace(/\\/g, '/').toLowerCase()
  const preferTab = path.endsWith('.tsv')
  const lines = sampleLines(text, options?.maxSampleLines ?? 25)
  if (lines.length === 0) return preferTab ? '\t' : ','

  let best: CsvDelimiter = preferTab ? '\t' : ','
  let bestScore = -1
  for (const candidate of CSV_DELIMITER_CANDIDATES) {
    let score = scoreDelimiter(lines, candidate)
    if (score < 0) continue
    if (preferTab && candidate === '\t') score += 40
    if (!preferTab && candidate === ',') score += 5
    if (score > bestScore) {
      bestScore = score
      best = candidate
    }
  }
  return best
}

export function resolveCsvDelimiter(
  text: string,
  mode: CsvDelimiterMode,
  path?: string
): CsvDelimiter {
  if (mode !== 'auto') return mode
  return detectCsvDelimiter(text, { path })
}

export type CsvTableModel = {
  delimiter: CsvDelimiter
  headers: string[]
  body: string[][]
  totalRows: number
  columnCount: number
}

export function buildCsvTableModel(
  text: string,
  options: {
    delimiterMode: CsvDelimiterMode
    headerRow: boolean
    path?: string
    maxRows?: number
    maxCols?: number
  }
): CsvTableModel {
  const maxRows = options.maxRows ?? 500
  const maxCols = options.maxCols ?? 50
  const delimiter = resolveCsvDelimiter(text, options.delimiterMode, options.path)
  const rows = parseDelimited(text, delimiter)
  const displayRows = rows.slice(0, maxRows)
  const rawColCount = displayRows.reduce((max, row) => Math.max(max, row.length), 0)
  const columnCount = Math.min(maxCols, rawColCount)

  if (displayRows.length === 0 || columnCount === 0) {
    return { delimiter, headers: [], body: [], totalRows: rows.length, columnCount: 0 }
  }

  if (options.headerRow) {
    const [header = [], ...rest] = displayRows
    return {
      delimiter,
      headers: Array.from({ length: columnCount }, (_, i) => header[i]?.trim() ?? ''),
      body: rest.map((row) => row.slice(0, columnCount)),
      totalRows: rows.length,
      columnCount,
    }
  }

  return {
    delimiter,
    headers: Array.from({ length: columnCount }, () => ''),
    body: displayRows.map((row) => row.slice(0, columnCount)),
    totalRows: rows.length,
    columnCount,
  }
}
