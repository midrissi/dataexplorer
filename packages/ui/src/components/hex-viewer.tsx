import { useVirtualizer } from '@tanstack/react-virtual'
import { Binary, Copy } from 'lucide-react'
import {
  memo,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  type AsciiKind,
  asciiDisplay,
  formatByteSelection,
  toHexByte,
  toOffset,
} from '../lib/hex-format'
import { cn } from '../lib/utils'
import { Button } from './button'
import { ClickToCopy } from './click-to-copy'

export const DEFAULT_HEX_VIEWER_LABELS = {
  title: 'Hex viewer',
  subtitle: '{count} bytes',
  empty: 'No binary data to display.',
  offset: 'Offset',
  ascii: 'ASCII',
  copyHex: 'Copy hex',
  copyAscii: 'Copy text',
  clearSelection: 'Clear',
  statusOffset: 'Offset',
  statusByte: 'Byte',
  statusSelection: 'Selection',
  selectionCount: '{count} bytes',
  noSelection: 'none',
  copied: 'Copied!',
} as const

export type HexViewerLabels = {
  [K in keyof typeof DEFAULT_HEX_VIEWER_LABELS]: string
}

export type HexViewerProps = {
  bytes: Uint8Array
  className?: string
  /** Bytes per row (default 16). */
  bytesPerRow?: number
  /**
   * Optional caption under the title (e.g. truncated preview note).
   * When omitted, the default subtitle with byte count is shown.
   */
  subtitle?: string
  /** Optional header trailing actions (e.g. “Open as text”). */
  headerExtra?: React.ReactNode
  labels?: Partial<HexViewerLabels>
}

const BYTES_PER_ROW = 16
const ROW_HEIGHT = 28
const HEX_CELL = '1.25rem'
const HEX_GAP = '0.25rem'
const HEX_GROUP_GAP = '0.5rem'
const ASCII_CELL = '0.625rem'
const DRAG_SCROLL_EDGE_PX = 36
const DRAG_SCROLL_MAX_PX = 18

function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(params[key] ?? ''))
}

function rowGridTemplate(offsetWidth: number, bytesPerRow: number): string {
  const offsetCol = `${Math.max(offsetWidth, 8)}ch`
  const hexCol = `calc(${bytesPerRow} * ${HEX_CELL} + ${bytesPerRow - 1} * ${HEX_GAP} + ${HEX_GROUP_GAP})`
  const asciiCol = `calc(${bytesPerRow} * ${ASCII_CELL} + 0.5rem)`
  return `${offsetCol} ${hexCol} ${asciiCol}`
}

function selectionBounds(
  anchor: number | null,
  focus: number | null
): { start: number; end: number } | null {
  if (anchor == null || focus == null) return null
  return {
    start: Math.min(anchor, focus),
    end: Math.max(anchor, focus),
  }
}

const asciiKindClass: Record<AsciiKind, string> = {
  text: 'text-emerald-700 dark:text-emerald-400',
  space: 'text-amber-600/80 dark:text-amber-400/80',
  control: 'text-sky-600 dark:text-sky-400',
  unknown: 'text-muted-foreground/55',
}

type HexRowProps = {
  rowIndex: number
  rowStart: number
  bytes: Uint8Array
  bytesPerRow: number
  offsetWidth: number
  groupStart: number
  gridTemplateColumns: string
  selection: { start: number; end: number } | null
  hover: number | null
  dragging: boolean
  size: number
  start: number
  onHover: (index: number | null) => void
  onBeginDrag: (event: ReactMouseEvent, index: number) => void
  onDragOverByte: (index: number) => void
}

