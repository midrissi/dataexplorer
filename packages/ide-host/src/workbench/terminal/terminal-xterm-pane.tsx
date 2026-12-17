import { cn } from '@4d/ui'
import { useEffect, useRef } from 'react'
import { useNativeBridge } from '../../providers/native-bridge-context'
import { useIdeTheme, useIdeThemeName } from '../../providers/theme-provider'
import { TerminalContextMenu, useTerminalContextMenu } from './terminal-context-menu'
import { useTerminalStore } from './terminal-store'
import {
  acquireTerminalXtermHost,
  getTerminalXtermHost,
  refitTerminalXtermHost,
  setTerminalXtermTheme,
  takeSealedScrollback,
} from './terminal-xterm-host'

interface TerminalXtermPaneProps {
  sessionId: string
  active: boolean
  className?: string
}

export function TerminalXtermPane({ sessionId, active, className }: TerminalXtermPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const bridge = useNativeBridge()
  const { theme } = useIdeTheme()
  const { themeName } = useIdeThemeName()
  const exited = useTerminalStore((s) => s.sessions.get(sessionId)?.exited ?? false)
  const write = useTerminalStore((s) => s.write)
  const resize = useTerminalStore((s) => s.resize)
  const setActiveSession = useTerminalStore((s) => s.setActiveSession)
  const { menu, open, close } = useTerminalContextMenu(sessionId)

  useEffect(() => {
    const el = containerRef.current
    if (!el || !bridge?.ptySubscribeData) return

    let cancelled = false
    const ptySubscribeData = bridge.ptySubscribeData
    const mountTheme =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
        ? 'dark'
        : 'light'

    void (async () => {
      const session = useTerminalStore.getState().sessions.get(sessionId)
      const host = await acquireTerminalXtermHost(sessionId, mountTheme, {
        onData: (data) => {
          void write(sessionId, data)
        },
        onPtyData: (handler) => ptySubscribeData(sessionId, handler),
        cols: session?.cols,
        rows: session?.rows,
      })
      if (cancelled || !containerRef.current) return
      // Prefer sealed restore copy (not polluted by shell-init appends).
      const scrollback =
        takeSealedScrollback(sessionId) ??
        useTerminalStore.getState().sessions.get(sessionId)?.scrollback ??
        ''
      host.mount(
        containerRef.current,
        (cols, rows) => {
          void resize(sessionId, cols, rows)
        },
        scrollback
      )
    })()

    return () => {
      cancelled = true
      getTerminalXtermHost(sessionId)?.unmount()
    }
  }, [sessionId, bridge, write, resize])

  useEffect(() => {
    // themeName: re-read CSS tokens when the color theme changes at the same mode.
    void themeName
    setTerminalXtermTheme(sessionId, theme)
  }, [sessionId, theme, themeName])

  useEffect(() => {
    const onFocus = (event: Event) => {
      const detail = (event as CustomEvent<{ sessionId: string }>).detail
      if (detail?.sessionId === sessionId) {
        getTerminalXtermHost(sessionId)?.focus()
      }
    }
    window.addEventListener('ide-terminal-focus', onFocus)
    return () => window.removeEventListener('ide-terminal-focus', onFocus)
  }, [sessionId])

  useEffect(() => {
    if (active && !exited) {
      const id = requestAnimationFrame(() => {
        refitTerminalXtermHost(sessionId)
        getTerminalXtermHost(sessionId)?.focus()
      })
      return () => cancelAnimationFrame(id)
    }
  }, [active, exited, sessionId])

  return (
    <section
      aria-label={sessionId}
      tabIndex={-1}
      className={cn(
        'bg-background relative h-full min-h-0 min-w-0 flex-1 overflow-hidden',
        className
      )}
      data-terminal-session={sessionId}
      onMouseDown={() => setActiveSession(sessionId)}
      onContextMenu={open}
    >
      <div ref={containerRef} className="h-full w-full overflow-hidden p-1" />
      <TerminalContextMenu sessionId={sessionId} menu={menu} onClose={close} />
    </section>
  )
}
