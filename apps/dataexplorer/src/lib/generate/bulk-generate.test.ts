import { describe, expect, test } from 'bun:test'
import { prepareBulkEntities } from './bulk-generate'

describe('prepareBulkEntities', () => {
  test('expands a template in chunks without a worker', async () => {
    const chunks: number[] = []
    const { unresolved } = await prepareBulkEntities(
      {
        template: { ok: true },
        count: 5,
        env: {},
        lists: {},
        attributes: [],
      },
      {
        chunkSize: 2,
        preferWorker: false,
        onChunk: async (rows) => {
          chunks.push(rows.length)
        },
      }
    )
    expect(unresolved).toEqual([])
    expect(chunks).toEqual([2, 2, 1])
  })

  test('continues $auto across chunks', async () => {
    const codes: unknown[] = []
    await prepareBulkEntities(
      {
        template: { code: '{{$auto}}' },
        count: 5,
        env: {},
        lists: {},
        attributes: [],
      },
      {
        chunkSize: 2,
        preferWorker: false,
        onChunk: async (rows) => {
          codes.push(...rows.map((row) => row.code))
        },
      }
    )
    expect(codes).toEqual(['1', '2', '3', '4', '5'])
  })

  test('prepares explicit entity rows in chunks', async () => {
    const seen: unknown[] = []
    await prepareBulkEntities(
      {
        entities: [{ a: 1 }, { a: 2 }, { a: 3 }],
        env: {},
        lists: {},
        attributes: [],
      },
      {
        chunkSize: 2,
        preferWorker: false,
        onChunk: async (rows) => {
          seen.push(rows.map((row) => row.a))
        },
      }
    )
    expect(seen).toEqual([[1, 2], [3]])
  })

  test('aborts between prepare chunks', async () => {
    const controller = new AbortController()
    let chunks = 0
    await expect(
      prepareBulkEntities(
        {
          template: { n: 1 },
          count: 10,
          env: {},
          lists: {},
          attributes: [],
        },
        {
          chunkSize: 2,
          preferWorker: false,
          signal: controller.signal,
          onChunk: async () => {
            chunks += 1
            if (chunks === 1) controller.abort()
          },
        }
      )
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(chunks).toBe(1)
  })
})
