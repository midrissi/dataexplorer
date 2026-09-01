import type { SidecarServerMessage } from '../protocol'
import type { ParsedAssistantChoices } from './chat-choice-parse'
import type { ChatTranscriptItem } from './chat-types'

export type ChatSessionPhase = 'idle' | 'running' | 'answered' | 'error' | 'approval' | 'choice'

export type PendingApproval = Extract<SidecarServerMessage, { type: 'approvalNeeded' }>
export type PendingChoice = Extract<SidecarServerMessage, { type: 'choiceNeeded' }>

export type SoftChoicePrompt = ParsedAssistantChoices & {
  /** Assistant message id that produced these options. */
  messageId: string
}

export type SessionTurnState = {
  phase: ChatSessionPhase
  statusText: string
  error: string | null
  pendingApproval: PendingApproval | null
  pendingChoice: PendingChoice | null
  softChoice: SoftChoicePrompt | null
  draftText: string
  thinkingText: string
  /** Model id for the in-flight turn (stamped onto steps). */
  activeModelId: string | null
}

export function createSessionTurnState(): SessionTurnState {
  return {
    phase: 'idle',
    statusText: '',
    error: null,
    pendingApproval: null,
    pendingChoice: null,
    softChoice: null,
    draftText: '',
    thinkingText: '',
    activeModelId: null,
  }
}

export function deriveSessionPhase(
  turn: SessionTurnState,
  items: ChatTranscriptItem[]
): ChatSessionPhase {
  if (turn.phase === 'running') return 'running'
  if (turn.phase === 'approval') return 'approval'
  if (turn.phase === 'choice') return 'choice'
  if (turn.phase === 'error') return 'error'
  if (turn.pendingApproval) return 'approval'
  if (turn.pendingChoice || turn.softChoice) return 'choice'
  if (turn.error) return 'error'
  const hasAssistant = items.some((item) => item.kind === 'assistant' && item.text.trim())
  return hasAssistant ? 'answered' : 'idle'
}
