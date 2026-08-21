import { describe, expect, it } from 'bun:test'
import {
  applyTransforms,
  extractGeneratorOptions,
  hasGeneratorOptionFilters,
} from './template-filters'

describe('extractGeneratorOptions', () => {
  it('extracts gender and leaves transforms', () => {
    const result = extractGeneratorOptions([
      { name: 'female', args: [] },
      { name: 'upper', args: [] },
    ])
    expect(result).toEqual({
      options: { gender: 'female' },
      transforms: [{ name: 'upper', args: [] }],
    })
  })

  it('parses numeric between', () => {
    expect(extractGeneratorOptions([{ name: 'between', args: ['10', '5'] }])).toEqual({
      options: { min: 5, max: 10 },
      transforms: [],
    })
  })

  it('parses length as a generator option when args are present', () => {
    expect(extractGeneratorOptions([{ name: 'length', args: ['2'] }])).toEqual({
      options: { length: 2 },
      transforms: [],
    })
  })

  it('keeps bare length as a transform', () => {
    expect(extractGeneratorOptions([{ name: 'length', args: [] }])).toEqual({
      options: {},
      transforms: [{ name: 'length', args: [] }],
    })
  })

  it('parses date between', () => {
    expect(
      extractGeneratorOptions([{ name: 'between', args: ['2025-01-01', '2020-01-01'] }])
    ).toEqual({
      options: { after: '2020-01-01', before: '2025-01-01' },
      transforms: [],
    })
  })

  it('rejects unknown filters', () => {
    expect(extractGeneratorOptions([{ name: 'nope', args: [] }])).toBeNull()
  })

  it('extracts hash as a transform', () => {
    expect(extractGeneratorOptions([{ name: 'hash', args: ['md5'] }])).toEqual({
      options: {},
      transforms: [{ name: 'hash', args: ['md5'] }],
    })
  })

  it('rejects unknown hash algorithms', () => {
    expect(extractGeneratorOptions([{ name: 'hash', args: ['blake2'] }])).toBeNull()
  })

  it('rejects hash without an algorithm', () => {
    expect(extractGeneratorOptions([{ name: 'hash', args: [] }])).toBeNull()
  })

  it('rejects invalid min args', () => {
    expect(extractGeneratorOptions([{ name: 'min', args: ['abc'] }])).toBeNull()
  })
})

