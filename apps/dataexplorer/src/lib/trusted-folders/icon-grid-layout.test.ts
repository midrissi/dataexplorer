import { describe, expect, it } from 'bun:test'
import { trustedFolderIconColumnCount } from './icon-grid-layout'

describe('trustedFolderIconColumnCount', () => {
  it('fits as many min-width tiles as the viewport allows', () => {
    expect(trustedFolderIconColumnCount(0)).toBe(1)
    expect(trustedFolderIconColumnCount(140)).toBe(1)
    expect(trustedFolderIconColumnCount(400)).toBe(3)
    expect(trustedFolderIconColumnCount(800)).toBe(6)
  })
})
