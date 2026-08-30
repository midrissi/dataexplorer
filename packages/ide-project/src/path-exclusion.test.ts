import { describe, expect, test } from 'bun:test'
import {
  excludeGlobsOnlyAdded,
  excludePatternForRelativePath,
  isPathExcluded,
  matchGlob,
  normalizeExcludeGlobs,
} from './path-exclusion'

describe('isPathExcluded', () => {
  const globs = [
    '**/.git/**',
    '**/node_modules/**',
    '**/DerivedData/**',
    '**/Data/**',
    '**/Libraries/**',
    '**/userPreferences.*/**',
    '**/.DS_Store',
  ]

  test('excludes node_modules directory and descendants', () => {
    expect(isPathExcluded('node_modules', globs)).toBe(true)
    expect(isPathExcluded('packages/foo/node_modules', globs)).toBe(true)
    expect(isPathExcluded('packages/foo/node_modules/lodash/index.js', globs)).toBe(true)
  })

  test('excludes .git and DerivedData trees', () => {
    expect(isPathExcluded('.git/config', globs)).toBe(true)
    expect(isPathExcluded('Project/DerivedData', globs)).toBe(true)
    expect(isPathExcluded('Project/DerivedData/cache.db', globs)).toBe(true)
  })

  test('excludes Data, Libraries, and userPreferences at the package root', () => {
    expect(isPathExcluded('Data', globs)).toBe(true)
    expect(isPathExcluded('Data/data.4DD', globs)).toBe(true)
    expect(isPathExcluded('Libraries', globs)).toBe(true)
    expect(isPathExcluded('userPreferences.Mohamed IDRISSI', globs)).toBe(true)
    expect(isPathExcluded('userPreferences.Mohamed IDRISSI/workspace.json', globs)).toBe(true)
  })

  test('excludes .DS_Store at root and nested', () => {
    expect(isPathExcluded('.DS_Store', globs)).toBe(true)
    expect(isPathExcluded('Notes/.DS_Store', globs)).toBe(true)
    expect(isPathExcluded('Sources/Classes/.DS_Store', globs)).toBe(true)
  })

  test('keeps normal project sources visible', () => {
    expect(isPathExcluded('Sources/Classes/Agency.4dm', globs)).toBe(false)
    expect(isPathExcluded('Project/Sources/Methods/foo.4dm', globs)).toBe(false)
    expect(isPathExcluded('Resources/dataInit/Agency.csv', globs)).toBe(false)
    expect(isPathExcluded('WebFolder/index.html', globs)).toBe(false)
  })
})

describe('normalizeExcludeGlobs', () => {
  test('falls back to defaults when empty', () => {
    expect(normalizeExcludeGlobs([])).toContain('**/node_modules/**')
    expect(normalizeExcludeGlobs(undefined)).toContain('**/.git/**')
  })

  test('trims user patterns', () => {
    expect(normalizeExcludeGlobs(['  build/**  ', ''])).toEqual(['build/**'])
  })
})

describe('matchGlob', () => {
  test('matches ** segments', () => {
    expect(matchGlob('**/node_modules/**', 'src/node_modules/pkg/file.js')).toBe(true)
  })

  test('**/file matches at project root', () => {
    expect(matchGlob('**/.DS_Store', '.DS_Store')).toBe(true)
    expect(matchGlob('**/.DS_Store', 'a/.DS_Store')).toBe(true)
    expect(matchGlob('**/foo.txt', 'foo.txt')).toBe(true)
  })
})

describe('excludePatternForRelativePath', () => {
  test('returns null for package root', () => {
    expect(excludePatternForRelativePath('', 'directory')).toBeNull()
    expect(excludePatternForRelativePath('/', 'directory')).toBeNull()
  })

  test('directories use trailing /**', () => {
    expect(excludePatternForRelativePath('_reversa_sdd', 'directory')).toBe('_reversa_sdd/**')
    expect(excludePatternForRelativePath('scripts/tools/', 'directory')).toBe('scripts/tools/**')
  })

  test('files use exact relative path', () => {
    expect(excludePatternForRelativePath('scripts/_trigger_gen.py', 'file')).toBe(
      'scripts/_trigger_gen.py'
    )
  })
})

describe('excludeGlobsOnlyAdded', () => {
  test('true when patterns are only appended', () => {
    expect(excludeGlobsOnlyAdded(['a/**'], ['a/**', 'b/**'])).toBe(true)
    expect(excludeGlobsOnlyAdded(['a/**'], ['a/**'])).toBe(true)
  })

  test('false when a pattern is removed or replaced', () => {
    expect(excludeGlobsOnlyAdded(['a/**', 'b/**'], ['a/**'])).toBe(false)
    expect(excludeGlobsOnlyAdded(['a/**'], ['c/**'])).toBe(false)
  })
})
