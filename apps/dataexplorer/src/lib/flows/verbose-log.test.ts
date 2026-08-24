import { describe, expect, test } from 'bun:test'
import { isVerboseNodeLogPayload, upsertRunLog, verboseNodeLogData } from './verbose-log'

describe('verbose-log', () => {
  test('builds and detects a verbose node payload', () => {
    const payload = verboseNodeLogData({
      phase: 'running',
      nodeType: 'http',
      nodeName: 'HTTP',
      inputs: { in: 1 },
    })
    expect(isVerboseNodeLogPayload(payload)).toBe(true)
    expect(payload.phase).toBe('running')
    expect(payload.inputs).toEqual({ in: 1 })
    expect(isVerboseNodeLogPayload({ __kind: 'dryRun', action: 'banner' })).toBe(false)
  })

  test('upsertRunLog replaces an existing id and appends new ones', () => {
    const first = {
      id: 'v1',
      at: 1,
      nodeId: 'n1',
      level: 'debug' as const,
      message: 'HTTP',
      data: verboseNodeLogData({ phase: 'running', nodeType: 'http', nodeName: 'HTTP' }),
    }
    const log = upsertRunLog([], first, 50)
    expect(log).toHaveLength(1)
    const done = upsertRunLog(
      log,
      {
        ...first,
        data: verboseNodeLogData({
          phase: 'done',
          nodeType: 'http',
          nodeName: 'HTTP',
          durationMs: 12,
          outputs: { stdout: { ok: true } },
        }),
      },
      50
    )
    expect(done).toHaveLength(1)
    expect(isVerboseNodeLogPayload(done[0]?.data) && done[0]?.data.phase).toBe('done')
    expect(upsertRunLog(done, { ...first, id: 'v2' }, 50)).toHaveLength(2)
    expect(
      upsertRunLog(upsertRunLog(done, { ...first, id: 'v2' }, 0), { ...first, id: 'v3' }, 0)
    ).toHaveLength(3)
  })
})
