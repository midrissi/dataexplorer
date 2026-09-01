import { TooltipProvider } from '@4d/ui'
import { Bot } from 'lucide-react'
import { ChatSessionMenu } from './chat-session-menu'
import type { ChatSession, ChatSessionPhase } from './chat-session-store'

export function ChatHeader({
  status,
  sessions,
  activeSessionId,
  sessionPhases,
  sessionLabels,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onToggleFavorite,
}: {
  status: string
  sessions: ChatSession[]
  activeSessionId: string
  sessionPhases: Record<string, ChatSessionPhase>
  sessionLabels: {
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
  onSelectSession: (id: string) => void
  onCreateSession: () => void
  onDeleteSession: (id: string) => void
  onToggleFavorite: (id: string) => void
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="shrink-0 border-border border-b bg-muted/15 p-2">
        <div className="flex items-center gap-1">
          <Bot className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <ChatSessionMenu
            sessions={sessions}
            activeId={activeSessionId}
            sessionPhases={sessionPhases}
            labels={sessionLabels}
            onSelect={onSelectSession}
            onCreate={onCreateSession}
            onDelete={onDeleteSession}
            onToggleFavorite={onToggleFavorite}
          />
          <span className="ml-auto truncate text-[10px] text-muted-foreground">{status}</span>
        </div>
      </div>
    </TooltipProvider>
  )
}
