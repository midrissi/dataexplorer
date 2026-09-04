import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const NEAR_BOTTOM_PX = 64

function viewportFromRoot(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null
  return root.querySelector('[data-radix-scroll-area-viewport]')
}

/**
 * Auto-scroll a Radix ScrollArea viewport to the bottom while the user is
 * “stuck” there. Scrolling up pauses follow; a floating jump control appears.
 */
export function useChatStickToBottom(_options: {
  /** Bumps when streamed / appended content should follow the bottom. */
  contentKey: string
  /** Resets stick-to-bottom (session switch or new user turn). */
  resetKey: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const scrollToBottom = useCallback(() => {
    const viewport = viewportFromRoot(rootRef.current)
    if (!viewport) return
    viewport.scrollTop = viewport.scrollHeight
  }, [])

  const jumpToBottom = useCallback(() => {
    stickRef.current = true
    setShowJump(false)
    requestAnimationFrame(() => {
      scrollToBottom()
    })
  }, [scrollToBottom])

  useEffect(() => {
    const viewport = viewportFromRoot(rootRef.current)
    if (!viewport) return

    const onScroll = () => {
      const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight
      const nearBottom = distance < NEAR_BOTTOM_PX
      stickRef.current = nearBottom
      setShowJump(!nearBottom)
    }

    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => viewport.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    stickRef.current = true
    setShowJump(false)
    const frame = requestAnimationFrame(() => {
      scrollToBottom()
    })
    return () => cancelAnimationFrame(frame)
  }, [scrollToBottom])

  useLayoutEffect(() => {
    if (!stickRef.current) return
    scrollToBottom()
  }, [scrollToBottom])

  return { rootRef, showJump, jumpToBottom }
}
