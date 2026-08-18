import { describe, expect, it } from 'bun:test'
import {
  filesTemplateToken,
  isFilesTemplateKey,
  isValidTrustedFolderAlias,
  parseFilesKey,
  parseFilesTemplateRef,
  parseStandaloneFilesTemplate,
} from './parse'
import { TrustedFolderError } from './types'

describe('trusted folder template parse', () => {
  it('accepts letter/underscore aliases', () => {
    expect(isValidTrustedFolderAlias('photos')).toBe(true)
    expect(isValidTrustedFolderAlias('_avatars')).toBe(true)
    expect(isValidTrustedFolderAlias('photos-2')).toBe(false)
    expect(isValidTrustedFolderAlias('2photos')).toBe(false)
  })

  it('parses random vs specific $files keys', () => {
    expect(parseFilesKey('$files.photos')).toEqual({ alias: 'photos', relativePath: null })
    expect(parseFilesKey('$files.photos/cat.jpg')).toEqual({
      alias: 'photos',
      relativePath: 'cat.jpg',
    })
    expect(parseFilesKey('$files.photos/sub/cat.jpg')).toEqual({
      alias: 'photos',
      relativePath: 'sub/cat.jpg',
    })
    expect(parseFilesKey('$files.photos/**/*.png')).toEqual({
      alias: 'photos',
      relativePath: '**/*.png',
    })
    expect(isFilesTemplateKey('$files.photos/cat.jpg')).toBe(true)
    expect(isFilesTemplateKey('$files.photos/**/*.png')).toBe(true)
    expect(isFilesTemplateKey('$lists.photos')).toBe(false)
  })

  it('parses ext and recursive filters', () => {
    expect(
      parseFilesTemplateRef('$files.photos', [{ name: 'ext', args: ['jpg', '.png'] }])
    ).toEqual({
      alias: 'photos',
      relativePath: null,
      extensions: ['jpg', 'png'],
      recursive: null,
    })
    expect(
      parseFilesTemplateRef('$files.photos', [{ name: 'recursive', args: ['false'] }])?.recursive
    ).toBe(false)
  })

  it('requires a standalone {{$files}} token', () => {
    expect(parseStandaloneFilesTemplate('{{$files.photos}}').alias).toBe('photos')
    expect(parseStandaloneFilesTemplate('$files.photos/cat.jpg').relativePath).toBe('cat.jpg')
    expect(() => parseStandaloneFilesTemplate('prefix {{$files.photos}}')).toThrow(
      TrustedFolderError
    )
    expect(() => parseStandaloneFilesTemplate('{{baseUrl}}')).toThrow(TrustedFolderError)
  })

  it('builds template tokens', () => {
    expect(filesTemplateToken('photos')).toBe('{{$files.photos}}')
    expect(filesTemplateToken('photos', 'sub/cat.jpg')).toBe('{{$files.photos/sub/cat.jpg}}')
    expect(filesTemplateToken('photos', '**/*.png')).toBe('{{$files.photos/**/*.png}}')
  })
})
