import { describe, expect, test } from 'bun:test'
import { readFileNodeBytes, readFileNodeText } from './entries-tree'

describe('readFileNodeBytes', () => {
  test('encodes text snapshots so web size probes do not fail', async () => {
    const bytes = await readFileNodeBytes({ kind: 'file', content: 'hello' })
    expect(new TextDecoder().decode(bytes)).toBe('hello')
  })

  test('throws BINARY_NEEDS_REOPEN when original binary bytes are required', async () => {
    await expect(
      readFileNodeBytes({ kind: 'file', content: 'not-a-png' }, { requireOriginalBinary: true })
    ).rejects.toThrow('BINARY_NEEDS_REOPEN')
  })

  test('returns stored bytes when present', async () => {
    const stored = new Uint8Array([1, 2, 3])
    const bytes = await readFileNodeBytes({ kind: 'file', bytes: stored })
    expect(bytes).toEqual(stored)
  })
})

describe('readFileNodeText', () => {
  test('returns in-memory content', async () => {
    expect(await readFileNodeText({ kind: 'file', content: 'abc' })).toBe('abc')
  })
})
