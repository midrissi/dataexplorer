import { describe, expect, test } from 'bun:test'
import { isExternalBrowserUrl } from './open-external-url'

describe('isExternalBrowserUrl', () => {
  test('accepts http(s) and mailto', () => {
    expect(isExternalBrowserUrl('https://rxjs.dev/api/index/function/defaultIfEmpty')).toBe(true)
    expect(isExternalBrowserUrl('http://example.com')).toBe(true)
    expect(isExternalBrowserUrl('mailto:hi@example.com')).toBe(true)
  })

  test('rejects in-app and unsafe hrefs', () => {
    expect(isExternalBrowserUrl('#section')).toBe(false)
    expect(isExternalBrowserUrl('/flows')).toBe(false)
    expect(isExternalBrowserUrl('javascript:alert(1)')).toBe(false)
  })
})
