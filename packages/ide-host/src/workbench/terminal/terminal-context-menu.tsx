import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@4d/ui'
import {
  ClipboardPaste,
  Copy,
  Eraser,
  MessageSquarePlus,
  Plus,
  SquareSplitHorizontal,
  TextSelect,
  Trash2,
} from 'lucide-react'
import { type MouseEvent, useCallback, useState } from 'react'
import { useIdeTranslation } from '../../i18n/provider'
import { getIdeHostEnvironment } from '../../services/extension-environment'
import { useWorkbenchStore } from '../workbench-store'
import { useTerminalStore } from './terminal-store'
import { getTerminalXtermHost } from './terminal-xterm-host'

type MenuState = {
  x: number
  y: number
  hasSelection: boolean
}

export function useTerminalContextMenu(sessionId: string) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const setActiveSession = useTerminalStore((s) => s.setActiveSession)

  const open = useCallback(
    (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
      setActiveSession(sessionId)
      const host = getTerminalXtermHost(sessionId)
      setMenu({
        x: event.clientX,
        y: event.clientY,
        hasSelection: host?.hasSelection() ?? false,
      })
    },
    [sessionId, setActiveSession]
  )

  const close = useCallback(() => setMenu(null), [])

  return { menu, open, close }
}

export function TerminalContextMenu({
  sessionId,
  menu,
  onClose,
}: {
  sessionId: string
  menu: MenuState | null
  onClose: () => void
}) {
  const { t } = useIdeTranslation()
  const write = useTerminalStore((s) => s.write)
  const clearSession = useTerminalStore((s) => s.clearSession)
  const spawnSession = useTerminalStore((s) => s.spawnSession)
  const killSession = useTerminalStore((s) => s.killSession)
  const killAll = useTerminalStore((s) => s.killAll)
  const sessionCount = useTerminalStore((s) => s.sessions.size)
  const isDesktop = getIdeHostEnvironment() === 'desktop'
  const open = menu !== null

  const run = (action: () => void | Promise<void>) => {
    onClose()
    void action()
  }

  return (
    <DropdownMenu open={open} onOpenChange={(next) => !next && onClose()}>
      <DropdownMenuContent
        style={{
          position: 'fixed',
          left: menu?.x ?? 0,
          top: menu?.y ?? 0,
        }}
        className="min-w-48"
        collisionPadding={12}
        avoidCollisions
      >
        <DropdownMenuItem
          className="flex items-center gap-2"
          disabled={!menu?.hasSelection}
          onClick={() =>
            run(async () => {
              const text = getTerminalXtermHost(sessionId)?.getSelection() ?? ''
              if (!text) return
              try {
                await navigator.clipboard.writeText(text)
              } catch {
                // Clipboard may be denied; keep silent.
              }
            })
          }
        >
          <Copy className="size-4 shrink-0" aria-hidden />
          {t('terminal.copy')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center gap-2"
          disabled={!menu?.hasSelection}
          onClick={() =>
            run(() => {
              const text = getTerminalXtermHost(sessionId)?.getSelection() ?? ''
              if (!text.trim()) return
              void useWorkbenchStore
                .getState()
                .executeCommand('user.cline.addToChat', text)
                .catch(() => {
                  // Cline may be disabled / not registered.
                })
            })
          }
        >
          <MessageSquarePlus className="size-4 shrink-0" aria-hidden />
          {t('terminal.addToChat')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center gap-2"
          onClick={() =>
            run(async () => {
              try {
                const text = await navigator.clipboard.readText()
                if (text) await write(sessionId, text)
              } catch {
                // Clipboard may be denied; keep silent.
              }
              getTerminalXtermHost(sessionId)?.focus()
            })
          }
        >
          <ClipboardPaste className="size-4 shrink-0" aria-hidden />
          {t('terminal.paste')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center gap-2"
          onClick={() =>
            run(() => {
              getTerminalXtermHost(sessionId)?.selectAll()
              getTerminalXtermHost(sessionId)?.focus()
            })
          }
        >
          <TextSelect className="size-4 shrink-0" aria-hidden />
          {t('terminal.selectAll')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center gap-2"
          onClick={() =>
            run(() => {
              clearSession(sessionId)
              getTerminalXtermHost(sessionId)?.focus()
            })
          }
        >
          <Eraser className="size-4 shrink-0" aria-hidden />
          {t('terminal.clear')}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="flex items-center gap-2"
          disabled={!isDesktop}
          onClick={() =>
            run(async () => {
              await spawnSession({ split: true, splitBeside: sessionId })
            })
          }
        >
          <SquareSplitHorizontal className="size-4 shrink-0" aria-hidden />
          {t('terminal.split')}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center gap-2"
          disabled={!isDesktop}
          onClick={() => run(() => void spawnSession({}))}
        >
          <Plus className="size-4 shrink-0" aria-hidden />
          {t('terminal.new')}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="flex items-center gap-2 text-destructive focus:text-destructive"
          onClick={() => run(() => killSession(sessionId))}
        >
          <Trash2 className="size-4 shrink-0" aria-hidden />
          {t('terminal.kill')}
        </DropdownMenuItem>
        {sessionCount > 1 ? (
          <DropdownMenuItem
            className="flex items-center gap-2 text-destructive focus:text-destructive"
            onClick={() => run(() => killAll())}
          >
            <Trash2 className="size-4 shrink-0" aria-hidden />
            {t('terminal.killAll')}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
