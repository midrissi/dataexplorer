import { describe, expect, it } from 'bun:test'
import { getOsRevealLabelKey } from './os-reveal-label'

describe('getOsRevealLabelKey', () => {
  it('uses Finder on macOS', () => {
    expect(getOsRevealLabelKey('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(
      'explorer.revealInFinder'
    )
  })

  it('uses File Explorer on Windows', () => {
    expect(getOsRevealLabelKey('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(
      'explorer.revealInFileExplorer'
    )
  })

  it('uses Files on Linux', () => {
    expect(getOsRevealLabelKey('Mozilla/5.0 (X11; Linux x86_64)')).toBe('explorer.revealInFiles')
  })
})
