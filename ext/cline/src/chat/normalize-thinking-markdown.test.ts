import { describe, expect, it } from 'bun:test'
import { normalizeThinkingMarkdown } from './normalize-thinking-markdown'

describe('normalizeThinkingMarkdown', () => {
  it('inserts a blank line before a glued bold title', () => {
    const input =
      'Overall, there are plenty of possibilities!**Proposing actions for image analysis**\nI can propose several actions.'
    expect(normalizeThinkingMarkdown(input)).toBe(
      [
        'Overall, there are plenty of possibilities!',
        '',
        '**Proposing actions for image analysis**',
        '',
        'I can propose several actions.',
      ].join('\n')
    )
  })

  it('promotes a single newline before a title to a blank line', () => {
    const input = 'End of thought.\n**Considering options for Kanban board image**\nMore text.'
    expect(normalizeThinkingMarkdown(input)).toBe(
      [
        'End of thought.',
        '',
        '**Considering options for Kanban board image**',
        '',
        'More text.',
      ].join('\n')
    )
  })

  it('leaves spaced inline bold alone', () => {
    const input = 'Use **React Query** carefully when fetching.'
    expect(normalizeThinkingMarkdown(input)).toBe(input)
  })

  it('leaves short inline bold alone even when glued', () => {
    const input = 'Say**Hello**there'
    expect(normalizeThinkingMarkdown(input)).toBe(input)
  })
})
