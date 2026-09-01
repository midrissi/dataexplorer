import { describe, expect, it } from 'bun:test'
import { findMentionTokenAtOffset, resolveMentionToken } from './chat-types'

const files = [
  { path: 'Project/Sources/manifest.json', name: 'manifest.json' },
  { path: 'Project/Sources/Classes/Agency.4dm', name: 'Agency.4dm' },
]

describe('findMentionTokenAtOffset', () => {
  it('finds a mention token at the caret index', () => {
    const text = 'Check @manifest.json please'
    const start = text.indexOf('@manifest.json')
    const match = findMentionTokenAtOffset(text, start + 2, files)
    expect(match?.token).toBe('manifest.json')
    expect(match?.path).toBe(resolveMentionToken('manifest.json', files))
  })

  it('returns null outside mention tokens', () => {
    const text = 'Check @manifest.json please'
    expect(findMentionTokenAtOffset(text, 0, files)).toBeNull()
  })
})