const HexRow = memo(function HexRow({
  rowIndex,
  rowStart,
  bytes,
  bytesPerRow,
  offsetWidth,
  groupStart,
  gridTemplateColumns,
  selection,
  hover,
  dragging,
  size,
  start,
  onHover,
  onBeginDrag,
  onDragOverByte,
}: HexRowProps) {
  const even = rowIndex % 2 === 0
  const cells = []
  const asciiCells = []

  for (let col = 0; col < bytesPerRow; col++) {
    const index = rowStart + col
    const hexStyle = {
      width: HEX_CELL,
      height: HEX_CELL,
      marginLeft: col === groupStart ? HEX_GROUP_GAP : undefined,
    }

    if (index >= bytes.length) {
      cells.push(<span key={`hex-pad-${col}`} className="inline-block shrink-0" style={hexStyle} />)
      asciiCells.push(
        <span
          key={`ascii-pad-${col}`}
          className="inline-block shrink-0"
          style={{ width: ASCII_CELL, height: HEX_CELL }}
        />
      )
      continue
    }

    const value = bytes[index] ?? 0
    const selected = selection != null && index >= selection.start && index <= selection.end
    const hovered = hover === index
    const isNull = value === 0
    const display = asciiDisplay(value)

    cells.push(
      <button
        key={`hex-${index}`}
        type="button"
        data-byte-index={index}
        aria-pressed={selected}
        style={hexStyle}
        className={cn(
          'inline-flex shrink-0 cursor-default items-center justify-center rounded-sm tabular-nums transition-colors',
          isNull && !selected && !hovered && 'text-muted-foreground/45',
          !isNull && !selected && 'text-foreground/90',
          hovered && !selected && 'bg-primary/15 text-foreground',
          selected && 'bg-primary/30 text-foreground ring-primary/40 ring-1'
        )}
        onMouseEnter={() => {
          onHover(index)
          if (dragging) onDragOverByte(index)
        }}
        onMouseLeave={() => onHover(index === hover ? null : hover)}
        onMouseDown={(event) => onBeginDrag(event, index)}
      >
        {toHexByte(value)}
      </button>
    )

    asciiCells.push(
      <button
        key={`ascii-${index}`}
        type="button"
        data-byte-index={index}
        aria-pressed={selected}
        title={display.label}
        style={{ width: ASCII_CELL, height: HEX_CELL }}
        className={cn(
          'inline-flex shrink-0 cursor-default items-center justify-center rounded-xs transition-colors',
          !selected && asciiKindClass[display.kind],
          hovered && !selected && 'bg-primary/15',
          selected && 'bg-primary/30 text-foreground ring-primary/40 ring-1'
        )}
        onMouseEnter={() => {
          onHover(index)
          if (dragging) onDragOverByte(index)
        }}
        onMouseLeave={() => onHover(index === hover ? null : hover)}
        onMouseDown={(event) => onBeginDrag(event, index)}
      >
        {display.glyph}
      </button>
    )
  }

  return (
    <div
      className={cn(
        'absolute left-0 grid w-full items-center gap-x-3 px-3 font-mono text-[11px] leading-none',
        even ? 'bg-background' : 'bg-muted/15'
      )}
      style={{
        height: `${size}px`,
        transform: `translateY(${start}px)`,
        gridTemplateColumns,
      }}
    >
      <span className="text-muted-foreground/80 tabular-nums select-none">
        {toOffset(rowStart, offsetWidth)}
      </span>
      <div className="flex items-center" style={{ gap: HEX_GAP }}>
        {cells}
      </div>
      <div className="bg-muted/20 flex items-center justify-center rounded-sm border border-transparent px-1 py-0.5">
        {asciiCells}
      </div>
    </div>
  )
})

/**
 * Design-system hex dump viewer with synchronized hex/ASCII selection,
 * virtualized rows, and worker-backed copy formatting for large selections.
 */
