import { describe, expect, it } from 'bun:test'
import { formatModShortcut } from './mod-key-label'

describe('formatModShortcut', () => {
  it('formats primary and shift shortcuts', () => {
    const plain = formatModShortcut({ key: 'P' })
    const shifted = formatModShortcut({ key: 'P', shift: true })
    expect(plain.includes('P')).toBe(true)
    expect(shifted.includes('P')).toBe(true)
    expect(shifted.length).toBeGreaterThan(plain.length)
  })
})
