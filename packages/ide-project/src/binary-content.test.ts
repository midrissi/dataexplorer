import { describe, expect, test } from 'bun:test'
import {
  isLikelyBinaryPath,
  looksLikeBinaryContent,
  shouldTreatAsBinary,
} from './binary-content'

describe('looksLikeBinaryContent', () => {
  test('detects NUL bytes', () => {
    expect(looksLikeBinaryContent('hello\0world')).toBe(true)
  })

  test('allows normal text', () => {
    expect(looksLikeBinaryContent('#!/usr/bin/env bun\nexport default {}\n')).toBe(false)
  })

  test('detects dense control characters', () => {
    const junk = `${'#!/usr/bin/env bun\n'}${'A\x01\x02\x03'.repeat(200)}`
    expect(looksLikeBinaryContent(junk)).toBe(true)
  })
})

describe('isLikelyBinaryPath / shouldTreatAsBinary', () => {
  test('recognizes lockb and media', () => {
    expect(isLikelyBinaryPath('/repo/bun.lockb')).toBe(true)
    expect(isLikelyBinaryPath('/repo/a.png')).toBe(true)
    expect(isLikelyBinaryPath('/repo/a.ts')).toBe(false)
  })

  test('content can override text-looking path', () => {
    expect(shouldTreatAsBinary('/repo/data.bin', '')).toBe(true)
    expect(shouldTreatAsBinary('/repo/weird.txt', 'ok\0nope')).toBe(true)
    expect(shouldTreatAsBinary('/repo/a.ts', 'const x = 1\n')).toBe(false)
  })
})
