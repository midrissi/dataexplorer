import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clampDialogSize,
  type DialogResizeAxis,
  type DialogSize,
  filePickerSizeBounds,
} from './dialog-resize'

export function useDialogPointerResize(initial: DialogSize, onCommit?: (size: DialogSize) => void) {
  const [size, setSize] = useState(initial)
  const [axis, setAxis] = useState<DialogResizeAxis | null>(null)
  const [start, setStart] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const onCommitRef = useRef(onCommit)
  onCommitRef.current = onCommit

  const apply = useCallback((next: DialogSize) => {
    setSize(clampDialogSize(next, filePickerSizeBounds()))
  }, [])

  const beginResize = useCallback(
    (nextAxis: DialogResizeAxis, event: { clientX: number; clientY: number }) => {
      setStart({ x: event.clientX, y: event.clientY, width: size.width, height: size.height })
      setAxis(nextAxis)
    },
    [size.height, size.width]
  )

  useEffect(() => {
    if (!axis) return
    const nextFromPointer = (event: MouseEvent) => ({
      width: axis === 'height' ? start.width : start.width + (event.clientX - start.x),
      height: axis === 'width' ? start.height : start.height + (event.clientY - start.y),
    })
    const onMove = (event: MouseEvent) => {
      apply(nextFromPointer(event))
    }
    const onUp = (event: MouseEvent) => {
      const next = clampDialogSize(nextFromPointer(event), filePickerSizeBounds())
      apply(next)
      onCommitRef.current?.(next)
      setAxis(null)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    document.body.style.cursor =
      axis === 'width' ? 'ew-resize' : axis === 'height' ? 'ns-resize' : 'nwse-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [apply, axis, start])

  useEffect(() => {
    const onWindowResize = () => {
      setSize((current) => clampDialogSize(current, filePickerSizeBounds()))
    }
    window.addEventListener('resize', onWindowResize)
    return () => window.removeEventListener('resize', onWindowResize)
  }, [])

  return { size, axis, beginResize, apply }
}
