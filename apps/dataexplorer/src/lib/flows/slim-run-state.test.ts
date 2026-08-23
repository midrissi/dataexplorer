import { describe, expect, test } from 'bun:test'
import { slimNodeOutputs, toWorkerProgressState } from './slim-run-state'

describe('slimNodeOutputs', () => {
  test('keeps count and a short entity sample', () => {
    const entities = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `n${i}` }))
    const slim = slimNodeOutputs({
      gen: {
        stdout: {
          dataclass: 'Person',
          created: true,
          count: 50,
          entities,
        },
      },
    })
    const stdout = (
      slim.gen as { stdout: { count: number; entities: unknown[]; __truncated: boolean } }
    ).stdout
    expect(stdout.count).toBe(50)
    expect(stdout.entities).toHaveLength(20)
    expect(stdout.__truncated).toBe(true)
  })
})

describe('toWorkerProgressState', () => {
  test('keeps counts and drops log/item/env', () => {
    const slim = toWorkerProgressState({
      completed: 36,
      total: 48,
      currentNodeName: 'Pair plan',
      status: 'running',
      log: [{ id: '1', at: 1, nodeId: null, level: 'info', message: 'x' }],
      item: { huge: true },
      env: { a: '1' },
      nodeOutputs: {},
    })
    expect(slim).toEqual({
      completed: 36,
      total: 48,
      currentNodeName: 'Pair plan',
      status: 'running',
      nodeOutputs: {},
    })
    expect('log' in slim).toBe(false)
    expect('item' in slim).toBe(false)
  })
})
