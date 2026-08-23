import { Button } from '@4d/ui'
import { ArrowDown } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isChatScrollNearBottom } from './chat-scroll'

const SMOOTH_SCROLL_SETTLE_MS = 320

export function ChatMessageScroll({
  children,
  dependencyKey,
  scrollToBottomKey,
}: {
  children: ReactNode
  dependencyKey: string
  scrollToBottomKey?: number
}) {
  const { t } = useTranslation()
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const programmaticScrollRef = useRef(false)
  const settleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [showJump, setShowJump] = useState(false)

  const clearSettleTimeout = useCallback(() => {
    if (settleTimeoutRef.current == null) return
    clearTimeout(settleTimeoutRef.current)
    settleTimeoutRef.current = null
  }, [])

  const syncFromViewport = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport || programmaticScrollRef.current) return
    const atBottom = isChatScrollNearBottom(
      viewport.scrollTop,
      viewport.clientHeight,
      viewport.scrollHeight
    )
    setShowJump(!atBottom)
    stickToBottomRef.current = atBottom
  }, [])

  const endProgrammaticScroll = useCallback(() => {
    programmaticScrollRef.current = false
    const viewport = viewportRef.current
    if (!viewport) return
    const atBottom = isChatScrollNearBottom(
      viewport.scrollTop,
      viewport.clientHeight,
      viewport.scrollHeight
    )
    setShowJump(!atBottom)
    if (atBottom) stickToBottomRef.current = true
  }, [])

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      const viewport = viewportRef.current
      if (!viewport) return
      stickToBottomRef.current = true
      setShowJump(false)
      clearSettleTimeout()
      programmaticScrollRef.current = true
      viewport.scrollTo({ top: viewport.scrollHeight, behavior })
      if (behavior === 'auto') {
        programmaticScrollRef.current = false
        return
      }
      settleTimeoutRef.current = setTimeout(() => {
        settleTimeoutRef.current = null
        const latest = viewportRef.current
        if (latest && stickToBottomRef.current) {
          latest.scrollTo({ top: latest.scrollHeight, behavior: 'auto' })
        }
        endProgrammaticScroll()
      }, SMOOTH_SCROLL_SETTLE_MS)
    },
    [clearSettleTimeout, endProgrammaticScroll]
  )

  useEffect(() => () => clearSettleTimeout(), [clearSettleTimeout])

  useEffect(() => {
    if (scrollToBottomKey == null || scrollToBottomKey <= 0) return
    scrollToBottom('auto')
  }, [scrollToBottomKey, scrollToBottom])

  const handleContentResize = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    if (stickToBottomRef.current) {
      programmaticScrollRef.current = true
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'auto' })
      programmaticScrollRef.current = false
      setShowJump(false)
      return
    }
    syncFromViewport()
  }, [syncFromViewport])

  useEffect(() => {
    const content = contentRef.current
    if (!content) return
    const observer = new ResizeObserver(handleContentResize)
    observer.observe(content)
    return () => observer.disconnect()
  }, [handleContentResize])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    syncFromViewport()
    viewport.addEventListener('scroll', syncFromViewport, { passive: true })
    return () => viewport.removeEventListener('scroll', syncFromViewport)
  }, [syncFromViewport])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    void dependencyKey
    if (!stickToBottomRef.current) {
      syncFromViewport()
      return
    }
    programmaticScrollRef.current = true
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'auto' })
    programmaticScrollRef.current = false
    setShowJump(false)
  }, [dependencyKey, syncFromViewport])

  return (
    <div className="relative h-0 min-h-0 flex-1">
      <div
        ref={viewportRef}
        className="h-full overflow-y-auto overflow-x-hidden overscroll-contain"
        aria-live="polite"
      >
        <div ref={contentRef}>{children}</div>
      </div>
      {showJump ? (
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="absolute right-3 bottom-3 z-10 bg-background shadow-xs"
          aria-label={t('assistant.chat.scrollToBottom')}
          onClick={() => scrollToBottom('smooth')}
        >
          <ArrowDown aria-hidden />
        </Button>
      ) : null}
    </div>
  )
}
