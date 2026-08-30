import type { ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import type { BlameHoverSide } from './blame-hover-placement'
import { BLAME_HOVER_GAP } from './blame-hover-placement'

/** Positions the blame commit card, flipping when it would collide with the viewport. */
export function BlameHoverOverlay({
  top,
  left,
  side,
  onSizeChange,
  children,
}: {
  top: number
  left: number
  side: BlameHoverSide
  onSizeChange?: (width: number, height: number) => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !onSizeChange) return
    const report = () => {
      onSizeChange(el.offsetWidth, el.offsetHeight)
    }
    report()
    const observer = new ResizeObserver(report)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onSizeChange])

  const transform =
    side === 'above'
      ? `translate(0, calc(-100% - ${BLAME_HOVER_GAP}px))`
      : `translate(0, ${BLAME_HOVER_GAP}px)`

  return (
    <div className="pointer-events-none absolute z-50" style={{ top, left, transform }}>
      <div ref={ref} className="pointer-events-auto">
        {children}
      </div>
    </div>
  )
}
