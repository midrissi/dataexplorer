import { CLINE_VIRTUAL_ATTACH_PREFIX } from './chat-composer-attachments'
import { chatSessionStore } from './chat-session-store'
import type { ComposerAttachment } from './chat-types'

const MAX_TERMINAL_SELECTION_CHARS = 100_000

export function terminalSelectionAttachment(text: string): ComposerAttachment | null {
  const content = text.replace(/\s+$/u, '')
  if (!content.trim()) return null
  return {
    path: `${CLINE_VIRTUAL_ATTACH_PREFIX}terminal-selection-${Date.now()}.txt`,
    content: content.slice(0, MAX_TERMINAL_SELECTION_CHARS),
    mimeType: 'text/plain',
    virtual: true,
  }
}

/** Attach terminal (or other) selection to the active Cline composer draft. */
export function addSelectionToClineChat(text: string): boolean {
  const attachment = terminalSelectionAttachment(text)
  if (!attachment) return false
  chatSessionStore.addComposerAttachment(attachment)
  return true
}