describe('applyTransforms', () => {
  it('applies case transforms', () => {
    expect(applyTransforms('Hello World', [{ name: 'upper', args: [] }])).toBe('HELLO WORLD')
    expect(applyTransforms('Hello World', [{ name: 'lower', args: [] }])).toBe('hello world')
    expect(applyTransforms('Hello World', [{ name: 'snake', args: [] }])).toBe('hello_world')
    expect(applyTransforms('Hello World', [{ name: 'kebab', args: [] }])).toBe('hello-world')
    expect(applyTransforms('hello_world', [{ name: 'camel', args: [] }])).toBe('helloWorld')
    expect(applyTransforms('hello_world', [{ name: 'pascal', args: [] }])).toBe('HelloWorld')
    expect(applyTransforms('  x  ', [{ name: 'trim', args: [] }])).toBe('x')
  })

  it('hashes with md5 and sha256', () => {
    expect(applyTransforms('test', [{ name: 'hash', args: ['md5'] }])).toBe(
      '098f6bcd4621d373cade4e832627b4f6'
    )
    expect(applyTransforms('test', [{ name: 'hash', args: ['sha256'] }])).toBe(
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
    )
  })

  it('chains hash after case transforms', () => {
    expect(
      applyTransforms('Test', [
        { name: 'lower', args: [] },
        { name: 'hash', args: ['md5'] },
      ])
    ).toBe('098f6bcd4621d373cade4e832627b4f6')
  })

  it('chains transforms', () => {
    expect(
      applyTransforms('Hello World', [
        { name: 'snake', args: [] },
        { name: 'upper', args: [] },
      ])
    ).toBe('HELLO_WORLD')
  })

  it('replaces and unwraps mustache leftovers', () => {
    expect(applyTransforms('{{grant.kihn@example.com}}', [{ name: 'unwrap', args: [] }])).toBe(
      'grant.kihn@example.com'
    )
    expect(applyTransforms('aa-bb-aa', [{ name: 'replace', args: ['aa', 'xx'] }])).toBe('xx-bb-xx')
    expect(applyTransforms('aa-bb-aa', [{ name: 'replace_first', args: ['aa', 'xx'] }])).toBe(
      'xx-bb-aa'
    )
    expect(applyTransforms('aa-bb-aa', [{ name: 'replace', args: ['aa', ''] }])).toBe('-bb-')
    expect(applyTransforms('hello', [{ name: 'remove', args: ['l'] }])).toBe('heo')
  })

  it('slices and takes characters', () => {
    expect(applyTransforms('grant.kihn', [{ name: 'substring', args: ['0', '5'] }])).toBe('grant')
    expect(applyTransforms('grant.kihn', [{ name: 'slice', args: ['6'] }])).toBe('kihn')
    expect(applyTransforms('grant.kihn', [{ name: 'first', args: ['5'] }])).toBe('grant')
    expect(applyTransforms('grant.kihn', [{ name: 'last', args: [] }])).toBe('n')
    expect(applyTransforms('grant.kihn', [{ name: 'drop', args: ['6'] }])).toBe('kihn')
    expect(applyTransforms('grant.kihn@example.com', [{ name: 'take_before', args: ['@'] }])).toBe(
      'grant.kihn'
    )
    expect(applyTransforms('grant.kihn@example.com', [{ name: 'take_after', args: ['@'] }])).toBe(
      'example.com'
    )
  })

  it('applies padding, wrap, and empty fallback', () => {
    expect(applyTransforms('ab', [{ name: 'pad_start', args: ['4', '0'] }])).toBe('00ab')
    expect(applyTransforms('ab', [{ name: 'pad_end', args: ['4', '.'] }])).toBe('ab..')
    expect(applyTransforms('ab', [{ name: 'pad', args: ['5', '-'] }])).toBe('-ab--')
    expect(applyTransforms('kihn', [{ name: 'wrap', args: ['<', '>'] }])).toBe('<kihn>')
    expect(applyTransforms('  ', [{ name: 'default', args: ['n/a'] }])).toBe('n/a')
    expect(applyTransforms('Ada', [{ name: 'append', args: [' Lovelace'] }])).toBe('Ada Lovelace')
    expect(applyTransforms('World', [{ name: 'prepend', args: ['Hello '] }])).toBe('Hello World')
    expect(applyTransforms('ha', [{ name: 'repeat', args: ['3'] }])).toBe('hahaha')
  })

  it('applies extra case and encoding transforms', () => {
    expect(applyTransforms('hello world', [{ name: 'capitalize', args: [] }])).toBe('Hello world')
    expect(applyTransforms('hello world', [{ name: 'title', args: [] }])).toBe('Hello World')
    expect(applyTransforms('ab', [{ name: 'reverse', args: [] }])).toBe('ba')
    expect(applyTransforms('Hello World', [{ name: 'slug', args: [] }])).toBe('hello-world')
    expect(applyTransforms('Ada Lovelace', [{ name: 'initials', args: [] }])).toBe('AL')
    expect(applyTransforms('  a   b  ', [{ name: 'squeeze', args: [] }])).toBe('a b')
    expect(applyTransforms('a\nb\r\nc', [{ name: 'strip_newlines', args: [] }])).toBe('abc')
    expect(applyTransforms('hey', [{ name: 'length', args: [] }])).toBe('3')
    expect(applyTransforms('a&b', [{ name: 'escape', args: [] }])).toBe('a&amp;b')
    expect(applyTransforms('a%20b', [{ name: 'url_decode', args: [] }])).toBe('a b')
    expect(applyTransforms('hi', [{ name: 'truncate', args: ['10'] }])).toBe('hi')
    expect(applyTransforms('one two three', [{ name: 'truncatewords', args: ['2'] }])).toBe(
      'one two...'
    )
  })

  it('extracts replace as a transform', () => {
    expect(extractGeneratorOptions([{ name: 'replace', args: ['{{', ''] }])).toEqual({
      options: {},
      transforms: [{ name: 'replace', args: ['{{', ''] }],
    })
    expect(extractGeneratorOptions([{ name: 'replace', args: [] }])).toBeNull()
    expect(extractGeneratorOptions([{ name: 'slice', args: ['1', '3'] }])).toEqual({
      options: {},
      transforms: [{ name: 'substring', args: ['1', '3'] }],
    })
  })
})

describe('hasGeneratorOptionFilters', () => {
  it('detects generator options', () => {
    expect(hasGeneratorOptionFilters([{ name: 'female', args: [] }])).toBe(true)
    expect(hasGeneratorOptionFilters([{ name: 'upper', args: [] }])).toBe(false)
  })
})
