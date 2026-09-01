import type { SidecarServerMessage } from '../protocol'
import { parseAssistantChoices } from './chat-choice-parse'
import { chatSessionStore } from './chat-session-store'

function resolveSessionId(message: SidecarServerMessage): string {
  const sessionId =
    'sessionId' in message && typeof message.sessionId === 'string' ? message.sessionId : null
  return sessionId ?? chatSessionStore.getSnapshot().activeId
}

export function applySidecarMessage(
  message: SidecarServerMessage,
  labels: { ready: string }
): string | null {
  const sessionId = resolveSessionId(message)

  if (message.type === 'status') {
    chatSessionStore.setStatus(message.text, sessionId)
    return null
  }
  if (message.type === 'error') {
    chatSessionStore.setError(message.message, sessionId)
    chatSessionStore.setBusy(false, sessionId)
    chatSessionStore.setStatus(labels.ready, sessionId)
    chatSessionStore.setThinkingText('', sessionId)
    chatSessionStore.setItems(
      (prev) =>
        prev.filter(
          (item) => !(item.id === 'thinking' && item.kind === 'thinking' && !item.text.trim())
        ),
      sessionId
    )
    return null
  }
  if (message.type === 'thinkingDelta') {
    chatSessionStore.setThinkingText(
      chatSessionStore.getThinkingText(sessionId) + message.text,
      sessionId
    )
    const text = chatSessionStore.getThinkingText(sessionId)
    chatSessionStore.setItems((prev) => {
      const index = prev.findIndex((item) => item.id === 'thinking')
      if (index >= 0) {
        const next = [...prev]
        const current = next[index]
        if (current?.kind === 'thinking') {
          next[index] = { ...current, text, streaming: true }
        }
        return next
      }
      return [...prev, { id: 'thinking', kind: 'thinking', text, streaming: true }]
    }, sessionId)
    return null
  }
  if (message.type === 'thinkingDone') {
    const text = chatSessionStore.getThinkingText(sessionId)
    chatSessionStore.setThinkingText('', sessionId)
    chatSessionStore.setItems((prev) => {
      const without = prev.filter((item) => item.id !== 'thinking')
      if (text.trim()) {
        return [...without, { id: `th-${Date.now()}`, kind: 'thinking', text, streaming: false }]
      }
      if (chatSessionStore.isSessionBusy(sessionId)) {
        return [...without, { id: 'thinking', kind: 'thinking', text: '', streaming: true }]
      }
      return without
    }, sessionId)
    return null
  }
  if (message.type === 'toolCall') {
    if (!chatSessionStore.getThinkingText(sessionId).trim()) {
      chatSessionStore.setItems(
        (prev) => prev.filter((item) => !(item.id === 'thinking' && item.kind === 'thinking')),
        sessionId
      )
    }
    chatSessionStore.setItems((prev) => {
      if (prev.some((item) => item.kind === 'tool' && item.callId === message.callId)) {
        return prev.map((item) =>
          item.kind === 'tool' && item.callId === message.callId
            ? {
                ...item,
                name: message.name,
                summary: message.summary,
                input: message.input ?? item.input,
                done: false,
              }
            : item
        )
      }
      return [
        ...prev,
        {
          id: `tool-${message.callId}`,
          kind: 'tool' as const,
          callId: message.callId,
          name: message.name,
          summary: message.summary,
          input: message.input,
          done: false,
        },
      ]
    }, sessionId)
    return null
  }
  if (message.type === 'toolResult') {
    chatSessionStore.setItems((prev) => {
      const byId = prev.findIndex((item) => item.kind === 'tool' && item.callId === message.callId)
      const byName =
        byId >= 0
          ? -1
          : prev.findIndex(
              (item) => item.kind === 'tool' && item.name === message.name && !item.done
            )
      const index = byId >= 0 ? byId : byName
      if (index < 0) {
        return [
          ...prev,
          {
            id: `tool-${message.callId}`,
            kind: 'tool' as const,
            callId: message.callId,
            name: message.name,
            summary: message.summary,
            output: message.output,
            error: message.error,
            done: true,
          },
        ]
      }
      const next = [...prev]
      const current = next[index]
      if (current?.kind === 'tool') {
        next[index] = {
          ...current,
          summary: message.summary,
          output: message.output ?? current.output,
          error: message.error,
          done: true,
        }
      }
      return next
    }, sessionId)
    return null
  }
  if (message.type === 'assistantDelta') {
    const chunk = message.text
    if (/^\s*\{"type":"/.test(chunk) || /^\s*\{"type":\s*"/.test(chunk)) {
      return null
    }
    if (!chatSessionStore.getThinkingText(sessionId).trim()) {
      chatSessionStore.setItems(
        (prev) => prev.filter((item) => !(item.id === 'thinking' && item.kind === 'thinking')),
        sessionId
      )
    }
    chatSessionStore.setDraftText(chatSessionStore.getDraftText(sessionId) + chunk, sessionId)
    const draft = chatSessionStore.getDraftText(sessionId)
    chatSessionStore.setItems((prev) => {
      const index = prev.findIndex((item) => item.id === 'streaming')
      if (index >= 0) {
        const next = [...prev]
        const current = next[index]
        if (current?.kind === 'assistant') {
          next[index] = { ...current, text: draft }
        }
        return next
      }
      return [...prev, { id: 'streaming', kind: 'assistant', text: draft }]
    }, sessionId)
    return null
  }
  if (message.type === 'assistantDone') {
    const streamed = chatSessionStore.getDraftText(sessionId)
    chatSessionStore.setDraftText('', sessionId)
    chatSessionStore.setBusy(false, sessionId)
    chatSessionStore.setStatus(labels.ready, sessionId)
    if (!chatSessionStore.getThinkingText(sessionId).trim()) {
      chatSessionStore.setThinkingText('', sessionId)
    }
    const raw = (message.text || streamed).trim()
    const looksLikeAgentJson = /^\s*\{"type":"/.test(raw)
    const text = looksLikeAgentJson ? streamed.trim() : raw
    const messageId = `a-${Date.now()}`
    chatSessionStore.setItems((prev) => {
      const closedTools = prev.map((item) =>
        item.kind === 'tool' && !item.done
          ? { ...item, done: true, summary: item.summary || 'done' }
          : item
      )
      const without = closedTools.filter(
        (item) =>
          item.id !== 'streaming' &&
          !(item.id === 'thinking' && item.kind === 'thinking' && !item.text.trim())
      )
      if (!text) return without
      return [...without, { id: messageId, kind: 'assistant', text }]
    }, sessionId)
    const soft = text ? parseAssistantChoices(text) : null
    if (soft) {
      chatSessionStore.setSoftChoice({ ...soft, messageId }, sessionId)
    } else {
      chatSessionStore.clearSoftChoice(sessionId)
    }
    chatSessionStore.markSessionAnswered(sessionId)
    return null
  }
  if (message.type === 'approvalNeeded') {
    chatSessionStore.setPendingApproval(message, sessionId)
    return null
  }
  if (message.type === 'choiceNeeded') {
    chatSessionStore.setPendingChoice(message, sessionId)
    return null
  }
  return sessionId
}

export { resolveSessionId }
