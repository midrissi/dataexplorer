import { describe, expect, it } from 'bun:test'
import { addFileMentionToClineChat, resolveMentionProjectPath } from './chat-add-mention'
import { chatSessionStore } from './chat-session-store'

describe('resolveMentionProjectPath', () => {
  it('maps absolute paths under the project root', () => {
    expect(resolveMentionProjectPath('/Users/proj/Classes/Agency.4dm', '/Users/proj')).toBe(
      'Classes/Agency.4dm'
    )
  })

  it('accepts project-relative paths', () => {
    expect(resolveMentionProjectPath('Classes/Agency.4dm', '/Users/proj')).toBe(
      'Classes/Agency.4dm'
    )
  })

  it('returns null for paths outside the project', () => {
    expect(resolveMentionProjectPath('/tmp/other.txt', '/Users/proj')).toBeNull()
  })
})

describe('addFileMentionToClineChat', () => {
  it('appends a mention token and registers the file attachment', () => {
    chatSessionStore.clearComposer()
    const ok = addFileMentionToClineChat({
      path: '/Users/proj/Classes/Agency.4dm',
      projectRoot: '/Users/proj',
      files: [{ path: 'Classes/Agency.4dm', name: 'Agency.4dm' }],
    })
    expect(ok).toBe(true)
    expect(chatSessionStore.getComposerInput()).toBe('@Agency.4dm ')
    expect(chatSessionStore.getComposerAttachments()).toEqual([{ path: 'Classes/Agency.4dm' }])
  })

  it('separates mentions from existing composer text', () => {
    chatSessionStore.setComposerInput('Review this')
    const ok = addFileMentionToClineChat({
      path: 'Methods/Foo.4dm',
      projectRoot: '/Users/proj',
      files: [{ path: 'Methods/Foo.4dm', name: 'Foo.4dm' }],
    })
    expect(ok).toBe(true)
    expect(chatSessionStore.getComposerInput()).toBe('Review this @Foo.4dm ')
  })
})
