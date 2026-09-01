import { compactHistory, DEFAULT_COMPACTION_OPTIONS, formatHistoryForPrompt } from './compaction'
import {
  fitTextToTokenBudget,
  formatAttachmentsBlock,
  type PreparedAttachment,
  prepareAttachments,
} from './context-manager'
import type {
  CompactionOptions,
  FileAttachment,
  HistoryTurn,
  PromptParts,
  SafetyLimits,
} from './types'

export type BuildPromptInput = {
  /** Combined pack instructions — must be byte-stable for a session. */
  systemPrompt: string
  /** Optional one-line project brief. */
  projectBrief?: string
  prompt: string
  history?: HistoryTurn[]
  attachments?: FileAttachment[]
  /** When true, omit full history (session already holds it). */
  sessionReuse?: boolean
  limits: SafetyLimits
  compaction?: CompactionOptions
  seenFingerprints?: Set<string>
}

export type BuiltPrompt = PromptParts & {
  /** Full user message sent to the agent. */
  userPrompt: string
  preparedAttachments: PreparedAttachment[]
  compactedHistory: HistoryTurn[]
}

/**
 * Build cache-friendly prompt parts:
 * - stablePrefix: system instructions (+ optional project brief)
 * - dynamicSuffix: compacted history, attachments, latest user message
 */
export function buildPromptParts(input: BuildPromptInput): BuiltPrompt {
  const system = input.systemPrompt.trim()
  const brief = input.projectBrief?.trim()
  const stablePrefix = brief ? `${system}\n\n### Project\n${brief}` : system

  const prepared = prepareAttachments(input.attachments, {
    maxInlineChars: input.limits.maxAttachmentInlineChars,
    maxOutlineChars: input.limits.maxAttachmentOutlineChars,
    seenFingerprints: input.seenFingerprints,
  })

  const compactionOpts = input.compaction ?? DEFAULT_COMPACTION_OPTIONS
  const compacted = input.sessionReuse ? [] : compactHistory(input.history ?? [], compactionOpts)

  const sections: string[] = []

  if (!input.sessionReuse && compacted.length > 0) {
    const historyBlock = fitTextToTokenBudget(
      formatHistoryForPrompt(compacted),
      input.limits.maxHistoryTokens
    )
    if (historyBlock) {
      sections.push(
        'You are continuing an existing chat in 4D Code.',
        'The prior turns below are this conversation’s context — use them.',
        'Do not say you are missing prior context when prior turns are present.',
        historyBlock
      )
    }
  }

  const attachmentBlock = formatAttachmentsBlock(prepared)
  if (attachmentBlock) {
    sections.push('---', attachmentBlock)
  }

  sections.push('### Latest user message', input.prompt)

  const dynamicSuffix = sections.join('\n\n')
  return {
    stablePrefix,
    dynamicSuffix,
    userPrompt: dynamicSuffix,
    preparedAttachments: prepared,
    compactedHistory: compacted,
  }
}

/** Deterministic concat of instruction markdown parts (pack order preserved). */
export function concatInstructionParts(parts: string[]): string {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join('\n\n')
    .trim()
}
