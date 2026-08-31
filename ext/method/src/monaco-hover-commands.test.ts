import { describe, expect, it } from 'bun:test'
import { isExternalDocScheme, openExternalDocUrl } from './monaco-hover-commands'

describe('isExternalDocScheme', () => {
  it('accepts http(s) and mailto documentation links', () => {
    expect(isExternalDocScheme('https')).toBe(true)
    expect(isExternalDocScheme('http')).toBe(true)
    expect(isExternalDocScheme('mailto')).toBe(true)
    expect(isExternalDocScheme('command')).toBe(false)
    expect(isExternalDocScheme('file')).toBe(false)
  })
})

describe('openExternalDocUrl', () => {
  it('uses the host opener for https documentation URLs', async () => {
    const opened: string[] = []
    await openExternalDocUrl(
      'https://developer.4d.com/docs/searchAPI.html?v=21R4&command=File&class=File&member=',
      async (url) => {
        opened.push(url)
      }
    )
    expect(opened).toEqual([
      'https://developer.4d.com/docs/searchAPI.html?v=21R4&command=File&class=File&member=',
    ])
  })
})
