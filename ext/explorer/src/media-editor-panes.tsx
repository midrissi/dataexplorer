import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation, useNativeBridge } from '@4d/ide-host'
import {
  cn,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@4d/ui'
import { useEffect, useMemo, useState } from 'react'
import { buildCsvTableModel, type CsvDelimiter, type CsvDelimiterMode } from './csv-preview'
import {
  ImageOff,
  MediaPreviewChrome,
  MediaPreviewError,
  MediaPreviewLoading,
} from './media-preview-state'

function fileName(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  return normalized.slice(normalized.lastIndexOf('/') + 1)
}

function useMediaObjectUrl(path: string, kind: 'image' | 'pdf') {
  const bridge = useNativeBridge()
  const t = useExtensionTranslation('4d.explorer')
  const [url, setUrl] = useState<string | null>(null)
  const [errorTitle, setErrorTitle] = useState<string | null>(null)
  const [errorDescription, setErrorDescription] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    setUrl(null)
    setErrorTitle(null)
    setErrorDescription(null)

    if (!bridge) {
      setErrorTitle(
        t(kind === 'image' ? 'preview.imageUnavailableTitle' : 'preview.pdfUnavailableTitle')
      )
      setErrorDescription(t('preview.unavailableDescription'))
      return
    }

    void bridge
      .getFileUrl(path)
      .then((src) => {
        if (cancelled) {
          if (src?.startsWith('blob:')) URL.revokeObjectURL(src)
          return
        }
        if (!src) {
          setErrorTitle(
            t(kind === 'image' ? 'preview.imageUnavailableTitle' : 'preview.pdfUnavailableTitle')
          )
          setErrorDescription(t('preview.unavailableDescription'))
          return
        }
        objectUrl = src
        setUrl(src)
      })
      .catch((err) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : String(err)
        if (message === 'BINARY_NEEDS_REOPEN') {
          setErrorTitle(t('preview.reopenTitle'))
          setErrorDescription(t('preview.reopenDescription'))
          return
        }
        setErrorTitle(t(kind === 'image' ? 'preview.imageFailedTitle' : 'preview.pdfFailedTitle'))
        setErrorDescription(message || t('preview.failedDescription'))
      })

    return () => {
      cancelled = true
      if (objectUrl?.startsWith('blob:')) URL.revokeObjectURL(objectUrl)
    }
  }, [bridge, path, kind, t])

  const markDisplayFailed = () => {
    setUrl(null)
    setErrorTitle(t(kind === 'image' ? 'preview.imageFailedTitle' : 'preview.pdfFailedTitle'))
    setErrorDescription(t('preview.failedDescription'))
  }

  return {
    url,
    errorTitle,
    errorDescription,
    markDisplayFailed,
    loadingLabel: t('preview.loading'),
  }
}

export function ImageEditorPane({ document }: EditorPaneProps) {
  const path = document.uri.path
  const { url, errorTitle, errorDescription, markDisplayFailed, loadingLabel } = useMediaObjectUrl(
    path,
    'image'
  )

  return (
    <MediaPreviewChrome title={fileName(path)}>
      <div className="flex h-full min-h-0 items-center justify-center overflow-auto p-4">
        {errorTitle && errorDescription ? (
          <MediaPreviewError title={errorTitle} description={errorDescription} icon={ImageOff} />
        ) : url ? (
          <img
            src={url}
            alt={fileName(path)}
            className="max-h-full max-w-full rounded-sm object-contain shadow-sm"
            onError={markDisplayFailed}
          />
        ) : (
          <MediaPreviewLoading label={loadingLabel} />
        )}
      </div>
    </MediaPreviewChrome>
  )
}

export function PdfEditorPane({ document }: EditorPaneProps) {
  const path = document.uri.path
  const { url, errorTitle, errorDescription, loadingLabel } = useMediaObjectUrl(path, 'pdf')

  return (
    <MediaPreviewChrome title={fileName(path)}>
      {errorTitle && errorDescription ? (
        <MediaPreviewError title={errorTitle} description={errorDescription} />
      ) : url ? (
        <iframe title={fileName(path)} src={url} className="h-full w-full border-0 bg-muted/30" />
      ) : (
        <MediaPreviewLoading label={loadingLabel} />
      )}
    </MediaPreviewChrome>
  )
}

const MAX_CSV_ROWS = 500
const MAX_CSV_COLS = 50

type CsvViewPrefs = {
  delimiterMode: CsvDelimiterMode
  headerRow: boolean
}

/** Remember preview options per file path for the session. */
const csvViewPrefsByPath = new Map<string, CsvViewPrefs>()

type DelimiterSelectValue = 'auto' | 'comma' | 'semicolon' | 'tab' | 'pipe'

function modeToSelectValue(mode: CsvDelimiterMode): DelimiterSelectValue {
  switch (mode) {
    case 'auto':
      return 'auto'
    case ',':
      return 'comma'
    case ';':
      return 'semicolon'
    case '\t':
      return 'tab'
    case '|':
      return 'pipe'
  }
}

