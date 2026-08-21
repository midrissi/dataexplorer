import { describe, expect, test } from 'bun:test'
import {
  buildEvaluateExtraLib,
  buildRunEvaluateBindings,
  inferTsType,
  runEvaluateCode,
} from './evaluate'
import type { FlowRunState } from './types'

describe('inferTsType', () => {
  test('infers nested object paths', () => {
    const type = inferTsType({ in: { status: 200, body: null } })
    expect(type).toContain('in:')
    expect(type).toContain('status: number')
    expect(type).toContain('body: null')
  })
})

describe('EVALUATE_EXTRALIB', () => {
  test('types named node ports as any so .entities is valid', async () => {
    const { EVALUATE_EXTRALIB } = await import('./evaluate')
    expect(EVALUATE_EXTRALIB).toContain('[portName: string]: any')
    expect(EVALUATE_EXTRALIB).toContain('stdout?: any')
  })
})

describe('buildRunEvaluateBindings', () => {
  test('exposes inputs.in from the focused node', async () => {
    const run: FlowRunState = {
      runId: 'r1',
      flowId: 'f1',
      flowName: 'Demo',
      status: 'paused',
      currentNodeId: 'log1',
      currentNodeName: 'Log',
      completed: 1,
      total: 2,
      nodeStatus: { log1: 'paused' },
      startedAt: Date.now(),
      log: [],
      nodeOutputs: {
        log1: {
          output: [],
          input: [{ status: 204 }],
          inputs: { in: { status: 204 } },
        },
      },
      vars: { datasetSize: 'Tiny' },
      env: { API: 'https://example.test' },
      index: 0,
    }

    const bindings = buildRunEvaluateBindings(run)
    expect(bindings.inputs.in).toEqual({ status: 204 })
    expect(bindings.vars.datasetSize).toBe('Tiny')

    const result = await runEvaluateCode('inputs.in.status', bindings)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value).toBe(204)

    const withMain = await runEvaluateCode(
      `async function main() {
  return inputs.in.status
}`,
      bindings
    )
    expect(withMain.ok).toBe(true)
    if (withMain.ok) expect(withMain.value).toBe(204)

    const lib = buildEvaluateExtraLib(bindings)
    expect(lib).toContain('declare const inputs:')
    expect(lib).toContain('status: number')
  })
})
