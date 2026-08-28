import { describe, expect, test } from 'bun:test'
import { isPathExcluded, matchGlob, normalizeExcludeGlobs } from './path-exclusion'

describe('isPathExcluded', () => {
  const globs = ['**/.git/**', '**/node_modules/**', '**/DerivedData/**']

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

  test('keeps normal project sources visible', () => {
    expect(isPathExcluded('Sources/Classes/Agency.4dm', globs)).toBe(false)
    expect(isPathExcluded('Project/Sources/Methods/foo.4dm', globs)).toBe(false)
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
})
