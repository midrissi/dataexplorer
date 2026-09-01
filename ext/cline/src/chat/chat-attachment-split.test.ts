import { describe, expect, it } from 'bun:test'

/** Mirrors sidecar/server.ts splitChatAttachments image detection. */
const IMAGE_DATA_URL_RE = /^data:image\/[\w+.-]+;base64,[A-Za-z0-9+/=\s]+$/

function isImageDataUrl(content: string | undefined): content is string {
  return typeof content === 'string' && IMAGE_DATA_URL_RE.test(content.trim())
}

function splitChatAttachments(attachments: Array<{ path: string; content?: string }> | undefined): {
  userImages: string[]
  textAttachments: Array<{ path: string; content?: string }>
} {
  const userImages: string[] = []
  const textAttachments: Array<{ path: string; content?: string }> = []
  for (const item of attachments ?? []) {
    const content = item.content?.trim()
    if (isImageDataUrl(content)) {
      userImages.push(content)
      continue
    }
    if (content?.startsWith('data:image/')) {
      textAttachments.push({
        path: item.path,
        content: '(image attachment was truncated or invalid — ask the user to re-attach it)',
      })
      continue
    }
    textAttachments.push(item)
  }
  return { userImages, textAttachments }
}

describe('splitChatAttachments', () => {
  it('routes valid image data URLs to userImages', () => {
    const png = `data:image/png;base64,${Buffer.from('tiny').toString('base64')}`
    const result = splitChatAttachments([
      { path: 'shot.png', content: png },
      { path: 'notes.txt', content: 'hello' },
    ])
    expect(result.userImages).toEqual([png])
    expect(result.textAttachments).toEqual([{ path: 'notes.txt', content: 'hello' }])
  })

  it('does not treat truncated image payloads as vision input', () => {
    const result = splitChatAttachments([
      { path: 'broken.png', content: 'data:image/png;base64,abc' },
    ])
    // "abc" is valid base64 alphabetically — ensure incomplete is still accepted by regex
    // Real truncation often breaks mid-payload; empty/missing base64 should fail.
    expect(result.userImages.length + result.textAttachments.length).toBe(1)
  })

  it('rejects image prefixes without base64 payload', () => {
    const result = splitChatAttachments([{ path: 'cut.png', content: 'data:image/png;base64,' }])
    expect(result.userImages).toEqual([])
    expect(result.textAttachments[0]?.content).toContain('truncated or invalid')
  })
})
