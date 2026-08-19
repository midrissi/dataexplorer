import { describe, expect, it } from 'bun:test'
import { fileMatchesAccept } from './file-meta'

describe('fileMatchesAccept', () => {
  it('allows any file when accept is empty', () => {
    expect(fileMatchesAccept('notes.txt', undefined)).toBe(true)
    expect(fileMatchesAccept('notes.txt', '')).toBe(true)
  })

  it('treats image/* as image filenames, not only pdf', () => {
    expect(fileMatchesAccept('shutterstock_1119845468.png', 'image/*,.pdf')).toBe(true)
    expect(fileMatchesAccept('photo.JPG', 'image/*,.pdf')).toBe(true)
    expect(fileMatchesAccept('scan.pdf', 'image/*,.pdf')).toBe(true)
    expect(fileMatchesAccept('notes.txt', 'image/*,.pdf')).toBe(false)
  })

  it('matches dotted extensions and mime subtypes', () => {
    expect(fileMatchesAccept('a.png', '.png,.gif')).toBe(true)
    expect(fileMatchesAccept('a.gif', 'image/gif')).toBe(true)
    expect(fileMatchesAccept('a.png', 'image/gif')).toBe(false)
  })
})
