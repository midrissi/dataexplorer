import type { GitBlameLine } from './git-types'
import { formatCommitWhen } from './history-graph'

export const BLAME_INLINE_CLASS = 'ide-git-blame-inline'

export function blameLineAt(
  lines: readonly GitBlameLine[],
  lineNumber: number
): GitBlameLine | null {
  return lines.find((line) => line.line === lineNumber) ?? null
}

export function formatBlameInlineText(
  blame: GitBlameLine,
  now = Date.now(),
  t?: (key: string, params?: Record<string, string>) => string
): string {
  const when = formatCommitWhen(new Date(blame.authorTime * 1000).toISOString(), now, t)
  const summary = blame.summary.trim() || '—'
  const author = blame.author.trim() || '—'
  return `${summary}, ${author} (${when})`
}

export function formatBlameHoverMarkdown(
  blame: GitBlameLine,
  webUrl?: string | null,
  now = Date.now(),
  t?: (key: string, params?: Record<string, string>) => string
): string {
  const when = formatCommitWhen(new Date(blame.authorTime * 1000).toISOString(), now, t)
  const absolute = new Date(blame.authorTime * 1000).toLocaleString(undefined, {
    dateStyle: 'long',
    timeStyle: 'short',
  })
  const summary = blame.summary.trim() || '—'
  const author = blame.author.trim() || '—'
  const short = blame.hash.slice(0, 7)
  const lines = [
    `**${escapeMarkdown(author)}**`,
    `${escapeMarkdown(when)} · ${escapeMarkdown(absolute)}`,
    '',
    escapeMarkdown(summary),
    '',
    `\`${short}\``,
  ]
  if (webUrl) {
    lines.push('', `[Open commit](${webUrl})`)
  }
  return lines.join('\n')
}

function escapeMarkdown(value: string): string {
  return value.replace(/([\\`*_[\]()#+\-.!|])/g, '\\$1')
}

export function blameDecoration(
  blame: GitBlameLine,
  lineNumber: number,
  options?: {
    webUrl?: string | null
    now?: number
    /** Column at which to inject after-text (line end). Defaults to 1. */
    endColumn?: number
    t?: (key: string, params?: Record<string, string>) => string
  }
): {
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
    hoverMessage: { value: string; isTrusted: true }
    stickiness: 1
  }
} {
  const now = options?.now ?? Date.now()
  const t = options?.t
  const column = Math.max(1, options?.endColumn ?? 1)
  return {
    range: {
      startLineNumber: lineNumber,
      startColumn: column,
      endLineNumber: lineNumber,
      endColumn: column,
    },
    options: {
      after: {
        content: `\u00a0\u00a0${formatBlameInlineText(blame, now, t)}`,
        inlineClassName: BLAME_INLINE_CLASS,
        cursorStops: null,
      },
      hoverMessage: {
        value: formatBlameHoverMarkdown(blame, options?.webUrl, now, t),
        isTrusted: true,
      },
      stickiness: 1,
    },
  }
}
