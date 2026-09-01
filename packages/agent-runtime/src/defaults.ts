import type { SafetyLimits } from './types'

export const DEFAULT_SAFETY_LIMITS: SafetyLimits = {
  maxIterations: 20,
  maxTokensPerTurn: 8_192,
  maxConsecutiveMistakes: 6,
  maxHistoryTokens: 8_000,
  maxAttachmentInlineChars: 24_000,
  maxAttachmentOutlineChars: 8_000,
  maxToolOutputChars: 6_000,
  loopDetection: true,
}

/** Rough chars→tokens heuristic used when providers do not report usage. */
export const CHARS_PER_TOKEN = 4

export function estimateTokenCount(text: string): number {
  if (!text) return 0
  return Math.ceil(text.length / CHARS_PER_TOKEN)
}

export function mergeSafetyLimits(partial?: Partial<SafetyLimits>): SafetyLimits {
  return { ...DEFAULT_SAFETY_LIMITS, ...partial }
}
