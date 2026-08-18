import { describe, expect, it } from 'bun:test'
import { aliasFromPath, isPathInsideRoot, joinTrustedPath, splitSafeRelativePath } from './path'
import { TrustedFolderError } from './types'

describe('trusted folder paths', () => {
  it('joins posix roots', () => {
    expect(joinTrustedPath('/Users/me/Photos', 'cat.jpg')).toBe('/Users/me/Photos/cat.jpg')
    expect(joinTrustedPath('/Users/me/Photos/', 'sub/cat.jpg')).toBe('/Users/me/Photos/sub/cat.jpg')
  })

  it('joins windows roots', () => {
    expect(joinTrustedPath('C:\\Users\\me\\Photos', 'cat.jpg')).toBe(
      'C:\\Users\\me\\Photos\\cat.jpg'
    )
  })

  it('rejects traversal and absolute relatives', () => {
    expect(() => splitSafeRelativePath('../secret')).toThrow(TrustedFolderError)
    expect(() => splitSafeRelativePath('/etc/passwd')).toThrow(TrustedFolderError)
    expect(() => joinTrustedPath('/Users/me/Photos', '../other/x.png')).toThrow(TrustedFolderError)
  })

  it('checks containment', () => {
    expect(isPathInsideRoot('/Users/me/Photos', '/Users/me/Photos/cat.jpg')).toBe(true)
    expect(isPathInsideRoot('/Users/me/Photos', '/Users/me/Photos')).toBe(true)
    expect(isPathInsideRoot('/Users/me/Photos', '/Users/me/Other/cat.jpg')).toBe(false)
  })

  it('builds aliases from folder names', () => {
    expect(aliasFromPath('/Users/me/Vacation Photos')).toBe('Vacation_Photos')
    expect(aliasFromPath('/tmp/2cats')).toBe('f_2cats')
  })
})
