export type ParsedChoiceMode = 'single' | 'multi' | 'confirm'

export type ParsedAssistantChoices = {
  mode: ParsedChoiceMode
  options: string[]
}

const BULLET_RE = /^\s*(?:[-*•]|\d+[.)])\s+(.+?)\s*$/
const YES_NO_RE =
  /\b(?:yes\s*\/\s*no|y\s*\/\s*n|confirm(?:ation)?|proceed\??|continue\??|shall i|do you want me to)\b/i
const MULTI_HINT_RE =
  /\b(?:select all that apply|one or more|any(?:\s+or\s+all)? of the following|multiple options?|pick several)\b/i

function cleanOptionLabel(raw: string): string {
  return raw
    .replace(/^\*\*(.+)\*\*$/, '$1')
    .replace(/^__(.+)__$/, '$1')
    .replace(/^`(.+)`$/, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractTrailingListOptions(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let best: string[] = []

  let index = 0
  while (index < lines.length) {
    const options: string[] = []
    while (index < lines.length) {
      const line = lines[index] ?? ''
      if (!line.trim()) {
        index += 1
        break
      }
      const match = line.match(BULLET_RE)
      if (!match?.[1]) {
        index += 1
        break
      }
      options.push(cleanOptionLabel(match[1]))
      index += 1
    }
    if (options.length >= best.length) best = options
  }

  return best.filter(Boolean)
}

function looksLikeChoiceList(options: string[]): boolean {
  if (options.length < 2 || options.length > 8) return false
  // Avoid treating long prose bullets as choices.
  const avg = options.reduce((sum, option) => sum + option.length, 0) / options.length
  if (avg > 140) return false
  if (options.some((option) => option.length > 220)) return false
  return true
}

/**
 * Detect clarifying options / yes-no prompts from freeform assistant text
 * so the UI can offer clickable answers instead of requiring typed replies.
 */
export function parseAssistantChoices(text: string): ParsedAssistantChoices | null {
  const trimmed = text.trim()
  if (!trimmed) return null

  const listOptions = extractTrailingListOptions(trimmed)
  if (looksLikeChoiceList(listOptions)) {
    return {
      mode: MULTI_HINT_RE.test(trimmed) ? 'multi' : 'single',
      options: listOptions,
    }
  }

  if (YES_NO_RE.test(trimmed) && listOptions.length === 0) {
    const lastParagraph =
      trimmed
        .split(/\n{2,}/)
        .at(-1)
        ?.trim() ?? trimmed
    if (
      lastParagraph.length <= 420 &&
      (/[?？]/.test(lastParagraph) || YES_NO_RE.test(lastParagraph))
    ) {
      return { mode: 'confirm', options: ['Yes', 'No'] }
    }
  }

  return null
}

export function formatChoiceReply(selected: string[], mode: ParsedChoiceMode): string {
  if (selected.length === 0) return ''
  if (mode === 'confirm' || selected.length === 1) return selected[0] ?? ''
  return selected.map((option) => `- ${option}`).join('\n')
}
