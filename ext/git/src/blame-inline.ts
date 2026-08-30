import type { GitBlameLine, GitCommitStats } from './git-types'
import { formatCommitWhen } from './history-graph'
import type { ScmCommitLink } from './scm-remote-url'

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
  webUrlOrOptions?:
    | string
    | null
    | {
        webUrl?: string | null
        links?: readonly ScmCommitLink[]
        stats?: GitCommitStats | null
        now?: number
        t?: (key: string, params?: Record<string, string>) => string
      },
  nowArg = Date.now(),
  tArg?: (key: string, params?: Record<string, string>) => string
): string {
  const opts =
    webUrlOrOptions && typeof webUrlOrOptions === 'object'
      ? webUrlOrOptions
      : { webUrl: webUrlOrOptions, now: nowArg, t: tArg }

  const now = opts.now ?? Date.now()
  const t = opts.t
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
    // Hash as copyable target via selection; explicit copy uses data attribute handler.
    `\`${short}\` · [Copy SHA](command:4d.git.copyCommitHash?${encodeURIComponent(JSON.stringify([blame.hash]))})`,
  ]

  const stats = opts.stats
  if (stats) {
    const files = stats.filesChanged
    const fileLabel = files === 1 ? 'file' : 'files'
    lines.push('', `+${stats.insertions} −${stats.deletions} · ${files} ${fileLabel}`)
  }

  const links =
    opts.links && opts.links.length > 0
      ? opts.links
      : opts.webUrl
        ? [
            {
              provider: 'git' as const,
              providerLabel: 'Open commit',
              repoLabel: '',
              url: opts.webUrl,
            },
          ]
        : []

  if (links.length > 0) {
    lines.push('')
    for (const link of links) {
      const label = link.repoLabel
        ? `${link.providerLabel}: ${link.repoLabel}`
        : link.providerLabel || 'Open commit'
      const remote = links.length > 1 && link.remoteName ? `${link.remoteName} · ${label}` : label
      // Plain https — opened via capture listener (Tauri openExternalUrl).
      lines.push(`[${escapeMarkdown(remote)}](${link.url})`)
    }
  }

  return lines.join('\n')
}

function escapeMarkdown(value: string): string {
  return value.replace(/([\\`*_[\]()#+\-.!|])/g, '\\$1')
}

export function blameDecorations(
  blame: GitBlameLine,
  lineNumber: number,
  options?: {
    webUrl?: string | null
    links?: readonly ScmCommitLink[]
    stats?: GitCommitStats | null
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
    after?: {
      content: string
      inlineClassName: string
      cursorStops: null
    }
    hoverMessage?: { value: string; isTrusted: true }
    stickiness: 1
  }
}> {
  const now = options?.now ?? Date.now()
  const t = options?.t
  const column = Math.max(1, options?.endColumn ?? 1)
  const hover = {
    value: formatBlameHoverMarkdown(blame, {
      webUrl: options?.webUrl,
      links: options?.links,
      stats: options?.stats,
      now,
      t,
    }),
    isTrusted: true as const,
  }

  // Split decorations: Monaco often skips painting `after` on a zero-width EOL range
  // (afterOnModel=1 but no DOM node). A full-line range renders the ghost text; a
  // separate EOL decoration anchors the hover near the annotation.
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
    {
      range: {
        startLineNumber: lineNumber,
        startColumn: column,
        endLineNumber: lineNumber,
        endColumn: column,
      },
      options: {
        hoverMessage: hover,
        stickiness: 1,
      },
    },
  ]
}
