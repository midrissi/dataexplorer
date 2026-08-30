import { describe, expect, test } from 'bun:test'
import {
  createEmptyHandler,
  parseHttpHandlers,
  reorderHandlers,
  serializeHttpHandlers,
  validateHandler,
} from './document'

describe('http-handlers-document', () => {
  test('parses empty and array', () => {
    expect(parseHttpHandlers('').ok).toBe(true)
    expect(parseHttpHandlers('[]').ok).toBe(true)
    const result = parseHttpHandlers(
      JSON.stringify([
        {
          class: 'Api',
          method: 'users',
          verbs: 'GET,POST',
          pattern: 'api/users',
        },
      ])
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.handlers).toHaveLength(1)
    expect(result.handlers[0]?.class).toBe('Api')
    expect(result.handlers[0]?.verbs).toEqual(['GET', 'POST'])
    expect(result.handlers[0]?.asRegex).toBe(false)
  })

  test('serializes verbs as CSV and exclusive pattern', () => {
    const handler = createEmptyHandler()
    handler.class = 'Api'
    handler.method = 'match'
    handler.verbs = ['GET']
    handler.asRegex = true
    handler.regexPattern = 'api/.*'
    const json = serializeHttpHandlers([handler])
    const parsed = JSON.parse(json) as Array<Record<string, string>>
    expect(parsed[0]?.verbs).toBe('GET')
    expect(parsed[0]?.regexPattern).toBe('api/.*')
    expect(parsed[0]?.pattern).toBeUndefined()
  })

  test('validateHandler', () => {
    const handler = createEmptyHandler()
    expect(validateHandler(handler)).toBe('required')
    handler.class = 'A'
    handler.method = 'b'
    handler.pattern = 'api/'
    expect(validateHandler(handler)).toBe('trailingSlash')
    handler.pattern = 'api'
    expect(validateHandler(handler)).toBeNull()
  })

  test('rejects non-array JSON', () => {
    const result = parseHttpHandlers('{}')
    expect(result.ok).toBe(false)
  })

  test('reorderHandlers moves items by index', () => {
    const items = ['a', 'b', 'c', 'd']
    expect(reorderHandlers(items, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(reorderHandlers(items, 3, 1)).toEqual(['a', 'd', 'b', 'c'])
    expect(reorderHandlers(items, 1, 1)).toEqual(['a', 'b', 'c', 'd'])
    expect(reorderHandlers(items, -1, 2)).toEqual(['a', 'b', 'c', 'd'])
  })
})
