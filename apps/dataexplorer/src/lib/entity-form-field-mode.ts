import {
  isNumberAttrType,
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
