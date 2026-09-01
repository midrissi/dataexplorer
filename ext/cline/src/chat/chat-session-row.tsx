import { cn } from '@4d/ui'
import { AlertCircle, CheckCircle2, Loader2, PauseCircle, Star, Trash2 } from 'lucide-react'
import type { ChatSession, ChatSessionPhase } from './chat-session-store'
import { formatSessionUpdatedAt } from './format-session-updated-at'

function SessionStatusIcon({ phase, label }: { phase: ChatSessionPhase; label: string }) {
  if (phase === 'idle') return null
  const className = 'size-3 shrink-0'
  const icon =
    phase === 'running' ? (
      <Loader2 className={cn(className, 'animate-spin text-primary')} aria-hidden />
    ) : phase === 'answered' ? (
      <CheckCircle2
        className={cn(className, 'text-emerald-600 dark:text-emerald-400')}
        aria-hidden
      />
    ) : phase === 'error' ? (
      <AlertCircle className={cn(className, 'text-destructive')} aria-hidden />
    ) : phase === 'approval' || phase === 'choice' ? (
      <PauseCircle className={cn(className, 'text-amber-600 dark:text-amber-400')} aria-hidden />
    ) : null
  if (!icon) return null
  return (
    <span className="inline-flex shrink-0 items-center" title={label}>
      {icon}
    </span>
  )
}

export function ChatSessionRow({
  session,
  selected,
  phase,
  labels,
  onSelect,
  onToggleFavorite,
  onDelete,
}: {
  session: ChatSession
  selected: boolean
  phase: ChatSessionPhase
  labels: {
    favorite: string
    unfavorite: string
    deleteSession: string
    statusRunning: string
    statusAnswered: string
    statusError: string
    statusApproval: string
  }
  onSelect: () => void
  onToggleFavorite: () => void
  onDelete: () => void
}) {
  const messageCount = session.items.filter(
    (item) => item.kind === 'user' || item.kind === 'assistant'
  ).length

  const statusLabel =
    phase === 'running'
      ? labels.statusRunning
      : phase === 'answered'
        ? labels.statusAnswered
        : phase === 'error'
          ? labels.statusError
          : phase === 'approval' || phase === 'choice'
            ? labels.statusApproval
            : ''

  return (
    <li
      className={cn(
        'group relative flex items-center gap-0 rounded-sm border border-transparent',
        'transition-[background-color,border-color] duration-150',
        selected
          ? 'border-primary/20 border-l-2 border-l-primary bg-primary/8'
          : 'hover:bg-muted/70'
      )}
    >
      <button
        type="button"
        className={cn(
          'flex size-7 shrink-0 items-center justify-center rounded-sm',
          'text-muted-foreground transition-colors duration-150',
          'hover:text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          session.favorite && 'text-warning'
        )}
        aria-label={session.favorite ? labels.unfavorite : labels.favorite}
        aria-pressed={session.favorite}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onToggleFavorite()
        }}
      >
        <Star className={cn('size-3', session.favorite && 'fill-current')} aria-hidden />
      </button>

      <button
        type="button"
        className="min-w-0 flex-1 py-1 pr-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onSelect}
      >
        <div className="flex min-w-0 items-center gap-1">
          <p className="min-w-0 flex-1 truncate font-medium text-[11px] text-foreground leading-none">
            {session.title}
          </p>
          <SessionStatusIcon phase={phase} label={statusLabel} />
        </div>
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[10px] text-muted-foreground leading-none">
          <span className="truncate">{formatSessionUpdatedAt(session.updatedAt)}</span>
          <span className="text-border" aria-hidden>
            ·
          </span>
          <span className="shrink-0 capitalize">{session.mode}</span>
          {messageCount > 0 ? (
            <>
              <span className="text-border" aria-hidden>
                ·
              </span>
              <span className="shrink-0 tabular-nums">{messageCount}</span>
            </>
          ) : null}
        </div>
      </button>

      <button
        type="button"
        className={cn(
          'size-7 shrink-0 rounded-sm text-muted-foreground',
          'opacity-0 transition-opacity duration-150',
          'hover:bg-destructive/10 hover:text-destructive',
          'focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'group-focus-within:opacity-100 group-hover:opacity-100'
        )}
        aria-label={labels.deleteSession}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onDelete()
        }}
      >
        <Trash2 className="mx-auto size-3" aria-hidden />
      </button>
    </li>
  )
}
