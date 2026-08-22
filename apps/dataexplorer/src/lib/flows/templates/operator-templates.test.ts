import { describe, expect, test } from 'bun:test'
import { createRunnerControl, runFlowDocument } from '../runner'
import type { FlowIoResponse } from '../types'
import { createFlowTemplate } from './catalog'

const host = (logs: string[]) => ({
  invokeIo: async (req: { id?: string }) =>
    ({ id: req.id ?? '1', ok: true, result: null }) satisfies FlowIoResponse,
  onProgress: () => {},
  onLog: (e: { message: string }) => logs.push(e.message),
  control: createRunnerControl(),
})

describe('operator flow templates', () => {
  test('pipeline tour logs [4, 8, 12]', async () => {
    const logs: string[] = []
    const result = await runFlowDocument(createFlowTemplate('operators'), host(logs), {
      runId: 'tpl-ops',
    })
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('4') && m.includes('8') && m.includes('12'))).toBe(true)
  })

  test('combine ForkJoin logs [10, 20]', async () => {
    const logs: string[] = []
    const result = await runFlowDocument(createFlowTemplate('operators-combine'), host(logs), {
      runId: 'tpl-ops-combine',
    })
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('10') && m.includes('20'))).toBe(true)
  })

  test('accumulate Scan and Reduce logs running totals and sum', async () => {
    const logs: string[] = []
    const result = await runFlowDocument(createFlowTemplate('operators-accumulate'), host(logs), {
      runId: 'tpl-ops-acc',
    })
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('Scan') && m.includes('10'))).toBe(true)
    expect(logs.some((m) => m.includes('Reduce') && m.includes('10'))).toBe(true)
  })

  test('slice Distinct / Skip / Take last logs [3, 4]', async () => {
    const logs: string[] = []
    const result = await runFlowDocument(createFlowTemplate('operators-slice'), host(logs), {
      runId: 'tpl-ops-slice',
    })
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('3') && m.includes('4'))).toBe(true)
  })
})

describe('evaluate-logic template', () => {
  test('If routes 75 ≥ 50 to PASS', async () => {
    const logs: string[] = []
    const result = await runFlowDocument(createFlowTemplate('evaluate-logic'), host(logs), {
      runId: 'tpl-eval-logic',
    })
    expect(result.status).toBe('done')
    expect(logs.some((m) => m.includes('PASS') && m.includes('75'))).toBe(true)
    expect(logs.some((m) => m.includes('FAIL'))).toBe(false)
  })
})

describe('query-data template', () => {
  test('Set vars then query logs all fetched keys', async () => {
    const logs: string[] = []
    const tops: unknown[] = []
    const result = await runFlowDocument(
      createFlowTemplate('query-data'),
      {
        invokeIo: async (req) => {
          if (req.kind === 'query') {
            const top = Number(req.payload.top) || 0
            tops.push(top)
            const entities = Array.from({ length: top }, (_, i) => ({ __KEY: String(i + 1) }))
            return {
              id: req.id ?? '1',
              ok: true,
              result: { __COUNT: 42, __SENT: top, entities },
            } satisfies FlowIoResponse
          }
          return { id: req.id ?? '1', ok: true, result: null } satisfies FlowIoResponse
        },
        onProgress: () => {},
        onLog: (e) => logs.push(e.message),
        control: createRunnerControl(),
      },
      { runId: 'tpl-query-data' }
    )
    expect(result.status).toBe('done')
    expect(tops).toEqual([10])
    expect(logs.some((m) => m.includes('fetched 10'))).toBe(true)
    expect(logs.some((m) => m.includes('10'))).toBe(true)
    expect(logs.join('\n')).toContain('"1"')
    expect(logs.join('\n')).toContain('"10"')
  })
})
