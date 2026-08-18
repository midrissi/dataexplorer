import { describe, expect, it } from 'bun:test'
import { globToRegExp, isGlobPattern, matchGlob, posixDirname } from './glob'

describe('trusted folder globs', () => {
  it('detects glob meta characters', () => {
    expect(isGlobPattern('cat.jpg')).toBe(false)
    expect(isGlobPattern('sub/cat.jpg')).toBe(false)
    expect(isGlobPattern('**/*.png')).toBe(true)
    expect(isGlobPattern('Black/*.png')).toBe(true)
    expect(isGlobPattern('img-?.jpg')).toBe(true)
  })

  it('matches **/*.png at any depth including the root', () => {
    const re = globToRegExp('**/*.png')
    expect(re.test('truck.png')).toBe(true)
    expect(re.test('Black/truck.png')).toBe(true)
    expect(re.test('Black/sub/truck.png')).toBe(true)
    expect(re.test('truck.jpg')).toBe(false)
    expect(re.test('Black/truck.jpg')).toBe(false)
  })

  it('matches a single directory wildcard', () => {
    expect(matchGlob('Black/a.png', 'Black/*.png')).toBe(true)
    expect(matchGlob('Black/sub/a.png', 'Black/*.png')).toBe(false)
    expect(matchGlob('a.png', 'Black/*.png')).toBe(false)
    expect(matchGlob('a.png', '*.png')).toBe(true)
    expect(matchGlob('Black/a.png', '*.png')).toBe(false)
  })

  it('matches a folder prefix with **', () => {
    expect(matchGlob('Black/a.png', 'Black/**')).toBe(true)
    expect(matchGlob('Black/sub/b.jpg', 'Black/**')).toBe(true)
    expect(matchGlob('Red/a.png', 'Black/**')).toBe(false)
  })

  it('rejects path escape patterns at the glob layer only by matching the relative path', () => {
    expect(matchGlob('cat.jpg', '../secret.txt')).toBe(false)
  })

  it('posixDirname returns the parent relative directory', () => {
    expect(posixDirname('cat.jpg')).toBe('')
    expect(posixDirname('Black/cat.jpg')).toBe('Black')
    expect(posixDirname('Black/sub/cat.jpg')).toBe('Black/sub')
  })
})
