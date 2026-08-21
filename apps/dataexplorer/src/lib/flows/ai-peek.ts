import { parseCsv } from '~/lib/csv'

export const CSV_PEEK_MAX_ROWS = 5
export const CSV_PEEK_MAX_BYTES = 64_000

export type CsvPeek = {
  headers: string[]
  rows: string[][]
  truncatedRows: boolean
  truncatedBytes: boolean
}

/** Headers + a few rows for the AI — never dump a whole CSV. */
export function peekCsvText(
  text: string,
  options?: { maxRows?: number; truncatedBytes?: boolean }
): CsvPeek | null {
  const table = parseCsv(text)
  if (!table) return null
  const maxRows = options?.maxRows ?? CSV_PEEK_MAX_ROWS
  return {
    headers: table.headers,
    rows: table.rows.slice(0, maxRows),
    truncatedRows: table.rows.length > maxRows,
    truncatedBytes: options?.truncatedBytes === true,
  }
}

export function decodeCsvBytes(
  bytes: Uint8Array,
  maxBytes = CSV_PEEK_MAX_BYTES
): {
  text: string
  truncatedBytes: boolean
} {
  const truncatedBytes = bytes.byteLength > maxBytes
  const slice = truncatedBytes ? bytes.subarray(0, maxBytes) : bytes
  return { text: new TextDecoder().decode(slice), truncatedBytes }
}
