import { cn } from '@4d/ui'
import { GripHorizontal, GripVertical } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

type ResizeAxis = 'horizontal' | 'vertical'

interface ResizableHandleProps {
  axis: ResizeAxis
  onResize: (delta: number) => void
  onDoubleClick?: () => void
  className?: string
  ariaLabel?: string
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
  const onResizeRef = useRef(onResize)

  onResizeRef.current = onResize

  const handleMouseDown = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault()
      setIsResizing(true)
      startRef.current = axis === 'horizontal' ? event.clientX : event.clientY
    },
    [axis],
  )

  useEffect(() => {
    if (!isResizing) return

    const handleMouseMove = (event: MouseEvent) => {
      const current = axis === 'horizontal' ? event.clientX : event.clientY
      const delta = current - startRef.current
      startRef.current = current
      onResizeRef.current(delta)
    }

    const handleMouseUp = () => setIsResizing(false)

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.cursor = axis === 'horizontal' ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, axis])

  const isHorizontal = axis === 'horizontal'
  const GripIcon = isHorizontal ? GripVertical : GripHorizontal

  return (
    <button
      type="button"
      className={cn(
        'group relative z-20 shrink-0 border-none bg-border p-0 transition-colors hover:bg-primary/50 focus:outline-none focus-visible:bg-primary/50',
        isHorizontal
          ? 'flex w-1 cursor-col-resize items-center justify-center'
          : 'flex h-1 w-full cursor-row-resize items-center justify-center',
        isResizing && 'bg-primary',
        className,
      )}
      onMouseDown={handleMouseDown}
      onDoubleClick={onDoubleClick}
      aria-label={ariaLabel}
    >
      <span
        className={cn(
          'absolute flex items-center justify-center rounded-sm bg-muted opacity-0 shadow-sm transition-opacity group-hover:opacity-100',
          isHorizontal ? 'h-8 w-4' : 'h-4 w-8',
          isResizing && 'opacity-100',
        )}
      >
        <GripIcon className="h-4 w-4 text-muted-foreground" />
      </span>
    </button>
  )
}

export function clampSize(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
