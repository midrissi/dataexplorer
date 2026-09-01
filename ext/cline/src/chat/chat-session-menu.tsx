import {
  Button,
  cn,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@4d/ui'
import { History, MessageSquarePlus, Plus, Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChatSessionRow } from './chat-session-row'
import type { ChatSession, ChatSessionPhase } from './chat-session-store'
import { filterChatSessions, groupChatSessions } from './group-chat-sessions'

export function ChatSessionMenu({
  sessions,
  activeId,
  sessionPhases,
  labels,
  onSelect,
  onCreate,
  onDelete,
  onToggleFavorite,
}: {
  sessions: ChatSession[]
  activeId: string
  sessionPhases: Record<string, ChatSessionPhase>
  labels: {
    sessions: string
    newSession: string
    deleteSession: string
    empty: string
    search: string
    favorites: string
    recent: string
    favorite: string
    unfavorite: string
    noMatches: string
    statusRunning: string
    statusAnswered: string
    statusError: string
    statusApproval: string
  }
  onSelect: (id: string) => void
  onCreate: () => void
  onDelete: (id: string) => void
  onToggleFavorite: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const active = sessions.find((session) => session.id === activeId) ?? sessions[0]

  const grouped = useMemo(() => {
    const filtered = filterChatSessions(sessions, query)
    return groupChatSessions(filtered)
  }, [sessions, query])

  const hasFavorites = grouped.favorites.length > 0
  const hasRecent = grouped.recent.length > 0
  const isEmpty = sessions.length === 0
  const noMatches = !isEmpty && !hasFavorites && !hasRecent

  const rowLabels = {
    favorite: labels.favorite,
    unfavorite: labels.unfavorite,
    deleteSession: labels.deleteSession,
    statusRunning: labels.statusRunning,
    statusAnswered: labels.statusAnswered,
    statusError: labels.statusError,
    statusApproval: labels.statusApproval,
  }

  const selectAndClose = (id: string) => {
    onSelect(id)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className="flex min-w-0 items-center gap-0.5">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setQuery('')
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex h-7 min-w-0 max-w-[12rem] items-center gap-1.5 rounded-md px-1.5',
              'border border-transparent bg-primary/8 text-[11px] text-foreground',
              'transition-[background-color,border-color] duration-150',
              'hover:border-primary/20 hover:bg-primary/12',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
            aria-label={labels.sessions}
          >
            {active?.favorite ? (
              <Star className="size-3.5 shrink-0 fill-current text-warning" aria-hidden />
            ) : (
              <History className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <span className="min-w-0 truncate font-medium">{active?.title ?? labels.sessions}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-72 overflow-hidden border-border/80 p-0 shadow-lg"
        >
          <div className="border-border/60 border-b bg-muted/20 px-2.5 py-1.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="font-medium text-[10px] text-muted-foreground uppercase tracking-[0.08em]">
                {labels.sessions}
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-5 gap-0.5 px-1 text-[10px] text-primary hover:text-primary"
                onClick={() => {
                  onCreate()
                  setOpen(false)
                  setQuery('')
                }}
              >
                <Plus className="size-3" aria-hidden />
                {labels.newSession}
              </Button>
            </div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-1.5 size-3 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={labels.search}
                className="h-6 border-border/70 bg-background pl-6 text-[11px]"
                aria-label={labels.search}
              />
            </div>
          </div>

          {isEmpty ? (
            <div className="flex flex-col items-center gap-1.5 px-3 py-5 text-center">
              <div className="flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <MessageSquarePlus className="size-3.5" aria-hidden />
              </div>
              <p className="text-[11px] text-muted-foreground">{labels.empty}</p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-6 gap-1 text-[11px]"
                onClick={() => {
                  onCreate()
                  setOpen(false)
                }}
              >
                <Plus className="size-3" aria-hidden />
                {labels.newSession}
              </Button>
            </div>
          ) : noMatches ? (
            <p className="px-3 py-4 text-center text-[11px] text-muted-foreground">
              {labels.noMatches}
            </p>
          ) : (
            <ScrollArea className="max-h-80">
              <div className="space-y-1.5 p-1">
                {hasFavorites ? (
                  <section aria-label={labels.favorites}>
                    <div className="mb-0.5 flex items-center gap-1 px-1.5 py-0.5">
                      <Star className="size-2.5 fill-current text-warning" aria-hidden />
                      <p className="font-medium text-[9px] text-muted-foreground uppercase tracking-wide">
                        {labels.favorites}
                      </p>
                      <span className="text-[9px] text-muted-foreground/80 tabular-nums">
                        {grouped.favorites.length}
                      </span>
                    </div>
                    <ul className="space-y-px">
                      {grouped.favorites.map((session) => (
                        <ChatSessionRow
                          key={session.id}
                          session={session}
                          selected={session.id === activeId}
                          phase={sessionPhases[session.id] ?? 'idle'}
                          labels={rowLabels}
                          onSelect={() => selectAndClose(session.id)}
                          onToggleFavorite={() => onToggleFavorite(session.id)}
                          onDelete={() => onDelete(session.id)}
                        />
                      ))}
                    </ul>
                  </section>
                ) : null}

                {hasRecent ? (
                  <section aria-label={labels.recent}>
                    {hasFavorites ? (
                      <div className="mb-0.5 flex items-center gap-1 px-1.5 py-0.5">
                        <History className="size-2.5 text-muted-foreground" aria-hidden />
                        <p className="font-medium text-[9px] text-muted-foreground uppercase tracking-wide">
                          {labels.recent}
                        </p>
                        <span className="text-[9px] text-muted-foreground/80 tabular-nums">
                          {grouped.recent.length}
                        </span>
                      </div>
                    ) : null}
                    <ul className="space-y-px">
                      {grouped.recent.map((session) => (
                        <ChatSessionRow
                          key={session.id}
                          session={session}
                          selected={session.id === activeId}
                          phase={sessionPhases[session.id] ?? 'idle'}
                          labels={rowLabels}
                          onSelect={() => selectAndClose(session.id)}
                          onToggleFavorite={() => onToggleFavorite(session.id)}
                          onDelete={() => onDelete(session.id)}
                        />
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            </ScrollArea>
          )}
        </PopoverContent>
      </Popover>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 shrink-0 text-muted-foreground"
            aria-label={labels.newSession}
            onClick={onCreate}
          >
            <Plus className="size-3.5" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{labels.newSession}</TooltipContent>
      </Tooltip>
    </div>
  )
}
