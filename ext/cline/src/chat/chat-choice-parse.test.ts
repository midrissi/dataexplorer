import { describe, expect, it } from 'bun:test'
import { formatChoiceReply, parseAssistantChoices } from './chat-choice-parse'

describe('parseAssistantChoices', () => {
  it('parses trailing markdown bullet options as single-select', () => {
    const text = `I received your screenshot. What would you like me to focus on?

- Quick visual summary
- Extract the visible text (OCR)
- Troubleshoot
- Connect it to your 4D/Qodly project

Tell me which you prefer.`
    const parsed = parseAssistantChoices(text)
    expect(parsed?.mode).toBe('single')
    expect(parsed?.options).toEqual([
      'Quick visual summary',
      'Extract the visible text (OCR)',
      'Troubleshoot',
      'Connect it to your 4D/Qodly project',
    ])
  })

  it('parses numbered lists', () => {
    const parsed = parseAssistantChoices('Pick one:\n1. Act mode\n2. Plan mode\n3. Yolo mode')
    expect(parsed?.options).toHaveLength(3)
    expect(parsed?.mode).toBe('single')
  })

  it('detects multi-select hints', () => {
    const parsed = parseAssistantChoices('Select all that apply:\n- Lint\n- Typecheck\n- Tests')
    expect(parsed?.mode).toBe('multi')
    expect(parsed?.options).toEqual(['Lint', 'Typecheck', 'Tests'])
  })

  it('detects yes/no confirmation questions', () => {
    const parsed = parseAssistantChoices('Should I apply these edits now? Reply yes/no.')
    expect(parsed).toEqual({ mode: 'confirm', options: ['Yes', 'No'] })
  })

  it('returns null for plain answers without options', () => {
    expect(parseAssistantChoices('The file was updated successfully.')).toBeNull()
  })
})

describe('formatChoiceReply', () => {
  it('joins multi selections as bullets', () => {
    expect(formatChoiceReply(['A', 'B'], 'multi')).toBe('- A\n- B')
  })
})
