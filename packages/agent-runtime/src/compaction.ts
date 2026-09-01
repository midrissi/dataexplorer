import { estimateTokenCount } from './defaults'
import type { CompactionOptions, HistoryTurn } from './types'

export const DEFAULT_COMPACTION_OPTIONS: CompactionOptions = {
  keepRecentUserTurns: 2,
  summaryBudgetTokens: 1_500,
}

const DECISION_RE = /\b(decid(?:e|ed|ing)|will (use|go with)|chose|chosen|instead of|approach)\b/i
const ERROR_RE = /\b(error|failed|failure|rejected|invalid|exception|stack|cannot|can't|unable)\b/i
const EDIT_RE = /\b(edited|wrote|created|updated|deleted|patched|modified|applied)\b/i

function isUserTurn(turn: HistoryTurn): boolean {
  return turn.role === 'user'
}

/**
 * Split history into older turns (to summarize) and recent verbatim turns.
 * Keeps the last `keepRecentUserTurns` user messages and everything after
 * the first of those users.
 */
export function splitForCompaction(
  turns: HistoryTurn[],
  options: CompactionOptions = DEFAULT_COMPACTION_OPTIONS
): { older: HistoryTurn[]; recent: HistoryTurn[] } {
  if (turns.length === 0) return { older: [], recent: [] }

  let userSeen = 0
  let cutIndex = turns.length
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i]
    if (!turn || !isUserTurn(turn)) continue
    userSeen += 1
    if (userSeen >= options.keepRecentUserTurns) {
      cutIndex = i
      break
    }
  }

  if (userSeen < options.keepRecentUserTurns) {
    return { older: [], recent: [...turns] }
  }

  return {
    older: turns.slice(0, cutIndex),
    recent: turns.slice(cutIndex),
  }
}

function extractBullets(turns: HistoryTurn[], budgetTokens: number): string[] {
  const bullets: string[] = []
  let used = 0

  const push = (line: string) => {
    const tokens = estimateTokenCount(line)
    if (used + tokens > budgetTokens && bullets.length > 0) return false
    bullets.push(line)
    used += tokens
    return true
  }

  // Prefer errors, then decisions/edits, then remaining assistant/tool lines.
  const prioritized = [...turns].sort((a, b) => {
    const score = (t: HistoryTurn) => {
      if (ERROR_RE.test(t.text)) return 0
      if (DECISION_RE.test(t.text) || EDIT_RE.test(t.text)) return 1
      if (t.role === 'assistant') return 2
      if (t.role === 'tool') return 3
      return 4
    }
    return score(a) - score(b)
  })

  for (const turn of prioritized) {
    const text = turn.text.replace(/\s+/g, ' ').trim()
    if (!text) continue
    const label =
      turn.role === 'user'
        ? 'User'
        : turn.role === 'assistant'
          ? 'Assistant'
          : turn.role === 'tool'
            ? 'Tool'
            : 'Note'
    const clipped = text.length > 240 ? `${text.slice(0, 239)}…` : text
    if (!push(`- ${label}: ${clipped}`)) break
  }

  return bullets
}

/**
 * Compact older conversation into a short bullet summary while preserving
 * decisions, edits, errors, and task state. Recent turns stay verbatim.
 */
export function compactHistory(
  turns: HistoryTurn[],
  options: CompactionOptions = DEFAULT_COMPACTION_OPTIONS
): HistoryTurn[] {
  const { older, recent } = splitForCompaction(turns, options)
  if (older.length === 0) return recent

  const bullets = extractBullets(older, options.summaryBudgetTokens)
  if (bullets.length === 0) return recent

  const summary: HistoryTurn = {
    role: 'system',
    text: [
      '### Compacted prior context',
      'Preserve these decisions, edits, errors, and task state:',
      ...bullets,
    ].join('\n'),
  }
  return [summary, ...recent]
}

/**
 * Format compacted history for injection into a prompt (cold start / no session reuse).
 */
export function formatHistoryForPrompt(turns: HistoryTurn[]): string {
  if (turns.length === 0) return ''
  const lines: string[] = []
  for (const turn of turns) {
    const label =
      turn.role === 'user'
        ? 'User'
        : turn.role === 'assistant'
          ? 'Assistant'
          : turn.role === 'tool'
            ? 'Tool'
            : 'Context'
    const text = turn.text.trim()
    if (!text) continue
    lines.push(`${label}: ${text}`)
  }
  if (lines.length === 0) return ''
  return ['### Prior turns', lines.join('\n\n')].join('\n')
}
