import { describe, expect, test } from 'bun:test'
import type { AssistantMessage } from '@4djs/assistant/core'
import { visibleChatMessages } from './visible-chat-messages'

function msg(patch: Partial<AssistantMessage>): AssistantMessage {
  return {
    id: '1',
    role: 'assistant',
    content: 'hi',
    timestamp: 1,
    ...patch,
  }
}

describe('visibleChatMessages', () => {
  test('hides welcome and compact summaries', () => {
    const visible = visibleChatMessages([
      msg({ id: 'welcome', content: 'w' }),
      msg({ id: 'compact-summary-1', content: 's' }),
      msg({ id: 'u1', role: 'user', content: 'q' }),
      msg({ id: 'a1', role: 'assistant', content: 'a' }),
    ])
    expect(visible.map((m) => m.id)).toEqual(['u1', 'a1'])
  })
})
