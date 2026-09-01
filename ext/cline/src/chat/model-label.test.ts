import { describe, expect, test } from 'bun:test'
import { AUTO_MODEL_VALUE, shortModelLabel } from './model-label'

describe('shortModelLabel', () => {
  test('maps common ids to short badges', () => {
    expect(shortModelLabel('claude-haiku-4-5-20251001')).toBe('haiku')
    expect(shortModelLabel('anthropic/claude-sonnet-4')).toBe('sonnet')
    expect(shortModelLabel(AUTO_MODEL_VALUE)).toBe('Auto')
  })
})
