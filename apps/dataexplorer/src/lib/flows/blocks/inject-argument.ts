/** Map inject config ↔ Method Executor `RuntimeArgument` (same typed value row). */

import { changeRuntimeArgumentKind } from '~/components/MethodExecutor/runtime-argument-kind'
import type { RuntimeArgument } from '~/store/method-executor-types'
import type { InjectPayloadType } from '../types'
import { asString } from './helpers'

export const INJECT_RUNTIME_KINDS = ['string', 'number', 'boolean', 'date', 'custom'] as const

export type InjectKindOption = (typeof INJECT_RUNTIME_KINDS)[number] | 'timestamp'

const PAYLOAD_TYPES = new Set<InjectPayloadType>([
  'string',
  'number',
  'boolean',
  'date',
  'json',
  'timestamp',
])

export function asPayloadType(value: unknown): InjectPayloadType {
  const raw = asString(value).trim()
  return PAYLOAD_TYPES.has(raw as InjectPayloadType) ? (raw as InjectPayloadType) : 'string'
}

function truthyString(raw: string): boolean {
  const s = raw.trim().toLowerCase()
  return s === 'true' || s === '1' || s === 'yes' || s === 'on'
}

export function injectKindFromPayloadType(type: InjectPayloadType): InjectKindOption {
  if (type === 'json') return 'custom'
  return type
}

export function payloadTypeFromInjectKind(kind: InjectKindOption): InjectPayloadType {
  if (kind === 'custom') return 'json'
  return kind
}

/** Build the inspector argument. Timestamp has no value field — returns a string stub. */
export function injectConfigToArgument(
  config: Record<string, unknown>,
  id: string
): RuntimeArgument {
  const type = asPayloadType(config.payloadType)
  const text = asString(config.payload)
  const common = { id, name: 'payload' as const }
  if (type === 'number') return { ...common, kind: 'number', value: text }
  if (type === 'boolean') {
    return { ...common, kind: 'boolean', value: text.trim() === '' ? true : truthyString(text) }
  }
  if (type === 'date') return { ...common, kind: 'date', value: text }
  if (type === 'json') return { ...common, kind: 'custom', value: text }
  return { ...common, kind: 'string', value: text }
}

export function argumentToInjectPatch(argument: RuntimeArgument): {
  payloadType: InjectPayloadType
  payload: string
} {
  if (argument.kind === 'boolean') {
    return { payloadType: 'boolean', payload: argument.value ? 'true' : 'false' }
  }
  if (argument.kind === 'custom') {
    return { payloadType: 'json', payload: argument.value }
  }
  if (argument.kind === 'number') {
    return { payloadType: 'number', payload: argument.value }
  }
  if (argument.kind === 'date') {
    return { payloadType: 'date', payload: argument.value }
  }
  if (argument.kind === 'string') {
    return { payloadType: 'string', payload: argument.value }
  }
  return { payloadType: 'string', payload: '' }
}

export function applyInjectKind(
  argument: RuntimeArgument,
  kind: InjectKindOption
): { payloadType: InjectPayloadType; payload: string } {
  if (kind === 'timestamp') {
    return { payloadType: 'timestamp', payload: argumentToInjectPatch(argument).payload }
  }
  return argumentToInjectPatch(changeRuntimeArgumentKind(argument, kind))
}

const BETWEEN_UNSAFE = /[{}|,]/

/** Saved `random` nodes become inject + `$faker.number.*` (same typed payload as Method Executor). */
export function migrateRandomConfigToInject(config: Record<string, unknown>): {
  payloadType: 'number'
  payload: string
  delayMs: number
} {
  const min = asString(config.min).trim() || '0'
  const max = asString(config.max).trim() || '1'
  const helper = config.integer === true ? '$faker.number.int' : '$faker.number.float'
  const canRange = !BETWEEN_UNSAFE.test(min) && !BETWEEN_UNSAFE.test(max)
  return {
    payloadType: 'number',
    payload: canRange ? `{{${helper} | between:${min},${max}}}` : `{{${helper}}}`,
    delayMs: 0,
  }
}
