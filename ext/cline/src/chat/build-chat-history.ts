import type { ChatTranscriptItem } from './chat-types'

export type ChatHistoryTurn = {
  role: 'user' | 'assistant' | 'tool'
  text: string
}

const MAX_HISTORY_TURNS = 40
const MAX_TURN_CHARS = 4_000

function clip(text: string, max = MAX_TURN_CHARS): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (cleaned.length <= max) return cleaned
  return `${cleaned.slice(0, max - 1)}…`
}

/** Prior turns for the sidecar — excludes the message currently being sent. */
export function buildChatHistory(items: ChatTranscriptItem[]): ChatHistoryTurn[] {
  const turns: ChatHistoryTurn[] = []
  for (const item of items) {
    if (item.kind === 'user' || item.kind === 'assistant') {
      const text = item.text.trim()
      if (!text) continue
      turns.push({ role: item.kind, text: clip(text) })
      continue
    }
    if (item.kind === 'tool') {
      const label = item.summary?.trim() || item.name
      const detail = item.error?.trim() || item.output?.trim() || item.input?.trim() || ''
      const text = clip(
        detail ? `${item.name}: ${label} — ${detail}` : `${item.name}: ${label}`,
        800
      )
      if (!text) continue
      turns.push({ role: 'tool', text })
    }
  }
  return turns.slice(-MAX_HISTORY_TURNS)
}
