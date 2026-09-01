import { describe, expect, test } from 'bun:test'
import { isModelAccessError, routeModel, shouldEscalate } from '../src/model-router'

describe('routeModel', () => {
  test('silent utility turns always use fast', () => {
    const decision = routeModel({
      prompt: 'anything complex refactor architecture',
      mode: 'act',
      silent: true,
    })
    expect(decision.role).toBe('fast')
    expect(decision.taskClass).toBe('utility')
    expect(decision.allowEscalate).toBe(false)
  })

  test('explore prompts use fast', () => {
    const decision = routeModel({
      prompt: 'Where is the Agency class defined?',
      mode: 'plan',
    })
    expect(decision.role).toBe('fast')
    expect(decision.taskClass).toBe('explore')
  })

  test('summarize prompts use fast', () => {
    const decision = routeModel({
      prompt: 'Summarize this method',
      mode: 'zen',
    })
    expect(decision.role).toBe('fast')
    expect(decision.taskClass).toBe('summarize')
  })

  test('debug prompts use strong', () => {
    const decision = routeModel({
      prompt: 'Why is this stack trace failing?',
      mode: 'act',
    })
    expect(decision.role).toBe('strong')
    expect(decision.taskClass).toBe('debug')
  })

  test('architecture / multi-file uses strong', () => {
    const decision = routeModel({
      prompt: 'Refactor the auth flow across the project',
      mode: 'act',
      mentionedPaths: ['a.ts', 'b.ts', 'c.ts'],
    })
    expect(decision.role).toBe('strong')
  })

  test('alwaysStrong overrides heuristics', () => {
    const decision = routeModel({
      prompt: 'Where is foo?',
      mode: 'plan',
      routing: 'alwaysStrong',
    })
    expect(decision.role).toBe('strong')
    expect(decision.allowEscalate).toBe(false)
  })

  test('alwaysFast overrides heuristics', () => {
    const decision = routeModel({
      prompt: 'Debug this architecture refactor',
      mode: 'act',
      routing: 'alwaysFast',
    })
    expect(decision.role).toBe('fast')
  })

  test('fixed routing pins a single model path', () => {
    const decision = routeModel({
      prompt: 'Where is Agency?',
      mode: 'plan',
      routing: 'fixed',
    })
    expect(decision.role).toBe('strong')
    expect(decision.allowEscalate).toBe(false)
    expect(decision.reason).toBe('routing=fixed')
  })

  test('shouldEscalate only after failed fast runs', () => {
    const fast = routeModel({ prompt: 'list files', mode: 'plan' })
    expect(shouldEscalate('mistake_limit', fast)).toBe(true)
    expect(shouldEscalate('completed', fast)).toBe(false)

    const strong = routeModel({
      prompt: 'debug the crash',
      mode: 'act',
    })
    expect(shouldEscalate('mistake_limit', strong)).toBe(false)
  })
})

describe('isModelAccessError', () => {
  test('detects OpenAI org verification errors', () => {
    expect(
      isModelAccessError('Your organization must be verified to use the model `gpt-4o-mini`.')
    ).toBe(true)
    expect(isModelAccessError('rate limit exceeded')).toBe(false)
  })
})
