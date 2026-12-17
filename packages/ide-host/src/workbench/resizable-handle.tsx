import { cn } from '@4d/ui'
import { GripHorizontal, GripVertical } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

type ResizeAxis = 'horizontal' | 'vertical'

const RESIZE_ROOT_CLASS = 'ide-panel-resizing'

interface ResizableHandleProps {
  axis: ResizeAxis
  onResize: (delta: number) => void
  onDoubleClick?: () => void
  className?: string
  ariaLabel?: string
}

function clearResizeRootClass() {
  document.documentElement.classList.remove(
    RESIZE_ROOT_CLASS,
    `${RESIZE_ROOT_CLASS}-x`,
    `${RESIZE_ROOT_CLASS}-y`
  )
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
}

export function ResizableHandle({
  axis,
  onResize,
  onDoubleClick,
  className,
  ariaLabel = 'Resize panel',
}: ResizableHandleProps) {
  const [isResizing, setIsResizing] = useState(false)
  const startRef = useRef(0)
  const axisRef = useRef(axis)
  const onResizeRef = useRef(onResize)

  onResizeRef.current = onResize
  axisRef.current = axis

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* WKWebView may reject capture; window listeners still track the drag. */
    }
    const dragAxis = axisRef.current
    startRef.current = dragAxis === 'horizontal' ? event.clientX : event.clientY
    setIsResizing(true)
  }, [])

  useEffect(() => {
    if (!isResizing) return

    const dragAxis = axisRef.current
    const cursor = dragAxis === 'horizontal' ? 'col-resize' : 'row-resize'
    document.body.style.cursor = cursor
    document.body.style.userSelect = 'none'
    document.documentElement.classList.add(
      RESIZE_ROOT_CLASS,
      dragAxis === 'horizontal' ? `${RESIZE_ROOT_CLASS}-x` : `${RESIZE_ROOT_CLASS}-y`
    )

    const handlePointerMove = (event: PointerEvent) => {
      const current = dragAxis === 'horizontal' ? event.clientX : event.clientY
      const delta = current - startRef.current
      if (delta === 0) return
      startRef.current = current
      onResizeRef.current(delta)
    }

    const handlePointerUp = () => setIsResizing(false)

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
      clearResizeRootClass()
    }
  }, [isResizing])

  const isHorizontal = axis === 'horizontal'
  const GripIcon = isHorizontal ? GripVertical : GripHorizontal

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={cn(
        'group bg-border hover:bg-primary/50 focus-visible:bg-primary/50 relative z-30 shrink-0 touch-none p-0 transition-colors select-none focus:outline-none',
        // Match 1px workbench borders; expand hit target with ::before only.
        isHorizontal
          ? "flex w-px cursor-col-resize items-center justify-center self-stretch before:absolute before:-inset-x-1.5 before:inset-y-0 before:content-['']"
          : "flex h-px cursor-row-resize items-center justify-center self-stretch before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']",
        isResizing && 'bg-primary',
        className
      )}
      onPointerDown={handlePointerDown}
      onDoubleClick={onDoubleClick}
    >
      <span
        className={cn(
          'bg-muted pointer-events-none absolute z-10 flex items-center justify-center rounded-sm opacity-0 shadow-sm transition-opacity group-hover:opacity-100',
          isHorizontal ? 'h-8 w-4' : 'h-4 w-8',
          isResizing && 'opacity-100'
        )}
      >
        <GripIcon className="text-muted-foreground h-4 w-4" />
      </span>
    </button>
  )
}

export function clampSize(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
