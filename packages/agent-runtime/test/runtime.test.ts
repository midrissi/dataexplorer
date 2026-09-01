import { describe, expect, test } from 'bun:test'
import { CostMeter, estimateCostUsd, findPriceEntry, parseProviderUsage } from '../src/cost-meter'
import { DEFAULT_SAFETY_LIMITS } from '../src/defaults'
import { LoopDetector, TurnGuard, toolArgsKey } from '../src/limits'
import { resolveModelForRole } from '../src/model-catalog'
import { buildPromptParts } from '../src/prompt-builder'

describe('cost-meter', () => {
  test('finds price entries for known models', () => {
    expect(findPriceEntry('claude-sonnet-4-6')?.inputPerMTok).toBe(3)
    expect(findPriceEntry('gpt-4.1-mini')?.inputPerMTok).toBe(0.15)
  })

  test('estimates cost with cached tokens cheaper', () => {
    const full = estimateCostUsd(
      { inputTokens: 1_000_000, outputTokens: 0, cachedInputTokens: 0 },
      'claude-sonnet-4-6'
    )
    const cached = estimateCostUsd(
      { inputTokens: 1_000_000, outputTokens: 0, cachedInputTokens: 1_000_000 },
      'claude-sonnet-4-6'
    )
    expect(full).toBeCloseTo(3, 5)
    expect(cached).toBeCloseTo(0.3, 5)
  })

  test('parses OpenAI-style usage', () => {
    const parsed = parseProviderUsage({
      prompt_tokens: 100,
      completion_tokens: 20,
      prompt_tokens_details: { cached_tokens: 40 },
    })
    expect(parsed?.inputTokens).toBe(100)
    expect(parsed?.outputTokens).toBe(20)
    expect(parsed?.cachedInputTokens).toBe(40)
  })

  test('aggregates per session', () => {
    const meter = new CostMeter()
    meter.ingest('s1', {
      inputTokens: 1000,
      outputTokens: 100,
      modelCalls: 1,
      toolCalls: 0,
      modelId: 'claude-haiku-4-5-20251001',
    })
    meter.recordToolCall('s1', 2)
    const session = meter.getSession('s1')
    expect(session.modelCalls).toBe(1)
    expect(session.toolCalls).toBe(2)
    expect(session.estimatedCostUsd).toBeGreaterThan(0)
    expect(session.costPerTaskUsd).toBe(session.estimatedCostUsd ?? 0)
  })
})

describe('limits', () => {
  test('loop detector blocks repeated actions', () => {
    const detector = new LoopDetector({ maxRepeats: 2 })
    expect(detector.record('read', 'a.ts').blocked).toBe(false)
    expect(detector.record('read', 'a.ts').blocked).toBe(false)
    expect(detector.record('read', 'a.ts').blocked).toBe(true)
  })

  test('TurnGuard enforces iteration and mistake caps', () => {
    const guard = new TurnGuard({
      ...DEFAULT_SAFETY_LIMITS,
      maxIterations: 2,
      maxConsecutiveMistakes: 1,
    })
    expect(guard.beginIteration().ok).toBe(true)
    expect(guard.beginIteration().ok).toBe(true)
    expect(guard.beginIteration().ok).toBe(false)
    expect(guard.recordMistake().reason).toBeUndefined()
    expect(guard.recordMistake().reason).toBe('mistake_limit')
  })

  test('toolArgsKey is stable for objects', () => {
    expect(toolArgsKey({ path: 'a' })).toBe(toolArgsKey({ path: 'a' }))
  })
})

describe('model-catalog + prompt-builder', () => {
  test('resolves fast/strong per provider', () => {
    expect(resolveModelForRole({ providerId: 'anthropic', role: 'fast' })).toContain('haiku')
    expect(resolveModelForRole({ providerId: 'openai-native', role: 'fast' })).toBe('gpt-4o')
    expect(
      resolveModelForRole({
        providerId: 'openai-native',
        role: 'fast',
        modelId: 'gpt-5',
      })
    ).toBe('gpt-5')
    expect(
      resolveModelForRole({
        providerId: 'openai-native',
        role: 'strong',
        modelId: 'gpt-4.1',
      })
    ).toBe('gpt-4.1')
  })

  test('fixed routing always returns the selected model', () => {
    expect(
      resolveModelForRole({
        providerId: 'anthropic',
        role: 'fast',
        modelId: 'claude-sonnet-4-6',
        routing: 'fixed',
      })
    ).toBe('claude-sonnet-4-6')
  })

  test('buildPromptParts keeps stable prefix separate', () => {
    const built = buildPromptParts({
      systemPrompt: 'You are Cline.',
      projectBrief: 'root=/tmp/proj',
      prompt: 'hello',
      history: [
        { role: 'user', text: 'old' },
        { role: 'assistant', text: 'reply' },
      ],
      limits: DEFAULT_SAFETY_LIMITS,
      sessionReuse: false,
    })
    expect(built.stablePrefix).toContain('You are Cline.')
    expect(built.stablePrefix).toContain('root=/tmp/proj')
    expect(built.userPrompt).toContain('hello')
    expect(built.userPrompt).not.toContain('You are Cline.')
  })

  test('sessionReuse omits history from user prompt', () => {
    const built = buildPromptParts({
      systemPrompt: 'sys',
      prompt: 'next',
      history: [{ role: 'user', text: 'prior' }],
      limits: DEFAULT_SAFETY_LIMITS,
      sessionReuse: true,
    })
    expect(built.userPrompt).not.toContain('prior')
    expect(built.compactedHistory).toEqual([])
  })
})
