import type { GitBlameLine } from './git-types'
import { formatCommitWhen } from './history-graph'

export const BLAME_INLINE_CLASS = 'ide-git-blame-inline'

/** Keep ghost text short so Monaco word-wrap does not fragment it. */
const INLINE_MAX_LEN = 52

export function blameLineAt(
  lines: readonly GitBlameLine[],
  lineNumber: number
): GitBlameLine | null {
  return lines.find((line) => line.line === lineNumber) ?? null
}

function truncateInline(text: string, max = INLINE_MAX_LEN): string {
  const trimmed = text.trim()
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, Math.max(1, max - 1)).trimEnd()}…`
}

export function formatBlameInlineText(
  blame: GitBlameLine,
  now = Date.now(),
  t?: (key: string, params?: Record<string, string>) => string
): string {
  const when = formatCommitWhen(new Date(blame.authorTime * 1000).toISOString(), now, t)
  const author = blame.author.trim() || '—'
  const meta = `${author} · ${when}`
  const summary = blame.summary.trim()
  if (!summary) return meta
  const room = INLINE_MAX_LEN - meta.length - 3 // " · "
  if (room < 10) return meta
  return `${truncateInline(summary, room)} · ${meta}`
}

/** Ghost-text decoration for the current blame line (hover UI is React, not Monaco). */
export function blameDecorations(
  blame: GitBlameLine,
  lineNumber: number,
  options?: {
    now?: number
    /** Column at which to inject after-text (line end). Defaults to 1. */
    endColumn?: number
    t?: (key: string, params?: Record<string, string>) => string
  }
): Array<{
  range: {
    startLineNumber: number
    startColumn: number
    endLineNumber: number
    endColumn: number
  }
  options: {
    after: {
      content: string
      inlineClassName: string
      cursorStops: null
    }
    stickiness: 1
  }
}> {
  const now = options?.now ?? Date.now()
  const t = options?.t
  const column = Math.max(1, options?.endColumn ?? 1)

  return [
    {
      range: {
        startLineNumber: lineNumber,
        startColumn: 1,
        endLineNumber: lineNumber,
        endColumn: column,
      },
      options: {
        after: {
          content: `\u00a0\u00a0${formatBlameInlineText(blame, now, t)}`,
          inlineClassName: BLAME_INLINE_CLASS,
          cursorStops: null,
        },
        stickiness: 1,
      },
    },
  ]
}
