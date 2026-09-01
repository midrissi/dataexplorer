import { describe, expect, it } from 'bun:test'
import { collectEditsAfterMessage, truncateItemsFromMessage } from './chat-revert-edits'
import type { ChatTranscriptItem } from './chat-types'

describe('truncateItemsFromMessage', () => {
  it('removes the target user message and everything after it', () => {
    const items: ChatTranscriptItem[] = [
      { id: 'u1', kind: 'user', text: 'first' },
      { id: 'a1', kind: 'assistant', text: 'reply' },
      { id: 'u2', kind: 'user', text: 'second' },
      { id: 't1', kind: 'tool', callId: '1', name: 'editor', summary: 'done', done: true },
    ]
    const result = truncateItemsFromMessage(items, 'u2')
    expect(result.kept.map((item) => item.id)).toEqual(['u1', 'a1'])
    expect(result.removed.map((item) => item.id)).toEqual(['u2', 't1'])
  })
})

describe('collectEditsAfterMessage', () => {
  it('collects edit tools from removed tail in order', () => {
    const removed: ChatTranscriptItem[] = [
      { id: 'u2', kind: 'user', text: 'edit file' },
      {
        id: 't1',
        kind: 'tool',
        callId: '1',
        name: 'write_to_file',
        summary: 'Project/foo.4dm',
        input: JSON.stringify({
          path: 'Project/foo.4dm',
          old_text: 'a',
          new_text: 'b',
        }),
        done: true,
      },
    ]
    const edits = collectEditsAfterMessage(removed)
    expect(edits).toHaveLength(1)
    expect(edits[0]?.path).toBe('Project/foo.4dm')
    expect(edits[0]?.original).toBe('a')
  })
})
