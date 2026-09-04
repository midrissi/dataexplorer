import type { SidecarServerMessage } from '../protocol'
import { parseAssistantChoices } from './chat-choice-parse'
import { chatSessionStore } from './chat-session-store'
import type { ChatTranscriptItem } from './chat-types'

function resolveSessionId(message: SidecarServerMessage): string {
  const sessionId =
    'sessionId' in message && typeof message.sessionId === 'string' ? message.sessionId : null
  return sessionId ?? chatSessionStore.getSnapshot().activeId
}

function resolveModelId(sessionId: string, messageModelId: string | undefined): string | undefined {
  return messageModelId || chatSessionStore.getActiveModelId(sessionId) || undefined
}

function hasVisibleActivity(items: ChatTranscriptItem[]): boolean {
  return items.some(
    (item) =>
      (item.kind === 'thinking' && item.streaming) ||
      (item.kind === 'tool' && !item.done) ||
      item.id === 'streaming'
  )
}

function ensureWorkingPlaceholder(sessionId: string, modelId?: string): void {
  if (!chatSessionStore.isSessionBusy(sessionId)) return
  const turn = chatSessionStore.getSnapshot()
  if (turn.pendingApproval || turn.pendingChoice) return

  const now = Date.now()
  const resolvedModelId = modelId ?? chatSessionStore.getActiveModelId(sessionId) ?? undefined
  chatSessionStore.setItems((prev) => {
    if (hasVisibleActivity(prev)) return prev
    return [
      ...prev,
      {
        id: 'thinking',
        kind: 'thinking' as const,
        text: '',
        streaming: true,
        modelId: resolvedModelId,
        startedAt: now,
      },
    ]
  }, sessionId)
}