export function HexViewer({
  bytes,
  className,
  bytesPerRow = BYTES_PER_ROW,
  subtitle,
  headerExtra,
  labels: labelsProp,
}: HexViewerProps) {
  const labels = useMemo(() => ({ ...DEFAULT_HEX_VIEWER_LABELS, ...labelsProp }), [labelsProp])
  const parentRef = useRef<HTMLDivElement>(null)
  const dragPointerRef = useRef({ x: 0, y: 0 })
  const dragColumnRef = useRef(0)
  const dragMetaRef = useRef({ bytesLength: 0, bytesPerRow, rowCount: 1 })
  const [anchor, setAnchor] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [selectionHex, setSelectionHex] = useState('')
  const [selectionAscii, setSelectionAscii] = useState('')

  const rowCount = Math.max(1, Math.ceil(bytes.length / bytesPerRow) || 1)
  dragMetaRef.current = { bytesLength: bytes.length, bytesPerRow, rowCount }
  const offsetWidth = Math.max(4, toOffset(Math.max(0, bytes.length - 1)).length)
  const columnHeaders = useMemo(
    () => Array.from({ length: bytesPerRow }, (_, i) => toHexByte(i)),
    [bytesPerRow]
  )
  const groupStart = bytesPerRow / 2
  const gridTemplateColumns = rowGridTemplate(offsetWidth, bytesPerRow)

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  })

  const selection = selectionBounds(anchor, focus)
  const activeIndex = hover ?? focus

  useEffect(() => {
    let cancelled = false
    const bounds = selectionBounds(anchor, focus)
    if (!bounds || bytes.length === 0) {
      setSelectionHex('')
      setSelectionAscii('')
      return
    }
    const end = Math.min(bounds.end, bytes.length - 1)
    void Promise.all([
      formatByteSelection(bytes, bounds.start, end, 'hex'),
      formatByteSelection(bytes, bounds.start, end, 'ascii'),
    ]).then(([hex, ascii]) => {
      if (cancelled) return
      setSelectionHex(hex)
      setSelectionAscii(ascii)
    })
    return () => {
      cancelled = true
    }
  }, [bytes, anchor, focus])

  const statusByte =
    activeIndex != null && activeIndex < bytes.length ? (bytes[activeIndex] ?? 0) : null

  const selectByte = useCallback(
    (index: number, extend: boolean) => {
      if (index < 0 || index >= bytes.length) return
      dragColumnRef.current = index % bytesPerRow
      if (extend && anchor != null) {
        setFocus(index)
      } else {
        setAnchor(index)
        setFocus(index)
      }
    },
    [anchor, bytes.length, bytesPerRow]
  )

  const beginDrag = useCallback(
    (event: ReactMouseEvent, index: number) => {
      event.preventDefault()
      parentRef.current?.focus()
      dragPointerRef.current = { x: event.clientX, y: event.clientY }
      dragColumnRef.current = index % bytesPerRow
      setDragging(true)
      selectByte(index, event.shiftKey)
    },
    [bytesPerRow, selectByte]
  )

  const onDragOverByte = useCallback((index: number) => {
    dragColumnRef.current = index % dragMetaRef.current.bytesPerRow
    setFocus(index)
  }, [])

  const onHover = useCallback((index: number | null) => {
    setHover(index)
  }, [])

  useEffect(() => {
    if (!dragging) return
    const el = parentRef.current
    if (!el) return

    let rafId = 0
    let pointerX = dragPointerRef.current.x
    let pointerY = dragPointerRef.current.y

    const clampIndex = (index: number) => {
      const { bytesLength } = dragMetaRef.current
      return Math.max(0, Math.min(bytesLength - 1, index))
    }

    const indexAtPointer = (): number | null => {
      const { bytesLength, bytesPerRow: bpr, rowCount: rows } = dragMetaRef.current
      if (bytesLength === 0) return null

      const hit = document.elementFromPoint(pointerX, pointerY)
      const cell = hit instanceof Element ? hit.closest('[data-byte-index]') : null
      if (cell instanceof HTMLElement && cell.dataset.byteIndex != null) {
        const idx = Number(cell.dataset.byteIndex)
        if (!Number.isNaN(idx) && idx >= 0 && idx < bytesLength) {
          dragColumnRef.current = idx % bpr
          return idx
        }
      }

      const rect = el.getBoundingClientRect()
      const yInContent = pointerY - rect.top + el.scrollTop
      const row = Math.floor(yInContent / ROW_HEIGHT)
      const col = dragColumnRef.current
      if (row < 0) return clampIndex(col)
      if (row >= rows) return clampIndex((rows - 1) * bpr + col)
      return clampIndex(row * bpr + col)
    }

    const applySelection = () => {
      const idx = indexAtPointer()
      if (idx == null) return
      setFocus(idx)
      setHover(idx)
    }

    const onMove = (event: MouseEvent) => {
      pointerX = event.clientX
      pointerY = event.clientY
      dragPointerRef.current = { x: pointerX, y: pointerY }
      applySelection()
    }

    const tick = () => {
      const rect = el.getBoundingClientRect()
      let delta = 0
      if (pointerY < rect.top + DRAG_SCROLL_EDGE_PX) {
        const t = Math.min(1, (rect.top + DRAG_SCROLL_EDGE_PX - pointerY) / DRAG_SCROLL_EDGE_PX)
        delta = -Math.max(1, Math.round(t * DRAG_SCROLL_MAX_PX))
      } else if (pointerY > rect.bottom - DRAG_SCROLL_EDGE_PX) {
        const t = Math.min(
          1,
          (pointerY - (rect.bottom - DRAG_SCROLL_EDGE_PX)) / DRAG_SCROLL_EDGE_PX
        )
        delta = Math.max(1, Math.round(t * DRAG_SCROLL_MAX_PX))
      }
      if (delta !== 0) {
        const prev = el.scrollTop
        el.scrollTop = prev + delta
        if (el.scrollTop !== prev) applySelection()
      }
      rafId = requestAnimationFrame(tick)
    }

    const onUp = () => setDragging(false)

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    applySelection()
    rafId = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      cancelAnimationFrame(rafId)
    }
  }, [dragging])

  useEffect(() => {
    const el = parentRef.current
    if (!el) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (bytes.length === 0) return
      const current = focus ?? 0
      let next = current
      if (event.key === 'ArrowLeft') next = current - 1
      else if (event.key === 'ArrowRight') next = current + 1
      else if (event.key === 'ArrowUp') next = current - bytesPerRow
      else if (event.key === 'ArrowDown') next = current + bytesPerRow
      else if (event.key === 'Home')
        next = event.metaKey || event.ctrlKey ? 0 : current - (current % bytesPerRow)
      else if (event.key === 'End') {
        next =
          event.metaKey || event.ctrlKey
            ? bytes.length - 1
            : Math.min(bytes.length - 1, current - (current % bytesPerRow) + bytesPerRow - 1)
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        setAnchor(0)
        setFocus(bytes.length - 1)
        virtualizer.scrollToIndex(rowCount - 1, { align: 'end' })
        return
      } else {
        return
      }
      event.preventDefault()
      next = Math.max(0, Math.min(bytes.length - 1, next))
      selectByte(next, event.shiftKey)
      virtualizer.scrollToIndex(Math.floor(next / bytesPerRow), { align: 'auto' })
    }
    el.addEventListener('keydown', onKeyDown)
    return () => el.removeEventListener('keydown', onKeyDown)
  }, [bytes.length, bytesPerRow, focus, rowCount, selectByte, virtualizer])

  const resolvedSubtitle =
    subtitle ?? interpolate(labels.subtitle, { count: bytes.length.toLocaleString() })

  if (bytes.length === 0) {
    return (
      <div
        className={cn(
          'text-muted-foreground flex h-full min-h-40 items-center justify-center rounded-lg border border-dashed text-sm',
          className
        )}
      >
        {labels.empty}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'bg-background flex h-full min-h-0 flex-col overflow-hidden rounded-lg border shadow-sm',
        className
      )}
    >
      <div className="bg-muted/40 flex shrink-0 items-center gap-2 border-b px-3 py-1.5">
        <div className="bg-background text-muted-foreground flex h-6 w-6 items-center justify-center rounded-md border">
          <Binary className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium">{labels.title}</p>
          <p className="text-muted-foreground text-[10px]">{resolvedSubtitle}</p>
        </div>
        {selection ? (
          <div className="flex items-center gap-1.5">
            <ClickToCopy
              value={selectionHex}
              tooltipLabel={labels.copyHex}
              tooltipCopiedLabel={labels.copied}
              className="bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs"
            >
              <Copy className="h-3 w-3" />
              {labels.copyHex}
            </ClickToCopy>
            <ClickToCopy
              value={selectionAscii}
              tooltipLabel={labels.copyAscii}
              tooltipCopiedLabel={labels.copied}
              className="bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs"
            >
              <Copy className="h-3 w-3" />
              {labels.copyAscii}
            </ClickToCopy>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                setAnchor(null)
                setFocus(null)
              }}
            >
              {labels.clearSelection}
            </Button>
          </div>
        ) : null}
        {headerExtra}
      </div>

      <div
        className="bg-muted/25 text-muted-foreground grid shrink-0 items-center gap-x-3 border-b px-3 py-1 font-mono text-[11px] uppercase"
        style={{ gridTemplateColumns }}
      >
        <span className="tracking-wider tabular-nums">{labels.offset}</span>
        <div className="flex items-center" style={{ gap: HEX_GAP }}>
          {columnHeaders.map((label, i) => (
            <span
              key={label}
              className="inline-flex shrink-0 items-center justify-center tabular-nums"
              style={{
                width: HEX_CELL,
                height: HEX_CELL,
                marginLeft: i === groupStart ? HEX_GROUP_GAP : undefined,
              }}
            >
              {label}
            </span>
          ))}
        </div>
        <span className="text-center tracking-wider">{labels.ascii}</span>
      </div>

      <div
        ref={parentRef}
        role="application"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: single focus target for arrow-key navigation
        tabIndex={0}
        aria-label={labels.title}
        className="focus-visible:ring-ring/40 min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-inset"
      >
        <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
          {virtualizer.getVirtualItems().map((virtualRow) => (
            <HexRow
              key={virtualRow.key}
              rowIndex={virtualRow.index}
              rowStart={virtualRow.index * bytesPerRow}
              bytes={bytes}
              bytesPerRow={bytesPerRow}
              offsetWidth={offsetWidth}
              groupStart={groupStart}
              gridTemplateColumns={gridTemplateColumns}
              selection={selection}
              hover={hover}
              dragging={dragging}
              size={virtualRow.size}
              start={virtualRow.start}
              onHover={onHover}
              onBeginDrag={beginDrag}
              onDragOverByte={onDragOverByte}
            />
          ))}
        </div>
      </div>

      <div className="bg-muted/30 text-muted-foreground flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-1.5 font-mono text-[10px]">
        <span>
          {labels.statusOffset}{' '}
          <span className="text-foreground">
            {activeIndex != null ? `0x${toOffset(activeIndex)}` : '—'}
          </span>
        </span>
        <span>
          {labels.statusByte}{' '}
          <span className="text-foreground">
            {statusByte != null
              ? (() => {
                  const display = asciiDisplay(statusByte)
                  const detail =
                    display.kind === 'text'
                      ? `'${display.glyph}'`
                      : (display.label ?? display.glyph)
                  return `${toHexByte(statusByte).toUpperCase()} (${statusByte}) ${detail}`
                })()
              : '—'}
          </span>
        </span>
        <span className="min-w-0 truncate">
          {labels.statusSelection}{' '}
          <span className="text-foreground">
            {selection
              ? interpolate(labels.selectionCount, {
                  count: selection.end - selection.start + 1,
                })
              : labels.noSelection}
          </span>
        </span>
      </div>
    </div>
  )
}
