import { describe, expect, test } from 'bun:test'
import {
  buildEvaluateExtraLib,
  buildRunEvaluateBindings,
  inferTsType,
  runEvaluateCode,
  stripLightTypescript,
} from './evaluate'
import type { FlowRunState } from './types'

describe('stripLightTypescript', () => {
  test('does not mangle ternaries or object literal values', () => {
    const src = `
async function main() {
  const tires = tireRoll < 97 ? 'Summer' : tireRoll === 99 ? 'Winter' : 'All-season'
  return { inMaintenance: false, tires, label: true }
}
`
    const out = stripLightTypescript(src)
    expect(out).toContain(": tireRoll === 99 ? 'Winter'")
    expect(out).toContain('inMaintenance: false')
    expect(out).toContain('label: true')
  })

  test('does not turn object props after commas into shorthand', () => {
    const src = `
rows.push({
  agency: { __KEY: keyOf(agency) },
  buyingDate,
  mileage: 31 * age,
  inMaintenance: false,
  tires,
})
`
    const out = stripLightTypescript(src)
    expect(out).toContain('inMaintenance: false')
    expect(out).not.toMatch(/inMaintenance\s*,/)
  })

  test('still strips param and binding type annotations', () => {
    expect(stripLightTypescript('const x: string = "a"')).toBe('const x = "a"')
    expect(stripLightTypescript('function f(a: number, b: string) { return a }')).toBe(
      'function f(a, b) { return a }'
    )
    expect(stripLightTypescript('async function main(): Promise<void> {\n  return\n}')).toMatch(
      /async function main\(\)\s*\{/
    )
    expect(stripLightTypescript('function g(x: MyType) { return x }')).toBe(
      'function g(x) { return x }'
    )
  })

  test('strips as-assertions without eating English "as soon" in strings', () => {
    expect(stripLightTypescript('const n = value as number')).toBe('const n = value')
    expect(stripLightTypescript('const c = x as const')).toBe('const c = x')
    const prose = `const remarks = ['repaired as soon as possible.']`
    expect(stripLightTypescript(prose)).toBe(prose)
  })
})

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
    expect(EVALUATE_EXTRALIB).toContain('declare const acc:')
  })
})

describe('runEvaluateCode acc', () => {
  test('exposes acc for Scan / Reduce expressions', async () => {
    const result = await runEvaluateCode('(acc ?? 0) + Number(item)', {
      env: {},
      vars: {},
      nodes: {},
      input: [2],
      inputs: { in: 2 },
      item: 2,
      index: 0,
      acc: 3,
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value).toBe(5)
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
