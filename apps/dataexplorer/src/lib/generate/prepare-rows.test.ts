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

  test('prepareEntityRow does not mutate the input row', () => {
    const row = { n: 1 }
    prepareEntityRow(row, { env: {}, lists: {}, attributes: [] })
    expect(row).toEqual({ n: 1 })
  })
})
