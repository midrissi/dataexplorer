import { describe, expect, it } from 'bun:test'
import { truncateItemsFromMessage } from './chat-revert-edits'

describe('chat session truncate helper', () => {
  it('returns empty removed list when message is missing', () => {
    const result = truncateItemsFromMessage([{ id: 'u1', kind: 'user', text: 'hi' }], 'missing')
    expect(result.removed).toEqual([])
    expect(result.kept).toHaveLength(1)
  })
})
