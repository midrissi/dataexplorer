import {
  isNumberAttrType,
  prepareEntityFormData,
  stringHasEnvTemplate,
  toDateOnlyString,
} from '~/lib/env/coerce-entity-data'
/** Direct path: bun tests don't re-export this name from `@4d/rest`. */
import { dateValueToInputValue } from '../../../../packages/rest/src/utils/format'

export type EntityFormFieldMode = 'value' | 'template'
export type EntityFormSwitchableKind = 'number' | 'date' | 'bool' | 'file'

export function switchableEntityAttrKind(type: string): EntityFormSwitchableKind | null {
  if (type === 'bool') return 'bool'
  if (type === 'date') return 'date'
  if (isNumberAttrType(type)) return 'number'
  if (type === 'image' || type === 'blob') return 'file'
  return null
}

export function isSwitchableEntityAttrType(type: string): boolean {
  return switchableEntityAttrKind(type) != null
}

export function initialEntityFormFieldMode(fieldValue: unknown): EntityFormFieldMode {
  return typeof fieldValue === 'string' && stringHasEnvTemplate(fieldValue) ? 'template' : 'value'
}

function jsonEqual(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/** Shallow field-map equality; nested objects compare by JSON. */
export function entityFormRecordsEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  const aKeys = Object.keys(a)
  const bKeys = Object.keys(b)
  if (aKeys.length !== bKeys.length) return false
  for (const key of aKeys) {
    if (!Object.hasOwn(b, key)) return false
    const av = a[key]
    const bv = b[key]
    if (Object.is(av, bv)) continue
    if (av != null && bv != null && typeof av === 'object' && typeof bv === 'object') {
      if (jsonEqual(av, bv)) continue
    }
    return false
  }
  return true
}

/**
 * True when `incoming` is a new entity/config (not an echo of the in-progress form).
 * Live-persisted templates like `{{$pick|from:ds.Employee.ID}}` must not remount the form.
 */
export function shouldSyncEntityFormFromProps(
  current: Record<string, unknown>,
  incoming: Record<string, unknown>,
  attributes: ReadonlyArray<{ name: string; type: string }>
): boolean {
  if (entityFormRecordsEqual(current, incoming)) return false
  return !entityFormRecordsEqual(prepareEntityFormData(current, attributes), incoming)
}

export function dateDisplayValue(fieldValue: unknown): string {
  if (fieldValue != null && typeof fieldValue === 'string' && stringHasEnvTemplate(fieldValue)) {
    return fieldValue
  }
  return dateValueToInputValue(fieldValue) || (fieldValue != null ? String(fieldValue) : '')
}

export function numberDisplayValue(fieldValue: unknown): string {
  return fieldValue != null ? String(fieldValue) : ''
}

export function boolDisplayValue(fieldValue: unknown): string {
  if (fieldValue == null) return ''
  if (typeof fieldValue === 'boolean') return fieldValue ? 'true' : 'false'
  return String(fieldValue)
}

export function fileDisplayValue(fieldValue: unknown): string {
  return typeof fieldValue === 'string' ? fieldValue : ''
}

export function toPickerDateValue(fieldValue: unknown): string {
  if (fieldValue == null) return ''
  if (typeof fieldValue === 'string') {
    if (stringHasEnvTemplate(fieldValue)) return ''
    return toDateOnlyString(fieldValue) ?? dateValueToInputValue(fieldValue)
  }
  return dateValueToInputValue(fieldValue)
}

export function toPickerNumberValue(fieldValue: unknown): string {
  if (fieldValue == null) return ''
  if (typeof fieldValue === 'string' && stringHasEnvTemplate(fieldValue)) return ''
  const num = typeof fieldValue === 'number' ? fieldValue : Number(fieldValue)
  return Number.isFinite(num) ? String(num) : ''
}

export function toPickerBoolValue(fieldValue: unknown): boolean {
  if (typeof fieldValue === 'boolean') return fieldValue
  if (typeof fieldValue === 'string') {
    const lower = fieldValue.trim().toLowerCase()
    if (lower === 'true') return true
    if (lower === 'false') return false
  }
  return false
}

function isUploadedFileValue(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) && 'ID' in value)
}

function isDeferredMediaValue(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return '__deferred' in value
}

/** Convert a field value when switching between native input and template text. */
export function entityFormValueForMode(
  kind: EntityFormSwitchableKind,
  fieldValue: unknown,
  mode: EntityFormFieldMode
): unknown {
  if (kind === 'file') {
    if (mode === 'template') {
      if (typeof fieldValue === 'string') return fieldValue === '' ? null : fieldValue
      // Keep upload IDs / deferred pictures until the user types a template.
      return fieldValue
    }
    if (isUploadedFileValue(fieldValue) || isDeferredMediaValue(fieldValue)) return fieldValue
    return null
  }

  if (mode === 'template') {
    const asText =
      kind === 'date'
        ? dateDisplayValue(fieldValue)
        : kind === 'bool'
          ? boolDisplayValue(fieldValue)
          : numberDisplayValue(fieldValue)
    return asText === '' ? null : asText
  }

  if (kind === 'date') return toPickerDateValue(fieldValue) || null
  if (kind === 'bool') return toPickerBoolValue(fieldValue)
  const raw = toPickerNumberValue(fieldValue)
  return raw === '' ? null : raw
}
