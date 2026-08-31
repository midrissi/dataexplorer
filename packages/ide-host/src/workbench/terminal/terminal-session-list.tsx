import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { AlertTriangle, SquareSplitHorizontal, TerminalSquare, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { useIdeTranslation } from '../../i18n/provider'
import { isTerminalSessionListCompact } from '../../lib/workbench-layout-defaults'
import { getIdeHostEnvironment } from '../../services/extension-environment'
import { useWorkbenchStore } from '../workbench-store'
import { collectLayoutSessionIds, type TerminalGroup } from './terminal-layout'
import { type TerminalSession, useTerminalStore } from './terminal-store'

type SessionRow =
  | { kind: 'single'; session: TerminalSession; groupId?: string }
  | {
      kind: 'group'
      sessionIds: string[]
      groupId: string
    }

function shellBase(shell: string): string {
  const name = shell.replace(/\\/g, '/').split('/').pop() ?? shell
  return name.replace(/\.exe$/i, '')
}

function cwdBase(cwd: string): string {
  const parts = cwd.replace(/\\/g, '/').split('/').filter(Boolean)
  return parts[parts.length - 1] ?? cwd
}

function buildRows(sessions: Map<string, TerminalSession>, groups: TerminalGroup[]): SessionRow[] {
  const rows: SessionRow[] = []
  const inLayout = new Set<string>()

  for (const group of groups) {
    const ids = collectLayoutSessionIds(group.layout)
    for (const id of ids) inLayout.add(id)
    if (ids.length > 1) {
      rows.push({ kind: 'group', sessionIds: ids, groupId: group.id })
    } else if (ids.length === 1) {
      const only = ids[0]
      const session = only ? sessions.get(only) : undefined
      if (session) rows.push({ kind: 'single', session, groupId: group.id })
    }
  }

  for (const session of sessions.values()) {
    if (inLayout.has(session.id)) continue
    rows.push({ kind: 'single', session })
  }
  return rows
}

/** CSS tree rails — continuous vertical stem across split-group rows. */
function TreeGuide({ index, total }: { index: number; total: number }) {
  const isLast = index === total - 1
  const isFirst = index === 0
  return (
    <span className="relative mr-0.5 w-2.5 shrink-0 self-stretch" aria-hidden>
      {/* Vertical stem: full height except last row stops at the tee */}
      <span
        className={cn(
          'absolute left-[3px] w-px bg-border',
          isFirst ? 'top-1/2' : 'top-0',
          isLast ? 'h-1/2' : 'bottom-0'
        )}
      />
      {/* Horizontal tee toward the icon */}
      <span className="absolute top-1/2 right-0 left-[3px] h-px bg-border" />
    </span>
  )
}

function SessionLabel({
  session,
  active,
  compact,
  treeIndex,
  treeTotal,
  canSplit,
  onSelect,
  onSplit,
  onKill,
}: {
  session: TerminalSession
  active: boolean
  compact: boolean
  treeIndex?: number
  treeTotal?: number
  canSplit: boolean
  onSelect: () => void
  onSplit: () => void
  onKill: () => void
}) {
  const { t } = useIdeTranslation()
  const shell = shellBase(session.shell)
  const cwd = cwdBase(session.cwd)
  const inTree = treeIndex != null && treeTotal != null && treeTotal > 1
  const label = `${shell} ${cwd}`

  const selectButton = (
    <button
      type="button"
      className={cn(
        'flex min-w-0 flex-1 items-center text-left',
        compact ? 'justify-center px-0.5 py-1' : 'gap-1 px-1.5 py-1'
      )}
      aria-current={active ? 'true' : undefined}
      aria-label={label}
      onClick={onSelect}
    >
      {inTree && !compact ? <TreeGuide index={treeIndex} total={treeTotal} /> : null}
      <TerminalSquare
        className={cn(
          'size-3.5 shrink-0',
          session.exited ? 'text-amber-500' : active ? 'text-foreground' : 'text-muted-foreground'
        )}
        aria-hidden
      />
      {compact ? null : (
        <span className="min-w-0 flex-1 truncate">
          <span
            className={cn('font-medium', session.exited && 'text-amber-600 dark:text-amber-400')}
          >
            {shell}
          </span>{' '}
          <span className="text-muted-foreground">{cwd}</span>
        </span>
      )}
      {!compact && session.exited ? (
        <AlertTriangle
          className="size-3 shrink-0 text-amber-500 group-focus-within:hidden group-hover:hidden"
          aria-hidden
        />
      ) : null}
    </button>
  )

  return (
    <div
      className={cn(
        'group relative flex w-full items-center rounded-sm text-[11px] transition-colors',
        compact ? 'justify-center' : 'gap-0.5 pr-0.5',
        active
          ? 'bg-muted text-foreground'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        session.exited && !active && 'opacity-80'
      )}
    >
      {inTree && compact ? (
        <span
          aria-hidden
          className={cn(
            'absolute left-0 w-px bg-border',
            treeIndex === 0 ? 'top-1/2' : 'top-0',
            treeIndex === (treeTotal ?? 1) - 1 ? 'h-1/2' : 'bottom-0'
          )}
        />
      ) : null}
      {compact ? (
        <Tooltip>
          <TooltipTrigger asChild>{selectButton}</TooltipTrigger>
          <TooltipContent side="left">{label}</TooltipContent>
        </Tooltip>
      ) : (
        selectButton
      )}
      {compact ? null : (
        <div className="flex shrink-0 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="iconXs"
                className="text-muted-foreground hover:text-foreground"
                aria-label={t('terminal.split')}
                disabled={!canSplit}
                onClick={(event) => {
                  event.stopPropagation()
                  onSplit()
                }}
              >
                <SquareSplitHorizontal aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">{t('terminal.split')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="iconXs"
                className="text-muted-foreground hover:text-destructive"
                aria-label={t('terminal.kill')}
                onClick={(event) => {
                  event.stopPropagation()
                  onKill()
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">{t('terminal.kill')}</TooltipContent>
          </Tooltip>
        </div>
      )}
    </div>
  )
}

export function TerminalSessionList() {
  const { t } = useIdeTranslation()
  const sessions = useTerminalStore((s) => s.sessions)
  const activeSessionId = useTerminalStore((s) => s.activeSessionId)
  const setActiveSession = useTerminalStore((s) => s.setActiveSession)
  const spawnSession = useTerminalStore((s) => s.spawnSession)
  const killSession = useTerminalStore((s) => s.killSession)
  const groups = useTerminalStore((s) => s.groups)
  const width = useWorkbenchStore((s) => s.terminalSessionListWidth)
  const compact = isTerminalSessionListCompact(width)
  const canSplit = getIdeHostEnvironment() === 'desktop'

  const rows = useMemo(() => buildRows(sessions, groups), [sessions, groups])

  if (sessions.size === 0) return null

  const focusSession = (sessionId: string) => {
    // Switches active group when the session lives in another group (keeps split trees).
    setActiveSession(sessionId)
    window.dispatchEvent(new CustomEvent('ide-terminal-focus', { detail: { sessionId } }))
  }

  const splitBeside = (sessionId: string) => {
    setActiveSession(sessionId)
    void spawnSession({ split: true, splitBeside: sessionId })
  }

  return (
    <aside
      className="flex shrink-0 flex-col overflow-y-auto overflow-x-hidden bg-muted py-1"
      style={{ width }}
      aria-label={t('terminal.sessionList')}
    >
      <TooltipProvider>
        <div className={cn('flex flex-col gap-0.5', compact ? 'px-0.5' : 'px-1')}>
          {rows.map((row, rowIndex) => {
            const groupId = row.kind === 'group' ? row.groupId : row.groupId
            const prev = rowIndex > 0 ? rows[rowIndex - 1] : undefined
            const prevGroupId = prev
              ? prev.kind === 'group'
                ? prev.groupId
                : prev.groupId
              : undefined
            const showSep =
              rowIndex > 0 && prevGroupId != null && groupId != null && prevGroupId !== groupId

            if (row.kind === 'single') {
              return (
                <div
                  key={row.session.id}
                  className={showSep ? 'mt-1 border-border/60 border-t pt-1' : undefined}
                >
                  <SessionLabel
                    session={row.session}
                    active={row.session.id === activeSessionId}
                    compact={compact}
                    canSplit={canSplit}
                    onSelect={() => focusSession(row.session.id)}
                    onSplit={() => splitBeside(row.session.id)}
                    onKill={() => void killSession(row.session.id)}
                  />
                </div>
              )
            }
            return (
              <div
                key={row.groupId}
                className={cn('flex flex-col', showSep && 'mt-1 border-border/60 border-t pt-1')}
              >
                {row.sessionIds.map((id, index) => {
                  const session = sessions.get(id)
                  if (!session) return null
                  return (
                    <SessionLabel
                      key={id}
                      session={session}
                      active={id === activeSessionId}
                      compact={compact}
                      treeIndex={index}
                      treeTotal={row.sessionIds.length}
                      canSplit={canSplit}
                      onSelect={() => focusSession(id)}
                      onSplit={() => splitBeside(id)}
                      onKill={() => void killSession(id)}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </TooltipProvider>
    </aside>
  )
}
