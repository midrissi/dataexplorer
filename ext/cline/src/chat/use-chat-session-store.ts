import { useSyncExternalStore } from 'react'
import { chatSessionStore } from './chat-session-store'

export function useChatSessionStore() {
  return useSyncExternalStore(
    (listener) => chatSessionStore.subscribe(listener),
    () => chatSessionStore.getSnapshot(),
    () => chatSessionStore.getSnapshot()
  )
}
