import { describe, expect, test } from 'bun:test'
import {
  bytesToAsciiString,
  bytesToHexString,
  decodeNumberArrayBytes,
  formatByteSelection,
  toHexByte,
  toOffset,
} from './hex-format'

describe('hex-format', () => {
  test('toHexByte / toOffset', () => {
    expect(toHexByte(15)).toBe('0f')
    expect(toOffset(255, 4)).toBe('00ff')
  })

  test('bytesToHexString and ascii', () => {
    const bytes = new Uint8Array([0x66, 0x74, 0x79, 0x70, 0x00])
    expect(bytesToHexString(bytes, 0, 4)).toBe('66 74 79 70 00')
    expect(bytesToAsciiString(bytes, 0, 4)).toBe('ftyp.')
  })

  test('formatByteSelection sync path', async () => {
    const bytes = new Uint8Array([0x41, 0x42, 0x43])
    await expect(formatByteSelection(bytes, 0, 2, 'hex')).resolves.toBe('41 42 43')
    await expect(formatByteSelection(bytes, 0, 2, 'ascii')).resolves.toBe('ABC')
  })

  test('decodeNumberArrayBytes chunked', async () => {
    const values = Array.from({ length: 100 }, (_, i) => i % 256)
    const bytes = await decodeNumberArrayBytes(values)
    expect(bytes).toEqual(Uint8Array.from(values))
  })
})
