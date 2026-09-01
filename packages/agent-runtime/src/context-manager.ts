import { estimateTokenCount } from './defaults'
import type { FileAttachment, TruncateOptions } from './types'

/** Simple stable fingerprint from path + content (or length when content absent). */
export function fingerprintContent(path: string, content: string | undefined): string {
  const body = content ?? ''
  let hash = 0
  const sample = `${path}\0${body.length}\0${body.slice(0, 2_000)}\0${body.slice(-500)}`
  for (let i = 0; i < sample.length; i++) {
    hash = (hash * 31 + sample.charCodeAt(i)) | 0
  }
  return `${path}:${body.length}:${(hash >>> 0).toString(16)}`
}

/**
 * Truncate large text while keeping head + tail. Optionally prefers error lines.
 */
export function truncateText(text: string, options: TruncateOptions): string {
  const max = options.maxChars
  if (text.length <= max) return text

  if (options.preserveErrors) {
    const lines = text.split('\n')
    const errorLines = lines.filter((line) =>
      /\b(error|exception|failed|fatal|rejected|invalid)\b/i.test(line)
    )
    if (errorLines.length > 0) {
      const errors = errorLines.join('\n')
      if (errors.length <= max) {
        const remaining = max - errors.length - 40
        const head = text.slice(0, Math.max(0, Math.floor(remaining / 2)))
        return `${head}\n…\n[errors]\n${errors}`
      }
      return `${errors.slice(0, max - 1)}…`
    }
  }

  const headBudget = Math.floor(max * 0.7)
  const tailBudget = max - headBudget - 20
  return `${text.slice(0, headBudget)}\n…[truncated]…\n${text.slice(-Math.max(0, tailBudget))}`
}

export type PreparedAttachment = {
  path: string
  /** Full or outlined body for the prompt. */
  body: string
  fingerprint: string
  inlined: boolean
  skippedUnchanged: boolean
}

/**
 * Prepare attachments for the prompt: skip unchanged fingerprints, outline
 * large files, inline small ones.
 */
export function prepareAttachments(
  attachments: FileAttachment[] | undefined,
  options: {
    maxInlineChars: number
    maxOutlineChars: number
    /** Fingerprints already sent in this session. */
    seenFingerprints?: Set<string>
  }
): PreparedAttachment[] {
  if (!attachments?.length) return []
  const seen = options.seenFingerprints ?? new Set<string>()
  const out: PreparedAttachment[] = []

  for (const item of attachments) {
    const content = item.content ?? ''
    const fp = item.fingerprint ?? fingerprintContent(item.path, content)
    if (seen.has(fp)) {
      out.push({
        path: item.path,
        body: `(unchanged since last turn — fingerprint ${fp})`,
        fingerprint: fp,
        inlined: false,
        skippedUnchanged: true,
      })
      continue
    }
    seen.add(fp)

    if (!content) {
      out.push({
        path: item.path,
        body: '(empty or unread)',
        fingerprint: fp,
        inlined: false,
        skippedUnchanged: false,
      })
      continue
    }

    if (content.length <= options.maxInlineChars) {
      out.push({
        path: item.path,
        body: content,
        fingerprint: fp,
        inlined: true,
        skippedUnchanged: false,
      })
      continue
    }

    const outline = truncateText(content, {
      maxChars: options.maxOutlineChars,
      preserveErrors: true,
    })
    out.push({
      path: item.path,
      body: `${outline}\n\n(file outlined — ${content.length} chars total; use tools to read more if needed)`,
      fingerprint: fp,
      inlined: false,
      skippedUnchanged: false,
    })
  }

  return out
}

export function formatAttachmentsBlock(prepared: PreparedAttachment[]): string {
  if (prepared.length === 0) return ''
  const blocks = prepared.map(
    (item) => `### Attachment: ${item.path}\n\`\`\`\n${item.body}\n\`\`\``
  )
  return blocks.join('\n\n')
}

/**
 * Fit history text into a token budget by dropping oldest lines first.
 */
export function fitTextToTokenBudget(text: string, maxTokens: number): string {
  if (estimateTokenCount(text) <= maxTokens) return text
  const parts = text.split('\n\n')
  while (parts.length > 1 && estimateTokenCount(parts.join('\n\n')) > maxTokens) {
    parts.shift()
  }
  const joined = parts.join('\n\n')
  if (estimateTokenCount(joined) <= maxTokens) return joined
  return truncateText(joined, { maxChars: maxTokens * 4 })
}
