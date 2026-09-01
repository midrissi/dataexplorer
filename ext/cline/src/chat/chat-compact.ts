import { compactHistory, DEFAULT_COMPACTION_OPTIONS } from '@4d/agent-runtime'
import { buildChatHistory } from './build-chat-history'
import type { ChatTranscriptItem } from './chat-types'

function isEphemeralItem(item: ChatTranscriptItem): boolean {
  return item.id === 'thinking' || item.id === 'streaming'
}

/**
 * Mirror agent-runtime splitForCompaction on transcript rows:
 * keep the last N user messages (and everything after the first of those).
 */
export function findTranscriptCompactionCut(
  items: ChatTranscriptItem[],
  keepRecentUserTurns = DEFAULT_COMPACTION_OPTIONS.keepRecentUserTurns
): number {
  let userSeen = 0
  let cutIndex = items.length
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i]?.kind !== 'user') continue
    userSeen += 1
    if (userSeen >= keepRecentUserTurns) {
      cutIndex = i
      break
    }
  }
  if (userSeen < keepRecentUserTurns) return 0
  return cutIndex
}

/**
 * Replace older transcript turns with a compact summary system message.
 * Recent user turns stay verbatim (including their tool/assistant steps).
 */
export function compactTranscriptItems(items: ChatTranscriptItem[]): {
  items: ChatTranscriptItem[]
  compacted: boolean
} {
  const stable = items.filter((item) => !isEphemeralItem(item))
  const cut = findTranscriptCompactionCut(stable)
  if (cut <= 0) {
    return { items: stable, compacted: false }
  }

  const older = stable.slice(0, cut)
  const recent = stable.slice(cut)
  const history = [...buildChatHistory(older), ...buildChatHistory(recent)]
  const compactedTurns = compactHistory(history)
  const summary = compactedTurns[0]
  if (summary?.role !== 'system') {
    return { items: stable, compacted: false }
  }

  const summaryItem: ChatTranscriptItem = {
    id: `sys-compact-${Date.now()}`,
    kind: 'system',
    text: summary.text,
  }
  return { items: [summaryItem, ...recent], compacted: true }
}
