import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { Bot } from 'lucide-react'
import type { SidecarUsagePayload } from '../protocol'
import { ChatSessionMenu } from './chat-session-menu'
import type { ChatSession, ChatSessionPhase } from './chat-session-store'

function formatTokens(n: number): string {
  if (n < 1_000) return String(n)
  if (n < 10_000) return `${(n / 1_000).toFixed(1)}k`
  if (n < 1_000_000) return `${Math.round(n / 1_000)}k`
  return `${(n / 1_000_000).toFixed(1)}M`
}

function formatCost(cost: number | undefined): string {
  if (cost == null || !Number.isFinite(cost)) return ''
  if (cost < 0.01) return `$${cost.toFixed(4)}`
  return `$${cost.toFixed(2)}`
}

function UsageMeter({
  usage,
  showCost,
  label,
}: {
  usage: SidecarUsagePayload | null
  showCost: boolean
  label: string
}) {
  if (!usage) return null
  const total = usage.inputTokens + usage.outputTokens
  if (total <= 0 && usage.modelCalls <= 0) return null
  const cost = showCost ? formatCost(usage.estimatedCostUsd ?? usage.costPerTaskUsd) : ''
  const text = [formatTokens(total), cost].filter(Boolean).join(' · ')
  const detail = [
    `in ${formatTokens(usage.inputTokens)}`,
    usage.cachedInputTokens ? `cached ${formatTokens(usage.cachedInputTokens)}` : null,
    `out ${formatTokens(usage.outputTokens)}`,
    `${usage.modelCalls} calls`,
    `${usage.toolCalls} tools`,
    usage.role ? `role ${usage.role}` : null,
    usage.modelId ? usage.modelId : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="shrink-0 truncate border-0 bg-transparent p-0 text-left text-[10px] text-muted-foreground tabular-nums"
          aria-label={label}
        >
          {text}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs text-xs">
        {detail}
      </TooltipContent>
    </Tooltip>
  )
}

export function ChatHeader({
  status,
  usage,
  showCost,
  usageLabel,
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
  usage: SidecarUsagePayload | null
  showCost: boolean
  usageLabel: string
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
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <UsageMeter usage={usage} showCost={showCost} label={usageLabel} />
            <span className="truncate text-[10px] text-muted-foreground">{status}</span>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