export function applySidecarMessage(
  message: SidecarServerMessage,
  labels: {
    ready: string
    callingModel: string
    callingModelStep: (step: number) => string
    reasoning: string
    thinking: string
  }
): string | null {
  const sessionId = resolveSessionId(message)

  if (message.type === 'status') {
    const stepMatch = /^Calling model \(step (\d+)\)…$/.exec(message.text)
    const text = stepMatch
      ? labels.callingModelStep(Number(stepMatch[1]))
      : message.text === 'Calling model…'
        ? labels.callingModel
        : message.text === 'Thinking…'
          ? labels.thinking
          : message.text === 'Reasoning…'
            ? labels.reasoning
            : message.text
    chatSessionStore.setStatus(text, sessionId)
    if (text !== labels.ready) {
      ensureWorkingPlaceholder(sessionId)
    }
    return null
  }
  if (message.type === 'modelUsed') {
    chatSessionStore.setActiveModelId(message.modelId, sessionId)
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
    const modelId = resolveModelId(sessionId, message.modelId)
    const now = Date.now()
    chatSessionStore.setThinkingText(
      chatSessionStore.getThinkingText(sessionId) + message.text,
      sessionId
    )
    const text = chatSessionStore.getThinkingText(sessionId)
    chatSessionStore.setItems((prev) => {
      const withoutStreaming = prev.filter((item) => item.id !== 'streaming')
      const index = withoutStreaming.findIndex((item) => item.id === 'thinking')
      if (index >= 0) {
        const next = [...withoutStreaming]
        const current = next[index]
        if (current?.kind === 'thinking') {
          next[index] = {
            ...current,
            text,
            streaming: true,
            modelId: modelId ?? current.modelId,
            startedAt: current.startedAt ?? now,
          }
        }
        return next
      }
      return [
        ...withoutStreaming,
        {
          id: 'thinking',
          kind: 'thinking',
          text,
          streaming: true,
          modelId,
          startedAt: now,
        },
      ]
    }, sessionId)
    return null
  }
  if (message.type === 'thinkingDone') {
    const text = chatSessionStore.getThinkingText(sessionId)
    const modelId = chatSessionStore.getActiveModelId(sessionId) || undefined
    const now = Date.now()
    chatSessionStore.setThinkingText('', sessionId)
    chatSessionStore.setItems((prev) => {
      const without = prev.filter((item) => item.id !== 'thinking' && item.id !== 'streaming')
      const prior = prev.find((item) => item.id === 'thinking' && item.kind === 'thinking')
      const startedAt = prior && prior.kind === 'thinking' ? (prior.startedAt ?? now) : now
      if (text.trim()) {
        return [
          ...without,
          {
            id: `th-${now}`,
            kind: 'thinking',
            text,
            streaming: false,
            modelId,
            startedAt,
            durationMs: Math.max(0, now - startedAt),
          },
        ]
      }
      if (chatSessionStore.isSessionBusy(sessionId)) {
        return [
          ...without,
          { id: 'thinking', kind: 'thinking', text: '', streaming: true, modelId, startedAt: now },
        ]
      }
      return without
    }, sessionId)
    return null
  }
  if (message.type === 'toolCall') {
    const modelId = resolveModelId(sessionId, message.modelId)
    const now = Date.now()
    if (!chatSessionStore.getThinkingText(sessionId).trim()) {
      chatSessionStore.setItems(
        (prev) => prev.filter((item) => !(item.id === 'thinking' && item.kind === 'thinking')),
        sessionId
      )
    }
    chatSessionStore.setItems((prev) => {
      const base = prev.filter((item) => item.id !== 'streaming')
      if (base.some((item) => item.kind === 'tool' && item.callId === message.callId)) {
        return base.map((item) =>
          item.kind === 'tool' && item.callId === message.callId
            ? {
                ...item,
                name: message.name,
                summary: message.summary,
                input: message.input ?? item.input,
                done: false,
                modelId: modelId ?? item.modelId,
                startedAt: item.startedAt ?? now,
              }
            : item
        )
      }
      return [
        ...base,
        {
          id: `tool-${message.callId}`,
          kind: 'tool' as const,
          callId: message.callId,
          name: message.name,
          summary: message.summary,
          input: message.input,
          done: false,
          modelId,
          startedAt: now,
        },
      ]
    }, sessionId)
    return null
  }
  if (message.type === 'toolResult') {
    const modelId = resolveModelId(sessionId, message.modelId)
    const now = Date.now()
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
          ...prev.filter((item) => item.id !== 'streaming'),
          {
            id: `tool-${message.callId}`,
            kind: 'tool' as const,
            callId: message.callId,
            name: message.name,
            summary: message.summary,
            output: message.output,
            error: message.error,
            done: true,
            modelId,
            startedAt: now,
            durationMs: 0,
          },
        ]
      }
      const next = [...prev]
      const current = next[index]
      if (current?.kind === 'tool') {
        const startedAt = current.startedAt ?? now
        next[index] = {
          ...current,
          summary: message.summary,
          output: message.output ?? current.output,
          error: message.error,
          done: true,
          modelId: modelId ?? current.modelId,
          startedAt,
          durationMs: Math.max(0, now - startedAt),
        }
      }
      return next
    }, sessionId)
    ensureWorkingPlaceholder(sessionId, modelId)
    return null
  }
  if (message.type === 'assistantDelta') {
    const chunk = message.text
    if (/^\s*\{"type":"/.test(chunk) || /^\s*\{"type":\s*"/.test(chunk)) {
      return null
    }
    const modelId = resolveModelId(sessionId, message.modelId)
    const now = Date.now()
    if (!chatSessionStore.getThinkingText(sessionId).trim()) {
      chatSessionStore.setItems(
        (prev) => prev.filter((item) => !(item.id === 'thinking' && item.kind === 'thinking')),
        sessionId
      )
    }
    chatSessionStore.setDraftText(chatSessionStore.getDraftText(sessionId) + chunk, sessionId)
    const draft = chatSessionStore.getDraftText(sessionId)
    chatSessionStore.setItems((prev) => {
      const prior = prev.find((item) => item.id === 'streaming' && item.kind === 'assistant')
      const startedAt = prior && prior.kind === 'assistant' ? (prior.startedAt ?? now) : now
      const without = prev.filter((item) => item.id !== 'streaming')
      return [
        ...without,
        {
          id: 'streaming',
          kind: 'assistant' as const,
          text: draft,
          modelId: modelId ?? (prior?.kind === 'assistant' ? prior.modelId : undefined),
          startedAt,
        },
      ]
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
    // Prefer already-streamed text when present so we finalize in place.
    const text = (streamed.trim() || (looksLikeAgentJson ? '' : raw)).trim() || raw
    const messageId = `a-${Date.now()}`
    const modelId = resolveModelId(sessionId, message.modelId)
    const now = Date.now()
    let finalizedId = messageId
    chatSessionStore.setItems((prev) => {
      const closedTools = prev.map((item) =>
        item.kind === 'tool' && !item.done
          ? {
              ...item,
              done: true,
              summary: item.summary || 'done',
              durationMs:
                item.durationMs ??
                (item.startedAt != null ? Math.max(0, now - item.startedAt) : undefined),
            }
          : item
      )
      const streamingIndex = closedTools.findIndex((item) => item.id === 'streaming')
      const cleaned = closedTools.filter(
        (item) => !(item.id === 'thinking' && item.kind === 'thinking' && !item.text.trim())
      )
      if (!text) {
        return cleaned.filter((item) => item.id !== 'streaming')
      }
      if (streamingIndex >= 0) {
        const next = cleaned.map((item) => {
          if (item.id !== 'streaming' || item.kind !== 'assistant') return item
          const startedAt = item.startedAt ?? now
          finalizedId = messageId
          return {
            ...item,
            id: messageId,
            text,
            modelId: modelId ?? item.modelId,
            startedAt,
            durationMs: Math.max(0, now - startedAt),
          }
        })
        return next
      }
      return [
        ...cleaned.filter((item) => item.id !== 'streaming'),
        {
          id: messageId,
          kind: 'assistant' as const,
          text,
          modelId,
          startedAt: now,
          durationMs: 0,
        },
      ]
    }, sessionId)
    const soft = text ? parseAssistantChoices(text) : null
    if (soft) {
      chatSessionStore.setSoftChoice({ ...soft, messageId: finalizedId }, sessionId)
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
  if (message.type === 'usage') {
    chatSessionStore.setUsage(message.usage, message.sessionId || sessionId)
    return null
  }
  return sessionId
}

export { resolveSessionId }
