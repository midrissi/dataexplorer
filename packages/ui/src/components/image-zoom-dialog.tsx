import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  IMAGE_ZOOM_DEFAULT,
  IMAGE_ZOOM_MAX,
  IMAGE_ZOOM_MIN,
  imageZoomPercent,
  isImageZoomDefault,
  wheelZoomDelta,
  zoomImageBy,
  zoomImageIn,
  zoomImageOut,
} from '../lib/image-zoom'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

type Pan = { x: number; y: number }

const ZERO_PAN: Pan = { x: 0, y: 0 }

export type ImageZoomDialogLabels = {
  preview: string
  zoomHint: string
  zoomIn: string
  zoomOut: string
  resetZoom: string
}

const DEFAULT_LABELS: ImageZoomDialogLabels = {
  preview: 'Image preview',
  zoomHint:
    'Scroll to zoom. Drag to pan when zoomed. Double-click to toggle zoom. Press 0 to reset.',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  resetZoom: 'Reset zoom',
}

export type ImageZoomDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  src?: string | null
  alt?: string
  labels?: Partial<ImageZoomDialogLabels>
}

export function ImageZoomDialog({
  open,
  onOpenChange,
  src,
  alt = '',
  labels: labelsProp,
}: ImageZoomDialogProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp }
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; pan: Pan } | null>(
    null
  )
  const detachWheelRef = useRef<(() => void) | null>(null)
  const [scale, setScale] = useState(IMAGE_ZOOM_DEFAULT)
  const [pan, setPan] = useState<Pan>(ZERO_PAN)
  const [dragging, setDragging] = useState(false)

  const resetView = useCallback(() => {
    setScale(IMAGE_ZOOM_DEFAULT)
    setPan(ZERO_PAN)
  }, [])

  useEffect(() => {
    if (open) resetView()
  }, [open, resetView])

  useEffect(() => {
    if (scale > IMAGE_ZOOM_DEFAULT) return
    setPan((current) => (current.x === 0 && current.y === 0 ? current : ZERO_PAN))
  }, [scale])

  const setStageRef = useCallback((node: HTMLDivElement | null) => {
    detachWheelRef.current?.()
    detachWheelRef.current = null
    if (!node) return

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = wheelZoomDelta(event.deltaY)
      if (delta === 0) return
      setScale((current) => zoomImageBy(current, delta))
    }

    node.addEventListener('wheel', onWheel, { passive: false })
    detachWheelRef.current = () => node.removeEventListener('wheel', onWheel)
  }, [])

  const canZoomIn = scale < IMAGE_ZOOM_MAX
  const canZoomOut = scale > IMAGE_ZOOM_MIN
  const atDefault = isImageZoomDefault(scale) && pan.x === 0 && pan.y === 0
  const percent = imageZoomPercent(scale)
  const title = alt.trim() || labels.preview
  const fitted = isImageZoomDefault(scale)

  const handleZoomIn = useCallback(() => {
    setScale((current) => zoomImageIn(current))
  }, [])

  const handleZoomOut = useCallback(() => {
    setScale((current) => zoomImageOut(current))
  }, [])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    if (fitted) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pan,
    }
    setDragging(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setPan({
      x: drag.pan.x + (event.clientX - drag.startX),
      y: drag.pan.y + (event.clientY - drag.startY),
    })
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)
  }

  const onDoubleClick = () => {
    if (atDefault) {
      setScale(2)
      return
    }
    resetView()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      handleZoomIn()
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      handleZoomOut()
    } else if (event.key === '0') {
      event.preventDefault()
      resetView()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(90vh,52rem)] w-[min(96vw,64rem)] max-w-[min(96vw,64rem)] flex-col gap-0 overflow-hidden p-0 sm:rounded-lg"
        onKeyDown={onKeyDown}
      >
        <div className="flex h-10 shrink-0 items-center border-b px-3 pr-10">
          <DialogTitle className="truncate text-sm font-medium">{title}</DialogTitle>
          <DialogDescription className="sr-only">{labels.zoomHint}</DialogDescription>
        </div>

        <div
          ref={setStageRef}
          role="application"
          aria-label={title}
          className={cn(
            'bg-muted/30 flex min-h-0 flex-1 items-center justify-center overflow-hidden',
            fitted ? 'cursor-zoom-in' : dragging ? 'cursor-grabbing' : 'cursor-grab',
            !fitted && 'touch-none'
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={onDoubleClick}
        >
          {src ? (
            <div
              className={cn(
                'max-h-full max-w-full will-change-transform',
                dragging ? 'transition-none' : 'duration-fast transition-transform'
              )}
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}
            >
              <img
                src={src}
                alt=""
                draggable={false}
                className="max-h-[min(70vh,40rem)] max-w-[min(90vw,60rem)] object-contain select-none"
              />
            </div>
          ) : null}
        </div>

        <div className="bg-background flex shrink-0 items-center justify-center gap-1 border-t px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={!canZoomOut}
            onClick={handleZoomOut}
            aria-label={labels.zoomOut}
            title={labels.zoomOut}
          >
            <ZoomOut className="h-4 w-4" aria-hidden />
          </Button>
          <button
            type="button"
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring min-w-12 cursor-pointer rounded px-1 text-center text-xs tabular-nums focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-80"
            disabled={atDefault}
            onClick={resetView}
            aria-label={labels.resetZoom}
            title={labels.resetZoom}
          >
            {percent}%
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={!canZoomIn}
            onClick={handleZoomIn}
            aria-label={labels.zoomIn}
            title={labels.zoomIn}
          >
            <ZoomIn className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={atDefault}
            onClick={resetView}
            aria-label={labels.resetZoom}
            title={labels.resetZoom}
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
