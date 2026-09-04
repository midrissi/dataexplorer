import { describe, expect, it } from 'bun:test'
import {
  classifyTool,
  classifyToolName,
  parseAskQuestionTool,
  parseSkillTool,
} from './chat-tool-parse'

const SKILL_XML = `<command-name>4dnotes</command-name>
<command-args>Create 50 random cards in Project/Notes/Daylane.4dnotes</command-args>
<command-instructions>
Create or edit Daylane kanban boards in .4dnotes JSON – lists (lanes), notes, colors, and done progress. Use when working on Daylane / .4dnotes files.
# Configure .4dnotes boards
## When to use
Only when editing .4dnotes files.
</command-instructions>`

describe('classifyToolName', () => {
  it('classifies skills as skill', () => {
    expect(classifyToolName('skills')).toBe('skill')
    expect(classifyToolName('skill')).toBe('skill')
    expect(classifyToolName('Skills')).toBe('skill')
  })

  it('classifies ask_question as question', () => {
    expect(classifyToolName('ask_question')).toBe('question')
    expect(classifyToolName('Ask_Question')).toBe('question')
  })

  it('classifies validate_4dm as validate', () => {
    expect(classifyToolName('validate_4dm')).toBe('validate')
    expect(classifyToolName('Validate_4DM')).toBe('validate')
  })
})

describe('classifyTool', () => {
  it('classifies skills by name even without input', () => {
    expect(classifyTool('skills')).toBe('skill')
  })

  it('classifies ask_question by name and does not treat it as an edit', () => {
    const input = JSON.stringify({
      question: 'What should I do?',
      options: ['Convert to Daylane', 'Export JSON'],
    })
    expect(classifyTool('ask_question', input)).toBe('question')
    expect(classifyTool('tool', input)).toBe('question')
  })

  it('classifies skill payloads by input shape', () => {
    expect(classifyTool('unknown', JSON.stringify({ skill: '4dnotes', args: 'add cards' }))).toBe(
      'skill'
    )
  })
})

describe('parseAskQuestionTool', () => {
  it('parses question options and plain-text answer', () => {
    const input = JSON.stringify({
      question: 'Pick one',
      options: ['Alpha', 'Beta'],
    })
    const parsed = parseAskQuestionTool(input, 'Alpha')
    expect(parsed).toEqual({
      kind: 'question',
      question: 'Pick one',
      options: ['Alpha', 'Beta'],
      answer: 'Alpha',
    })
  })

  it('returns null when payload is unrelated', () => {
    expect(parseAskQuestionTool('{"path":"a.ts"}')).toBeNull()
  })
})

describe('parseSkillTool', () => {
  it('reads skill name and args from JSON input', () => {
    const parsed = parseSkillTool(
      JSON.stringify({
        skill: '4dnotes',
        args: 'Create 50 random cards in Project/Notes/Daylane.4dnotes',
      })
    )
    expect(parsed?.name).toBe('4dnotes')
    expect(parsed?.args).toContain('Daylane.4dnotes')
    expect(parsed?.description).toBe('')
  })

  it('extracts a short description from command-instructions and ignores the rest', () => {
    const parsed = parseSkillTool(
      JSON.stringify({ skill: '4dnotes', args: 'Create 50 random cards' }),
      SKILL_XML
    )
    expect(parsed?.name).toBe('4dnotes')
    expect(parsed?.args).toBe('Create 50 random cards')
    expect(parsed?.description).toContain('Daylane kanban boards')
    expect(parsed?.description).not.toContain('Configure .4dnotes')
    expect(parsed?.description).not.toContain('When to use')
  })

  it('fills name and args from XML when JSON is missing', () => {
    const parsed = parseSkillTool(undefined, SKILL_XML)
    expect(parsed?.name).toBe('4dnotes')
    expect(parsed?.args).toContain('Daylane.4dnotes')
  })

  it('recovers truncated JSON input', () => {
    const parsed = parseSkillTool(
      '{"skill":"4dnotes","args":"Create 50 random cards in Project/Notes/Daylane.4dnotes"'
    )
    expect(parsed?.name).toBe('4dnotes')
    expect(parsed?.args).toContain('Create 50 random cards')
  })

  it('unwraps XML nested in a result payload', () => {
    const parsed = parseSkillTool(
      JSON.stringify({ skill: '4dnotes', args: 'add cards' }),
      JSON.stringify({ result: SKILL_XML })
    )
    expect(parsed?.description).toContain('Daylane kanban boards')
  })

  it('recovers a description from truncated XML without a closing tag', () => {
    const parsed = parseSkillTool(
      JSON.stringify({ skill: '4dnotes', args: 'add cards' }),
      '<command-instructions>\nCreate or edit Daylane kanban boards in .4dnotes JSON.\n# Configure'
    )
    expect(parsed?.description).toContain('Daylane kanban boards')
    expect(parsed?.description).not.toContain('# Configure')
  })

  it('returns null when there is nothing to show', () => {
    expect(parseSkillTool()).toBeNull()
    expect(parseSkillTool('{"other":true}')).toBeNull()
  })
})
