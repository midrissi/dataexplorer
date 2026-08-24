import { type RefObject, useLayoutEffect } from 'react'
import { syncLogItemScrollAfterExpand } from '~/lib/scroll-log-item-on-expand'

export function useScrollLogItemOnExpand(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  options: { isLast?: boolean; pinIfNotLast?: boolean } = {}
): void {
  const { isLast, pinIfNotLast = false } = options

  useLayoutEffect(() => {
    if (!open) return
    const el = ref.current
    if (!el) return

    const apply = () => syncLogItemScrollAfterExpand(el, { isLast, pinIfNotLast })
    const sync = () => {
      apply()
      requestAnimationFrame(() => requestAnimationFrame(apply))
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [open, isLast, pinIfNotLast, ref])
}
