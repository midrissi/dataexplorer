import { describe, expect, test } from 'bun:test'
import { fileExtensionOf, inferLanguageId } from './language-id'

describe('inferLanguageId', () => {
  test('detects common extensions', () => {
    expect(inferLanguageId('/a/b.ts')).toBe('typescript')
    expect(inferLanguageId('/a/b.tsx')).toBe('typescript')
    expect(inferLanguageId('/a/b.js')).toBe('javascript')
    expect(inferLanguageId('/a/b.py')).toBe('python')
    expect(inferLanguageId('/a/b.md')).toBe('markdown')
    expect(inferLanguageId('/a/b.yaml')).toBe('yaml')
    expect(inferLanguageId('/a/b.yml')).toBe('yaml')
    expect(inferLanguageId('/a/b.html')).toBe('html')
    expect(inferLanguageId('/a/b.css')).toBe('css')
    expect(inferLanguageId('/a/b.csv')).toBe('csv')
    expect(inferLanguageId('/a/b.tsv')).toBe('csv')
    expect(inferLanguageId('/a/b.sql')).toBe('sql')
    expect(inferLanguageId('/a/b.sh')).toBe('shell')
  })

  test('detects 4D and project formats', () => {
    expect(inferLanguageId('/Project/Method.4dm')).toBe('4d')
    expect(inferLanguageId('/Project/Cars.4DProject')).toBe('json')
    expect(inferLanguageId('/Project/catalog.4DCatalog')).toBe('xml')
    expect(inferLanguageId('/Project/form.4DForm')).toBe('json')
  })

  test('falls back to plaintext', () => {
    expect(inferLanguageId('/a/b.unknownext')).toBe('plaintext')
    expect(inferLanguageId('/a/Makefile')).toBe('plaintext')
  })

  test('detects Dockerfile by basename', () => {
    expect(inferLanguageId('/repo/Dockerfile')).toBe('dockerfile')
    expect(inferLanguageId('/repo/Containerfile')).toBe('dockerfile')
  })

  test('detects Dotenv by basename', () => {
    expect(inferLanguageId('/repo/.env')).toBe('dotenv')
    expect(inferLanguageId('/repo/.env.local')).toBe('dotenv')
    expect(inferLanguageId('/repo/.env.development')).toBe('dotenv')
    expect(inferLanguageId('/repo/.env.example')).toBe('dotenv')
    expect(inferLanguageId('/repo/app.env')).toBe('dotenv')
  })
})

describe('fileExtensionOf', () => {
  test('preserves case and leading dot', () => {
    expect(fileExtensionOf('/Cars.4DProject')).toBe('.4DProject')
    expect(fileExtensionOf('/x.ts')).toBe('.ts')
  })

  test('returns null when no extension', () => {
    expect(fileExtensionOf('/Makefile')).toBeNull()
    expect(fileExtensionOf('/.gitignore')).toBeNull()
  })
})
