import { describe, expect, test } from 'bun:test'
import { type ClineSdkHandle, ClineSessionPool } from '../sidecar/session-pool'

describe('ClineSessionPool', () => {
  test('matchOrClear keeps session when identity matches', async () => {
    const pool = new ClineSessionPool(
      async () => null,
      () => {}
    )
    const identity = {
      providerId: 'anthropic',
      modelId: 'claude-haiku-4-5-20251001',
      apiKey: 'sk-test',
      workspaceRoot: '/tmp/proj',
      systemPrompt: 'stable',
    }
    pool.remember({
      chatSessionId: 'chat-1',
      sdkSessionId: 'sdk-1',
      identity,
      seenFingerprints: new Set(),
    })
    const matched = await pool.matchOrClear('chat-1', identity)
    expect(matched?.sdkSessionId).toBe('sdk-1')
  })

  test('matchOrClear releases when model changes', async () => {
    let deleted: string | null = null
    const core: ClineSdkHandle = {
      start: async () => ({ sessionId: 'x' }),
      dispose: async () => {},
      delete: async (id) => {
        deleted = id
      },
      stop: async () => {},
      abort: async () => {},
    }
    const pool = new ClineSessionPool(
      async () => core,
      () => {}
    )
    await pool.ensureCore()
    pool.remember({
      chatSessionId: 'chat-1',
      sdkSessionId: 'sdk-1',
      identity: {
        providerId: 'anthropic',
        modelId: 'fast',
        apiKey: 'sk-test',
        workspaceRoot: '/tmp/proj',
        systemPrompt: 'stable',
      },
      seenFingerprints: new Set(),
    })
    const matched = await pool.matchOrClear('chat-1', {
      providerId: 'anthropic',
      modelId: 'strong',
      apiKey: 'sk-test',
      workspaceRoot: '/tmp/proj',
      systemPrompt: 'stable',
    })
    expect(matched).toBeNull()
    expect(deleted).toBe('sdk-1')
    expect(pool.get('chat-1')).toBeUndefined()
  })
})
