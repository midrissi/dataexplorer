import type { ProjectTreeNode } from '@4d/ide-extension-api'
import { EXT_ID } from '../manifest'

export const MODEL_SUGGESTIONS: Record<string, string[]> = {
  anthropic: ['claude-sonnet-4-6', 'claude-opus-4-6', 'claude-haiku-4-5-20251001'],
  'openai-native': ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-5', 'o3-mini'],
  openrouter: ['anthropic/claude-sonnet-4', 'openai/gpt-4o', 'google/gemini-2.5-pro'],
}

export type ChatTranscriptItem =
  | { id: string; kind: 'user'; text: string; attachments?: ComposerAttachment[] }
  | {
      id: string
      kind: 'assistant' | 'system'
      text: string
      modelId?: string
      durationMs?: number
      startedAt?: number
    }
  | {
      id: string
      kind: 'thinking'
      text: string
      streaming: boolean
      modelId?: string
      durationMs?: number
      startedAt?: number
    }
  | {
      id: string
      kind: 'tool'
      callId: string
      name: string
      summary: string
      input?: string
      output?: string
      error?: string
      done: boolean
      modelId?: string
      durationMs?: number
      startedAt?: number
    }

export type ComposerAttachment = {
  path: string
  content?: string
  mimeType?: string
  /** Pasted or external drop — not a project file path. */
  virtual?: boolean
}

export function flattenProjectFiles(
  nodes: ProjectTreeNode[],
  limit = 2000
): Array<{ path: string; name: string }> {
  const out: Array<{ path: string; name: string }> = []
  const walk = (list: ProjectTreeNode[]) => {
    for (const node of list) {
      if (out.length >= limit) return
      if (node.kind === 'file' && node.exists !== false) {
        // Prefer relative id (explorer convention); path may be absolute.
        const relative = (node.id || node.path).replace(/\\/g, '/').replace(/^\//, '')
        out.push({ path: relative, name: node.name })
      }
      if (node.children?.length) walk(node.children)
    }
  }
  walk(nodes)
  return out
}

export function filterFileSuggestions(
  files: Array<{ path: string; name: string }>,
  query: string,
  limit = 12
): Array<{ path: string; name: string }> {
  const q = query.trim().toLowerCase()
  const matched = q
    ? files.filter(
        (file) => file.path.toLowerCase().includes(q) || file.name.toLowerCase().includes(q)
      )
    : files
  return matched.slice(0, limit)
}

/** Shortest unique trailing path segment(s), e.g. Agency.4dm or Classes/Agency.4dm. */
export function shortMentionLabel(
  path: string,
  files: Array<{ path: string; name: string }>
): string {
  const normalized = path.replace(/\\/g, '/').replace(/^\//, '')
  const parts = normalized.split('/').filter(Boolean)
  if (parts.length === 0) return normalized
  const allPaths = files.map((file) => file.path.replace(/\\/g, '/').replace(/^\//, ''))
  for (let length = 1; length <= parts.length; length++) {
    const label = parts.slice(-length).join('/')
    const collisions = allPaths.filter((candidate) => {
      const candidateParts = candidate.split('/').filter(Boolean)
      return candidateParts.slice(-length).join('/') === label
    })
    if (collisions.length <= 1) return label
  }
  return normalized
}

export const MENTION_TOKEN_RE = /@([^\s@]+)/g
/** Line-start slash commands for composer highlighting. */
export const SLASH_TOKEN_RE = /(?:^|\n)(\/[\w-]+)/gm

/** Resolve an @token (basename or relative suffix) to a project-relative path. */
export function resolveMentionToken(
  token: string,
  files: Array<{ path: string; name: string }>
): string {
  const normalized = token.replace(/\\/g, '/').replace(/^\//, '')
  const exact = files.find((file) => file.path === normalized)
  if (exact) return exact.path
  const bySuffix = files.filter(
    (file) => file.path === normalized || file.path.endsWith(`/${normalized}`)
  )
  if (bySuffix.length === 1) return bySuffix[0]?.path
  const byName = files.filter((file) => file.name === normalized)
  if (byName.length === 1) return byName[0]?.path
  return normalized
}

/** Extract @tokens and resolve them to project-relative paths. */
export function extractMentionPaths(
  text: string,
  files: Array<{ path: string; name: string }> = []
): string[] {
  const matches = text.matchAll(MENTION_TOKEN_RE)
  const paths: string[] = []
  for (const match of matches) {
    const token = match[1]
    if (!token) continue
    paths.push(files.length > 0 ? resolveMentionToken(token, files) : token)
  }
  return [...new Set(paths)]
}

export type MentionTokenMatch = {
  token: string
  path: string
  start: number
  end: number
}

/** Find the @mention token at a caret index (composer click / hover). */
export function findMentionTokenAtOffset(
  text: string,
  offset: number,
  files: Array<{ path: string; name: string }>
): MentionTokenMatch | null {
  const re = new RegExp(MENTION_TOKEN_RE.source, 'g')
  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0
    const full = match[0] ?? ''
    const end = start + full.length
    if (offset < start || offset > end) continue
    const token = match[1]
    if (!token) continue
    return {
      token,
      path: resolveMentionToken(token, files),
      start,
      end,
    }
  }
  return null
}

export function openClineSettings(): void {
  void import('@4d/ide-host').then(({ useWorkbenchStore }) => {
    const store = useWorkbenchStore.getState()
    void store.executeCommand('4d.preferences.open')
    store.setActiveSettingsSection(EXT_ID)
  })
}
