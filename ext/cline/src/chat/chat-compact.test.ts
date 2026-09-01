import { describe, expect, test } from 'bun:test'
import { compactTranscriptItems, findTranscriptCompactionCut } from './chat-compact'
import type { ChatTranscriptItem } from './chat-types'

function user(id: string, text: string): ChatTranscriptItem {
  return { id, kind: 'user', text }
}

function assistant(id: string, text: string): ChatTranscriptItem {
  return { id, kind: 'assistant', text }
}

describe('findTranscriptCompactionCut', () => {
  test('returns 0 when fewer than two user turns', () => {
    const items = [user('u1', 'hi'), assistant('a1', 'hello')]
    expect(findTranscriptCompactionCut(items)).toBe(0)
  })

  test('cuts before the second-to-last user turn', () => {
    const items = [
      user('u1', 'first'),
      assistant('a1', 'ok'),
      user('u2', 'second'),
      assistant('a2', 'ok'),
      user('u3', 'third'),
    ]
    expect(findTranscriptCompactionCut(items)).toBe(2)
  })
})

describe('compactTranscriptItems', () => {
  test('no-ops when history is short', () => {
    const items = [user('u1', 'hi'), assistant('a1', 'hello')]
    expect(compactTranscriptItems(items)).toEqual({ items, compacted: false })
  })

  test('inserts a system summary and keeps recent turns', () => {
    const items: ChatTranscriptItem[] = [
      user('u1', 'Explore the auth module'),
      assistant('a1', 'I decided to use JWT instead of sessions'),
      user('u2', 'Now fix the login error'),
      assistant('a2', 'Fixed the null check'),
      user('u3', 'Add tests'),
      assistant('a3', 'Added unit tests'),
    ]
    const result = compactTranscriptItems(items)
    expect(result.compacted).toBe(true)
    expect(result.items[0]?.kind).toBe('system')
    expect(result.items[0]?.text).toContain('Compacted prior context')
    expect(result.items.slice(1).map((item) => item.id)).toEqual(['u2', 'a2', 'u3', 'a3'])
  })
})
