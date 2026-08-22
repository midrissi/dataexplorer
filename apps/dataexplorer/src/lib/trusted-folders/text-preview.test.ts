import { describe, expect, it } from 'bun:test'
import {
  isTextPreviewableFileName,
  isTooLargeForTextPreview,
  TEXT_PREVIEW_MAX_LINES,
  textPreviewFromBytes,
} from './file-meta'

describe('isTextPreviewableFileName', () => {
  it('accepts csv and common text types', () => {
    expect(isTextPreviewableFileName('Department.csv')).toBe(true)
    expect(isTextPreviewableFileName('notes.txt')).toBe(true)
    expect(isTextPreviewableFileName('data.json')).toBe(true)
  })

  it('rejects images (handled by image preview)', () => {
    expect(isTextPreviewableFileName('photo.png')).toBe(false)
    expect(isTextPreviewableFileName('a.jpg')).toBe(false)
  })

  it('rejects binary archives', () => {
    expect(isTextPreviewableFileName('archive.zip')).toBe(false)
    expect(isTextPreviewableFileName('a.pdf')).toBe(false)
  })
})

describe('isTooLargeForTextPreview', () => {
  it('skips files over 128 KiB', () => {
    expect(isTooLargeForTextPreview(undefined)).toBe(false)
    expect(isTooLargeForTextPreview(128 * 1024)).toBe(false)
    expect(isTooLargeForTextPreview(689_100)).toBe(true)
  })
})

describe('textPreviewFromBytes', () => {
  it('returns the full short file', () => {
    const bytes = new TextEncoder().encode('a\nb\nc')
    const preview = textPreviewFromBytes(bytes)
    expect(preview.text).toBe('a\nb\nc')
    expect(preview.truncated).toBe(false)
    expect(preview.lineCount).toBe(3)
  })

  it('limits to max lines', () => {
    const lines = Array.from({ length: TEXT_PREVIEW_MAX_LINES + 5 }, (_, i) => `L${i}`).join('\n')
    const preview = textPreviewFromBytes(new TextEncoder().encode(lines))
    expect(preview.truncated).toBe(true)
    expect(preview.lineCount).toBe(TEXT_PREVIEW_MAX_LINES)
    expect(preview.text.split('\n')).toHaveLength(TEXT_PREVIEW_MAX_LINES)
  })

  it('skips the line cap when maxLines is 0', () => {
    const lines = Array.from({ length: TEXT_PREVIEW_MAX_LINES + 5 }, (_, i) => `L${i}`).join('\n')
    const preview = textPreviewFromBytes(new TextEncoder().encode(lines), { maxLines: 0 })
    expect(preview.truncated).toBe(false)
    expect(preview.lineCount).toBe(TEXT_PREVIEW_MAX_LINES + 5)
  })
})
