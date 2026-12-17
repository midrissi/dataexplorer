import { cn } from '@4d/ui'
import type { DialogResizeAxis } from './dialog-resize'

export function DialogResizeHandles({
  onBegin,
  onReset,
  activeAxis,
  resizeAria,
  resizeWidthAria,
  resizeHeightAria,
  resizeHint,
}: {
  onBegin: (axis: DialogResizeAxis, event: { clientX: number; clientY: number }) => void
  onReset: () => void
  activeAxis: DialogResizeAxis | null
  resizeAria: string
  resizeWidthAria: string
  resizeHeightAria: string
  resizeHint: string
}) {
  return (
    <>
      <button
        type="button"
        className={cn(
          'hover:bg-primary/30 absolute top-3 right-0 z-20 h-[calc(100%-0.75rem)] w-1.5 cursor-ew-resize border-0 bg-transparent p-0',
          activeAxis === 'width' && 'bg-primary/40'
        )}
        aria-label={resizeWidthAria}
        title={resizeHint}
        onMouseDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onBegin('width', event)
        }}
        onDoubleClick={onReset}
      />
      <button
        type="button"
        className={cn(
          'hover:bg-primary/30 absolute bottom-0 left-3 z-20 h-1.5 w-[calc(100%-0.75rem)] cursor-ns-resize border-0 bg-transparent p-0',
          activeAxis === 'height' && 'bg-primary/40'
        )}
        aria-label={resizeHeightAria}
        title={resizeHint}
        onMouseDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onBegin('height', event)
        }}
        onDoubleClick={onReset}
      />
      <button
        type="button"
        className={cn(
          'absolute right-0 bottom-0 z-30 h-3.5 w-3.5 cursor-nwse-resize border-0 bg-transparent p-0',
          'before:border-border before:absolute before:right-1 before:bottom-1 before:h-2 before:w-2 before:border-r-2 before:border-b-2',
          activeAxis === 'both' && 'before:border-primary'
        )}
        aria-label={resizeAria}
        title={resizeHint}
        onMouseDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onBegin('both', event)
        }}
        onDoubleClick={onReset}
      />
    </>
  )
}
