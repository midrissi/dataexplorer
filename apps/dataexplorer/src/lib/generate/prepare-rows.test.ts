import { describe, expect, test } from 'bun:test'
import { prepareEntityRow, prepareTemplateChunk } from './prepare-rows'

describe('prepare-rows', () => {
  test('clones the template so rows do not share identity', () => {
    const template = { name: 'Ada' }
    const ctx = { env: {}, lists: {}, attributes: [] }
    const { rows } = prepareTemplateChunk(template, 3, ctx)
    expect(rows).toHaveLength(3)
    expect(rows[0]).not.toBe(rows[1])
    expect(rows[0]?.name).toBe('Ada')
  })

  test('auto-increments each field across rows', () => {
    const template = { code: '{{$auto}}', rank: '{{$auto|min:10|step:10}}' }
    const ctx = { env: {}, lists: {}, attributes: [] }
    const { rows } = prepareTemplateChunk(template, 3, ctx)
    expect(rows.map((row) => row.code)).toEqual(['1', '2', '3'])
    expect(rows.map((row) => row.rank)).toEqual(['10', '20', '30'])
  })

  test('prepareEntityRow does not mutate the input row', () => {
    const row = { n: 1 }
    prepareEntityRow(row, { env: {}, lists: {}, attributes: [] })
    expect(row).toEqual({ n: 1 })
  })
})
