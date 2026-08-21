import { describe, expect, test } from 'bun:test'
import type { InjectPayloadType } from '../types'
import {
  applyInjectKind,
  argumentToInjectPatch,
  asPayloadType,
  injectConfigToArgument,
  injectKindFromPayloadType,
  migrateRandomConfigToInject,
} from './inject-argument'

describe('inject argument mapping', () => {
  test('asPayloadType falls back to string', () => {
    expect(asPayloadType('json')).toBe('json')
    expect(asPayloadType('date')).toBe('date')
    expect(asPayloadType('nope')).toBe('string')
  })

  test('round-trips string, number, boolean, date, json', () => {
    const cases: Array<{ payloadType: InjectPayloadType; payload: string }> = [
      { payloadType: 'string', payload: 'hello {{vars.x}}' },
      { payloadType: 'number', payload: '{{vars.n}}' },
      { payloadType: 'boolean', payload: 'false' },
      { payloadType: 'date', payload: '2026-08-21' },
      { payloadType: 'json', payload: '{ "ok": true }' },
    ]
    for (const cfg of cases) {
      const argument = injectConfigToArgument(cfg, 'id')
      expect(argumentToInjectPatch(argument)).toEqual(cfg)
    }
  })

  test('empty boolean payload is true', () => {
    const argument = injectConfigToArgument({ payloadType: 'boolean', payload: '' }, 'id')
    expect(argument).toMatchObject({ kind: 'boolean', value: true })
  })

  test('timestamp maps to timestamp kind and keeps payload when switching away', () => {
    expect(injectKindFromPayloadType('timestamp')).toBe('timestamp')
    const argument = injectConfigToArgument({ payloadType: 'timestamp', payload: 'kept' }, 'id')
    expect(applyInjectKind(argument, 'string')).toEqual({
      payloadType: 'string',
      payload: 'kept',
    })
    expect(applyInjectKind(argument, 'timestamp')).toEqual({
      payloadType: 'timestamp',
      payload: 'kept',
    })
  })

  test('switching string digits to number keeps the value', () => {
    const argument = injectConfigToArgument({ payloadType: 'string', payload: '42' }, 'id')
    expect(applyInjectKind(argument, 'number')).toEqual({
      payloadType: 'number',
      payload: '42',
    })
  })

  test('migrateRandomConfigToInject uses faker between when bounds are plain', () => {
    expect(migrateRandomConfigToInject({ min: 2, max: 8, integer: true })).toEqual({
      payloadType: 'number',
      payload: '{{$faker.number.int | between:2,8}}',
      delayMs: 0,
    })
    expect(migrateRandomConfigToInject({ min: '0', max: '1' })).toEqual({
      payloadType: 'number',
      payload: '{{$faker.number.float | between:0,1}}',
      delayMs: 0,
    })
    expect(migrateRandomConfigToInject({ min: '{{vars.lo}}', max: '9', integer: true })).toEqual({
      payloadType: 'number',
      payload: '{{$faker.number.int}}',
      delayMs: 0,
    })
  })
})
