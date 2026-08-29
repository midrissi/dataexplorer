import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useNativeBridge } from '@4d/ide-host'
import { useEffect, useState } from 'react'

function fileName(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  return normalized.slice(normalized.lastIndexOf('/') + 1)
}

export function ImageEditorPane({ document }: EditorPaneProps) {
  const bridge = useNativeBridge()
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const path = document.uri.path

  useEffect(() => {
    let cancelled = false
    setError(null)
    setUrl(null)
    if (!bridge) {
      setError('Image preview requires the desktop IDE.')
      return
    }
    void bridge
      .getFileUrl(path)
      .then((src) => {
        if (cancelled) return
        if (!src) {
          setError('Image preview requires the desktop IDE.')
          return
        }
        setUrl(src)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load image.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [bridge, path])

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center border-border border-b px-3 py-1.5 text-muted-foreground text-xs">
        {fileName(path)}
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : url ? (
          <img
            src={url}
            alt={fileName(path)}
            className="max-h-full max-w-full object-contain"
            onError={() => setError('Could not display this image.')}
          />
        ) : (
          <p className="text-muted-foreground text-sm">Loading…</p>
        )}
      </div>
    </div>
  )
}

export function PdfEditorPane({ document }: EditorPaneProps) {
  const bridge = useNativeBridge()
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const path = document.uri.path

  useEffect(() => {
    let cancelled = false
    setError(null)
    setUrl(null)
    if (!bridge) {
      setError('PDF preview requires the desktop IDE.')
      return
    }
    void bridge
      .getFileUrl(path)
      .then((src) => {
        if (cancelled) return
        if (!src) {
          setError('PDF preview requires the desktop IDE.')
          return
        }
        setUrl(src)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load PDF.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [bridge, path])

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center border-border border-b px-3 py-1.5 text-muted-foreground text-xs">
        {fileName(path)}
      </div>
      <div className="min-h-0 flex-1">
        {error ? (
          <div className="flex h-full items-center justify-center p-4">
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          </div>
        ) : url ? (
          <iframe title={fileName(path)} src={url} className="h-full w-full border-0 bg-muted" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-muted-foreground text-sm">Loading…</p>
          </div>
        )}
      </div>
    </div>
  )
}

function parseDelimited(text: string, delimiter: string): string[][] {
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

const MAX_CSV_ROWS = 500
const MAX_CSV_COLS = 50

export function CsvEditorPane({ document }: EditorPaneProps) {
  const path = document.uri.path
  const delimiter = path.toLowerCase().endsWith('.tsv') ? '\t' : ','
  const rows = parseDelimited(document.content, delimiter)
  const displayRows = rows.slice(0, MAX_CSV_ROWS)
  const colCount = Math.min(
    MAX_CSV_COLS,
    displayRows.reduce((max, r) => Math.max(max, r.length), 0)
  )
  const truncated = rows.length > MAX_CSV_ROWS || rows.some((r) => r.length > MAX_CSV_COLS)

  if (displayRows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        Empty file
      </div>
    )
  }

  const [header = [], ...body] = displayRows
  const columns = Array.from({ length: colCount }, (_, index) => ({
    id: `col-${index}`,
    label: header[index] ?? '',
  }))
  const bodyRows = body.map((row, index) => ({
    id: `row-${index}`,
    cells: columns.map((column, columnIndex) => ({
      id: `${column.id}-r${index}`,
      value: row[columnIndex] ?? '',
    })),
  }))

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center justify-between gap-2 border-border border-b px-3 py-1.5 text-muted-foreground text-xs">
        <span>{fileName(path)}</span>
        <span>
          {rows.length} row{rows.length === 1 ? '' : 's'}
          {truncated ? ` (showing ${displayRows.length}×${colCount})` : ''}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-max min-w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  className="whitespace-nowrap border-border border-r border-b px-2 py-1.5 font-medium text-foreground"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bodyRows.map((row) => (
              <tr key={row.id} className="odd:bg-muted/30">
                {row.cells.map((cell) => (
                  <td
                    key={cell.id}
                    className="max-w-xs truncate whitespace-nowrap border-border border-r border-b px-2 py-1"
                    title={cell.value}
                  >
                    {cell.value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
