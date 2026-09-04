import { describe, expect, it } from 'bun:test'
import { relatedDataclassName, relationKindFromSchema } from './related-dataclass'

describe('relatedDataclassName', () => {
  it('strips the Selection suffix used by 1-N types', () => {
    expect(relatedDataclassName('EmployeeSelection')).toBe('Employee')
  })

  it('keeps a relatedEntity dataclass name', () => {
    expect(relatedDataclassName('Company')).toBe('Company')
  })

  it('returns empty for missing type', () => {
    expect(relatedDataclassName(undefined)).toBe('')
    expect(relatedDataclassName('')).toBe('')
  })
})

describe('relationKindFromSchema', () => {
  it('reads kind and behavior', () => {
    expect(relationKindFromSchema({ kind: 'relatedEntities' })).toBe('relatedEntities')
    expect(relationKindFromSchema({ kind: 'calculated', behavior: 'relatedEntity' })).toBe(
      'relatedEntity'
    )
    expect(relationKindFromSchema({ kind: 'storage' })).toBeNull()
  })
})
