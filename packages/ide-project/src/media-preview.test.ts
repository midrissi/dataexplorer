import { describe, expect, test } from 'bun:test'
import {
  isBinaryPreviewPath,
  isImagePreviewPath,
  isPdfPreviewPath,
  isTextPreviewPath,
  mimeTypeForPath,
} from './media-preview'

describe('media-preview', () => {
  test('classifies image and pdf as binary', () => {
    expect(isBinaryPreviewPath('/p/Images/a.png')).toBe(true)
    expect(isBinaryPreviewPath('/p/doc.PDF')).toBe(true)
    expect(isImagePreviewPath('/p/a.svg')).toBe(true)
    expect(isPdfPreviewPath('/p/a.pdf')).toBe(true)
    expect(isBinaryPreviewPath('/p/a.csv')).toBe(false)
  })

  test('classifies csv as text preview', () => {
    expect(isTextPreviewPath('/p/a.csv')).toBe(true)
    expect(isTextPreviewPath('/p/a.tsv')).toBe(true)
    expect(isTextPreviewPath('/p/a.png')).toBe(false)
  })

  test('resolves mime types for preview paths', () => {
    expect(mimeTypeForPath('/p/a.JPG')).toBe('image/jpeg')
    expect(mimeTypeForPath('/p/a.pdf')).toBe('application/pdf')
    expect(mimeTypeForPath('/p/a.unknown')).toBe('application/octet-stream')
  })
})
