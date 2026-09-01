import { describe, expect, test } from 'bun:test'
import { fingerprintContent, prepareAttachments, truncateText } from '../src/context-manager'

describe('context-manager', () => {
  test('fingerprint is stable for same content', () => {
    const a = fingerprintContent('a.ts', 'hello')
    const b = fingerprintContent('a.ts', 'hello')
    expect(a).toBe(b)
    expect(fingerprintContent('a.ts', 'hello!')).not.toBe(a)
  })

  test('skips unchanged attachments via fingerprint set', () => {
    const seen = new Set<string>()
    const first = prepareAttachments([{ path: 'a.ts', content: ' console.log(1)' }], {
      maxInlineChars: 1000,
      maxOutlineChars: 500,
      seenFingerprints: seen,
    })
    expect(first[0]?.skippedUnchanged).toBe(false)
    expect(first[0]?.inlined).toBe(true)

    const second = prepareAttachments([{ path: 'a.ts', content: ' console.log(1)' }], {
      maxInlineChars: 1000,
      maxOutlineChars: 500,
      seenFingerprints: seen,
    })
    expect(second[0]?.skippedUnchanged).toBe(true)
    expect(second[0]?.body).toContain('unchanged')
  })

  test('outlines large files instead of full inline', () => {
    const big = 'x'.repeat(30_000)
    const prepared = prepareAttachments([{ path: 'big.ts', content: big }], {
      maxInlineChars: 1000,
      maxOutlineChars: 500,
    })
    expect(prepared[0]?.inlined).toBe(false)
    expect(prepared[0]?.body.length).toBeLessThan(big.length)
    expect(prepared[0]?.body).toContain('outlined')
  })

  test('truncateText keeps head and tail', () => {
    const text = `${'A'.repeat(100)}MIDDLE${'B'.repeat(100)}`
    const out = truncateText(text, { maxChars: 80 })
    expect(out.length).toBeLessThanOrEqual(100)
    expect(out).toContain('truncated')
    expect(out.startsWith('A')).toBe(true)
    expect(out.endsWith('B')).toBe(true)
  })

  test('truncateText preserves error lines when asked', () => {
    const text = ['ok line', 'Error: boom happened', 'more ok', 'failed validation'].join('\n')
    const out = truncateText(text, { maxChars: 60, preserveErrors: true })
    expect(out.toLowerCase()).toMatch(/error|failed/)
  })
})
