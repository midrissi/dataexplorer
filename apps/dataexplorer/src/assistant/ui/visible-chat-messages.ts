import {
  type AssistantMessage,
  findLatestCompactSummary,
  isCompactSummaryMessage,
} from '@4djs/assistant/core'

export function visibleChatMessages(messages: AssistantMessage[]): AssistantMessage[] {
  return messages.filter(
    (message) =>
      message.id !== 'welcome' &&
      !isCompactSummaryMessage(message) &&
      (message.role === 'user' || message.role === 'assistant')
  )
}

export function latestCompactSummary(messages: AssistantMessage[]) {
  return findLatestCompactSummary(messages)
}
