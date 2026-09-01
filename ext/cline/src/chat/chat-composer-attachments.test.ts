import { describe, expect, it } from 'vitest'
import {
  absoluteToProjectRelative,
  attachmentDisplayName,
  attachmentFromFile,
  CLINE_VIRTUAL_ATTACH_PREFIX,
  isVirtualAttachmentPath,
} from './chat-composer-attachments'

describe('chat-composer-attachments', () => {
  it('maps absolute paths under the project root', () => {
    expect(
      absoluteToProjectRelative('/Users/me/app', '/Users/me/app/Project/Sources/foo.4dm')
    ).toBe('Project/Sources/foo.4dm')
  })

  it('creates virtual attachments from pasted files', async () => {
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    const attachment = await attachmentFromFile(file)
    expect(attachment.path).toBe(`${CLINE_VIRTUAL_ATTACH_PREFIX}notes.txt`)
    expect(attachment.virtual).toBe(true)
    expect(attachment.content).toBe('hello')
  })

  it('labels virtual attachment chips by file name', () => {
    expect(isVirtualAttachmentPath(`${CLINE_VIRTUAL_ATTACH_PREFIX}shot.png`)).toBe(true)
    expect(attachmentDisplayName(`${CLINE_VIRTUAL_ATTACH_PREFIX}shot.png`)).toBe('shot.png')
  })
})
