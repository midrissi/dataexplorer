import { describe, expect, test } from 'bun:test'
import { inferLanguageIdWithAssociations, parseFileAssociationLines } from './language-bindings'

describe('language bindings', () => {
  test('parses pattern=language lines', () => {
    expect(
      parseFileAssociationLines(['*.4DProject=json', '# comment', '', 'Sources/**/*.4dm=4d'])
    ).toEqual([
      { pattern: '*.4DProject', languageId: 'json' },
      { pattern: 'Sources/**/*.4dm', languageId: '4d' },
    ])
  })

  test('applies associations before built-in extension defaults', () => {
    const associations = parseFileAssociationLines(['*.4DProject=plaintext'])
    expect(inferLanguageIdWithAssociations('/repo/Project/Cars.4DProject', associations)).toBe(
      'plaintext'
    )
  })

  test('matches basename for star patterns on absolute paths', () => {
    const associations = parseFileAssociationLines(['*.4DProject=json'])
    expect(
      inferLanguageIdWithAssociations('/Users/simo/Project/Cars.4DProject', associations)
    ).toBe('json')
  })

  test('falls back to built-in extension map', () => {
    expect(inferLanguageIdWithAssociations('/foo/Bar.4DProject', [])).toBe('json')
    expect(inferLanguageIdWithAssociations('/foo/Method.4dm', [])).toBe('4d')
    expect(inferLanguageIdWithAssociations('/foo/app.ts', [])).toBe('typescript')
  })
})
