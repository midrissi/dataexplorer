const LOG_SCROLL_ROOT =
  '[data-console-scroll], [data-console-scroll], [data-flow-log-scroll], [data-flow-log-scroll], [data-radix-scroll-area-viewport]'

function overflowY(el: HTMLElement): string {
  return getComputedStyle(el).overflowY
}

function isYScrollable(el: HTMLElement): boolean {
  const oy = overflowY(el)
  return oy === 'auto' || oy === 'scroll' || oy === 'overlay'
}

export function findLogScrollContainer(el: HTMLElement): HTMLElement | null {
  const marked = el.closest<HTMLElement>(LOG_SCROLL_ROOT)
  if (marked) {
    if (isYScrollable(marked)) return marked
    const viewport = marked.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]')
    if (viewport) return viewport
  }
  let node: HTMLElement | null = el.parentElement
  while (node) {
    if (isYScrollable(node)) return node
    node = node.parentElement
  }
  return null
}

export function extraScrollToRevealBottom(
  itemBottom: number,
  containerBottom: number,
  padding = 8
): number {
  return Math.max(0, itemBottom - (containerBottom - padding))
}

export function isLastIndexedLogRow(el: HTMLElement): boolean {
  const indexed = el.closest<HTMLElement>('[data-index], [data-index]')
  if (!indexed) {
    const item = el.closest('li')
    if (!item?.parentElement) return false
    const rows = [...item.parentElement.children].filter((node) => node.tagName === 'LI')
    return rows.at(-1) === item
  }
  const index = Number(indexed.getAttribute('data-index') ?? indexed.getAttribute('data-index'))
  if (!Number.isFinite(index)) return false
  const root = findLogScrollContainer(el) ?? indexed.parentElement
  if (!root) return false
  let max = index
  for (const node of root.querySelectorAll('[data-index], [data-index]')) {
    const n = Number(node.getAttribute('data-index') ?? node.getAttribute('data-index'))
    if (Number.isFinite(n) && n > max) max = n
  }
  return index === max
}

export function revealLogItemBottom(el: HTMLElement): void {
  const row = el.closest('li') ?? el
  const container = findLogScrollContainer(el)
  if (!container) {
    row.scrollIntoView({ block: 'end', behavior: 'auto' })
    return
  }
  const itemBox = row.getBoundingClientRect()
  const viewBox = container.getBoundingClientRect()
  const extra = extraScrollToRevealBottom(itemBox.bottom, viewBox.bottom)
  if (extra <= 0) return
  container.scrollTo({ top: container.scrollTop + extra, behavior: 'auto' })
}

/** Pin the row header near the top when a non-last entry overflows the viewport. */
export function pinLogItemHeader(el: HTMLElement): void {
  const container = findLogScrollContainer(el)
  if (!container) {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    return
  }
  const itemBox = el.getBoundingClientRect()
  const viewBox = container.getBoundingClientRect()
  const overflowsBottom = itemBox.bottom > viewBox.bottom - 4
  const overflowsTop = itemBox.top < viewBox.top + 4
  if (!overflowsBottom && !overflowsTop) return
  const nextTop = container.scrollTop + (itemBox.top - viewBox.top) - 4
  container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' })
}

export function syncLogItemScrollAfterExpand(
  el: HTMLElement,
  options: { isLast?: boolean; pinIfNotLast?: boolean } = {}
): void {
  const last = options.isLast ?? isLastIndexedLogRow(el)
  if (last) {
    revealLogItemBottom(el)
    return
  }
  if (options.pinIfNotLast) pinLogItemHeader(el)
}