function selectValueToMode(value: string): CsvDelimiterMode {
  switch (value) {
    case 'comma':
      return ','
    case 'semicolon':
      return ';'
    case 'tab':
      return '\t'
    case 'pipe':
      return '|'
    default:
      return 'auto'
  }
}

function delimiterLabel(delimiter: CsvDelimiter, t: (key: string) => string): string {
  switch (delimiter) {
    case ',':
      return t('preview.csvDelimiterComma')
    case ';':
      return t('preview.csvDelimiterSemicolon')
    case '\t':
      return t('preview.csvDelimiterTab')
    case '|':
      return t('preview.csvDelimiterPipe')
  }
}

export function CsvEditorPane({ document }: EditorPaneProps) {
  const t = useExtensionTranslation('4d.explorer')
  const path = document.uri.path
  const stored = csvViewPrefsByPath.get(path)
  const [delimiterMode, setDelimiterMode] = useState<CsvDelimiterMode>(
    () => stored?.delimiterMode ?? 'auto'
  )
  const [headerRow, setHeaderRow] = useState(() => stored?.headerRow ?? true)

  useEffect(() => {
    csvViewPrefsByPath.set(path, { delimiterMode, headerRow })
  }, [path, delimiterMode, headerRow])

  useEffect(() => {
    const next = csvViewPrefsByPath.get(path)
    setDelimiterMode(next?.delimiterMode ?? 'auto')
    setHeaderRow(next?.headerRow ?? true)
  }, [path])

  const model = useMemo(
    () =>
      buildCsvTableModel(document.content, {
        delimiterMode,
        headerRow,
        path,
        maxRows: MAX_CSV_ROWS,
        maxCols: MAX_CSV_COLS,
      }),
    [document.content, delimiterMode, headerRow, path]
  )

  const truncated =
    model.totalRows > MAX_CSV_ROWS ||
    model.body.some((row) => row.length >= MAX_CSV_COLS) ||
    model.columnCount >= MAX_CSV_COLS

  if (model.columnCount === 0) {
    return (
      <MediaPreviewChrome title={fileName(path)}>
        <MediaPreviewError title={t('preview.csvEmptyTitle')} description={t('preview.csvEmpty')} />
      </MediaPreviewChrome>
    )
  }

  const headerId = `csv-header-${path}`
  const delimiterId = `csv-delimiter-${path}`
  const columns = model.headers.map((label, index) => ({
    id: `col-${index}`,
    label,
    number: index + 1,
  }))
  const bodyRows = model.body.map((cells, rowIndex) => ({
    id: `row-${rowIndex}`,
    cells: columns.map((column, columnIndex) => ({
      id: `${column.id}-r${rowIndex}`,
      value: cells[columnIndex] ?? '',
    })),
  }))

  return (
    <MediaPreviewChrome title={fileName(path)}>
      <div className="absolute inset-0 flex flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-border/50 border-b px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1.5">
            <Label htmlFor={delimiterId} className="shrink-0 text-[11px] text-muted-foreground">
              {t('preview.csvDelimiter')}
            </Label>
            <Select
              value={modeToSelectValue(delimiterMode)}
              onValueChange={(value) => setDelimiterMode(selectValueToMode(value))}
            >
              <SelectTrigger id={delimiterId} className="h-7 w-[10.5rem] text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">
                  {t('preview.csvDelimiterAuto', {
                    detected: delimiterLabel(model.delimiter, t),
                  })}
                </SelectItem>
                <SelectItem value="comma">{t('preview.csvDelimiterComma')}</SelectItem>
                <SelectItem value="semicolon">{t('preview.csvDelimiterSemicolon')}</SelectItem>
                <SelectItem value="tab">{t('preview.csvDelimiterTab')}</SelectItem>
                <SelectItem value="pipe">{t('preview.csvDelimiterPipe')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1.5">
            <Switch
              id={headerId}
              checked={headerRow}
              onCheckedChange={setHeaderRow}
              className="scale-90"
            />
            <Label htmlFor={headerId} className="cursor-pointer text-[11px] text-muted-foreground">
              {t('preview.csvHeaderRow')}
            </Label>
          </div>
          <span className="ml-auto tabular-nums">
            {t('preview.csvRows', { count: String(model.totalRows) })}
            {truncated
              ? ` ${t('preview.csvTruncated', {
                  rows: String(headerRow ? model.body.length + 1 : model.body.length),
                  cols: String(model.columnCount),
                })}`
              : ''}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-max min-w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.id}
                    className={cn(
                      'whitespace-nowrap border-border border-r border-b px-2 py-1.5 font-medium text-foreground',
                      !column.label && 'text-muted-foreground'
                    )}
                  >
                    {column.label || t('preview.csvColumn', { n: String(column.number) })}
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
    </MediaPreviewChrome>
  )
}
