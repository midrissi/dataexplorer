import { describe, expect, it } from 'bun:test'
import {
  entityFormRecordsEqual,
  entityFormValueForMode,
  initialEntityFormFieldMode,
  isSwitchableEntityAttrType,
  shouldSyncEntityFormFromProps,
  switchableEntityAttrKind,
  toPickerBoolValue,
  toPickerDateValue,
  toPickerNumberValue,
} from './entity-form-field-mode'

describe('entity form field mode', () => {
  it('classifies switchable attribute types', () => {
    expect(switchableEntityAttrKind('date')).toBe('date')
    expect(switchableEntityAttrKind('bool')).toBe('bool')
    expect(switchableEntityAttrKind('long64')).toBe('number')
    expect(switchableEntityAttrKind('image')).toBe('file')
    expect(switchableEntityAttrKind('blob')).toBe('file')
    expect(switchableEntityAttrKind('string')).toBe(null)
    expect(isSwitchableEntityAttrType('image')).toBe(true)
    expect(isSwitchableEntityAttrType('object')).toBe(false)
  })

  it('starts in template mode when the value already has {{ }}', () => {
    expect(initialEntityFormFieldMode('{{$faker.date.anytime}}')).toBe('template')
    expect(initialEntityFormFieldMode('1999-01-01')).toBe('value')
    expect(initialEntityFormFieldMode({ ID: 'abc' })).toBe('value')
  })

  it('converts date/number/bool when switching modes', () => {
    expect(entityFormValueForMode('date', '2001-05-20', 'template')).toBe('2001-05-20')
    expect(entityFormValueForMode('date', '{{$faker.date.anytime}}', 'value')).toBe(null)
    expect(entityFormValueForMode('number', '7', 'template')).toBe('7')
    expect(entityFormValueForMode('bool', true, 'template')).toBe('true')
    expect(entityFormValueForMode('bool', 'false', 'value')).toBe(false)
  })

  it('keeps uploaded/deferred files when switching to template until the user types', () => {
    const uploaded = { ID: 'u1' }
    const deferred = { __deferred: { uri: '/rest/X(1)/photo', image: true } }
    expect(entityFormValueForMode('file', uploaded, 'template')).toEqual(uploaded)
    expect(entityFormValueForMode('file', deferred, 'value')).toEqual(deferred)
    expect(entityFormValueForMode('file', '{{$files.photos}}', 'value')).toBe(null)
    expect(entityFormValueForMode('file', '{{$files.photos}}', 'template')).toBe(
      '{{$files.photos}}'
    )
  })

  it('parses picker values and ignores templates', () => {
    expect(toPickerDateValue('2020-01-15T12:00:00.000Z')).toBe('2020-01-15')
    expect(toPickerDateValue('{{$faker.date.anytime}}')).toBe('')
    expect(toPickerNumberValue('12')).toBe('12')
    expect(toPickerNumberValue('{{$faker.number.int}}')).toBe('')
    expect(toPickerBoolValue('true')).toBe(true)
    expect(toPickerBoolValue('nope')).toBe(false)
  })
})

describe('entity form live persist sync', () => {
  const attrs = [{ name: 'ID_employee', type: 'long' }]

  it('treats matching field maps as equal', () => {
    expect(
      entityFormRecordsEqual(
        { ID_employee: '{{$pick|from:ds.Employee.ID}}' },
        { ID_employee: '{{$pick|from:ds.Employee.ID}}' }
      )
    ).toBe(true)
    expect(
      entityFormRecordsEqual(
        { ID_employee: '{{$pick|from:ds.Employee.ID}}' },
        { ID_employee: '{{item.__KEY}}' }
      )
    ).toBe(false)
  })

  it('does not resync when the parent echoes a $pick FK template', () => {
    const fields = { ID_employee: '{{$pick|from:ds.Employee.ID}}' }
    expect(shouldSyncEntityFormFromProps(fields, { ...fields }, attrs)).toBe(false)
  })

  it('resyncs when the stored FK template is a different expression', () => {
    expect(
      shouldSyncEntityFormFromProps(
        { ID_employee: '{{$pick|from:ds.Employee.ID}}' },
        { ID_employee: '{{item.__KEY}}' },
        attrs
      )
    ).toBe(true)
  })
})
