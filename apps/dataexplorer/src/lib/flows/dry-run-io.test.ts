import { describe, expect, test } from 'bun:test'
import { createEmptyFlowDocument } from './document'
import {
  DRY_RUN_SHADOW_CAP,
  DryRunShadow,
  dryRunSummaryDetails,
  emptyDryRunTotals,
  formatDryRunSummary,
  handleDryRunIo,
  isMutatingFlowIoKind,
  previewEntityRows,
  stubCreatedEntities,
} from './dry-run-io'
import { startFlowSession } from './session'
import type { FlowIoRequest, FlowIoResponse } from './types'

function req(kind: FlowIoRequest['kind'], payload: Record<string, unknown>): FlowIoRequest {
  return { id: 'io-1', kind, payload }
}

describe('dry-run-io', () => {
  test('classifies mutating kinds', () => {
    expect(isMutatingFlowIoKind('create')).toBe(true)
    expect(isMutatingFlowIoKind('query')).toBe(false)
    expect(isMutatingFlowIoKind('fetchAllEntities')).toBe(false)
  })

  test('previewEntityRows truncates and keeps scalars', () => {
    const preview = previewEntityRows(
      [{ name: 'a', nested: { x: 1 }, n: 1 }, { name: 'b' }, { name: 'c' }, { name: 'd' }],
      3
    )
    expect(preview.count).toBe(4)
    expect(preview.sample).toHaveLength(3)
    expect(preview.sample[0]?.nested).toBeUndefined()
    expect(preview.sample[0]?.name).toBe('a')
  })

  test('stubCreatedEntities assigns dry keys', () => {
    const rows = stubCreatedEntities('Car', [{ color: 'red' }, { color: 'blue' }], 0)
    expect(rows).toHaveLength(2)
    expect(rows[0]?.__KEY).toBe('dry-1')
    expect(rows[1]?.__KEY).toBe('dry-2')
    expect(rows[0]?.__DATACLASS).toBe('Car')
  })

  test('create stubs entities and does not call real I/O', async () => {
    const calls: FlowIoRequest[] = []
    const logs: string[] = []
    const payloads: unknown[] = []
    const shadow = new DryRunShadow()
    const totals = emptyDryRunTotals()
    const res = await handleDryRunIo(
      req('create', { dataClass: 'Car', entities: [{ n: 1 }, { n: 2 }] }),
      {
        shadow,
        totals,
        log: (m, data) => {
          logs.push(m)
          payloads.push(data)
        },
        realIo: async (r) => {
          calls.push(r)
          return { id: r.id, ok: true }
        },
        nextStubIndex: () => 0,
      }
    )
    expect(calls).toHaveLength(0)
    expect(res.ok).toBe(true)
    const result = res.result as { count: number; dryRun: boolean; entities: unknown[] }
    expect(result.dryRun).toBe(true)
    expect(result.count).toBe(2)
    expect(result.entities).toHaveLength(2)
    expect(totals.create).toBe(2)
    expect(logs.some((m) => m.includes('would create 2 Car'))).toBe(true)
    expect(shadow.get('Car')).toHaveLength(2)
    expect(payloads[0]).toMatchObject({
      __kind: 'dryRun',
      action: 'create',
      dataClass: 'Car',
      count: 2,
    })
  })

  test('purge then query uses empty shadow without live I/O', async () => {
    const calls: string[] = []
    const shadow = new DryRunShadow()
    const totals = emptyDryRunTotals()
    const realIo = async (r: FlowIoRequest): Promise<FlowIoResponse> => {
      calls.push(r.kind)
      return { id: r.id, ok: true, result: { entities: [{ ID: 'live' }] } }
    }
    const args = {
      shadow,
      totals,
      log: () => {},
      realIo,
      nextStubIndex: () => 0,
      countEntities: async () => 12,
    }
    const purged = await handleDryRunIo(req('purge', { dataClass: 'Employee', mode: 'all' }), args)
    expect(purged.ok).toBe(true)
    expect((purged.result as { count: number }).count).toBe(12)
    expect(totals.delete).toBe(12)
    expect(calls).toHaveLength(0)

    const queried = await handleDryRunIo(req('query', { dataClass: 'Employee', top: 100 }), args)
    expect(calls).toHaveLength(0)
    const q = queried.result as { entities: unknown[]; pagination: { total: number } }
    expect(q.entities).toHaveLength(0)
    expect(q.pagination.total).toBe(0)
  })

  test('create then query returns stub rows from shadow', async () => {
    const shadow = new DryRunShadow()
    const totals = emptyDryRunTotals()
    const args = {
      shadow,
      totals,
      log: () => {},
      realIo: async (r: FlowIoRequest): Promise<FlowIoResponse> => ({
        id: r.id,
        ok: true,
        result: { entities: [{ ID: 'should-not-appear' }] },
      }),
      nextStubIndex: () => 0,
    }
    await handleDryRunIo(
      req('create', { dataClass: 'Agency', entities: [{ Name: 'Paris' }] }),
      args
    )
    const queried = await handleDryRunIo(req('query', { dataClass: 'Agency', top: 10 }), args)
    const q = queried.result as { entities: Array<{ Name?: string }> }
    expect(q.entities).toHaveLength(1)
    expect(q.entities[0]?.Name).toBe('Paris')
  })

  test('method and http skip real I/O', async () => {
    const calls: string[] = []
    const logs: string[] = []
    const args = {
      shadow: new DryRunShadow(),
      totals: emptyDryRunTotals(),
      log: (m: string) => logs.push(m),
      realIo: async (r: FlowIoRequest): Promise<FlowIoResponse> => {
        calls.push(r.kind)
        return { id: r.id, ok: true }
      },
      nextStubIndex: () => 0,
    }
    const method = await handleDryRunIo(
      req('method', { scope: 'singleton', singletonName: 'jobs', methodName: 'run' }),
      args
    )
    const http = await handleDryRunIo(req('http', { method: 'POST', path: '/rest/x' }), args)
    expect(calls).toHaveLength(0)
    expect((method.result as { skipped: boolean }).skipped).toBe(true)
    expect((http.result as { skipped: boolean }).skipped).toBe(true)
    expect(logs.some((m) => m.includes('would call'))).toBe(true)
    expect(logs.some((m) => m.includes('would POST'))).toBe(true)
  })

  test('csvImport is forwarded with persist false and ingested into shadow', async () => {
    const payloads: Record<string, unknown>[] = []
    const shadow = new DryRunShadow()
    await handleDryRunIo(
      req('csvImport', { imports: [{ dataClass: 'City', template: '{{$files.x}}' }] }),
      {
        shadow,
        totals: emptyDryRunTotals(),
        log: () => {},
        realIo: async (r) => {
          payloads.push(r.payload)
          return {
            id: r.id,
            ok: true,
            result: {
              dataclass: 'City',
              count: 1,
              entities: [{ __KEY: 'dry-csv-City-1', Name: 'Lyon' }],
              file: 'cities.csv',
            },
          }
        },
        nextStubIndex: () => 0,
      }
    )
    expect(payloads[0]?.persist).toBe(false)
    expect(shadow.get('City')).toHaveLength(1)
  })

  test('formatDryRunSummary lists planned actions', () => {
    expect(
      formatDryRunSummary({
        ...emptyDryRunTotals(),
        create: 3,
        update: 1,
        delete: 2,
        method: 0,
        http: 1,
        csv: 4,
      })
    ).toContain('would create 3')
  })

  test('dryRunSummaryDetails groups records, csv, methods, and http', async () => {
    const totals = emptyDryRunTotals()
    const args = {
      shadow: new DryRunShadow(),
      totals,
      log: () => {},
      realIo: async (r: FlowIoRequest): Promise<FlowIoResponse> => {
        if (r.kind === 'csvImport') {
          return {
            id: r.id,
            ok: true,
            result: {
              dataclass: 'City',
              count: 4,
              entities: [{ Name: 'Lyon' }],
              file: 'cities.csv',
            },
          }
        }
        return { id: r.id, ok: true }
      },
      nextStubIndex: () => 0,
      countEntities: async () => 5,
    }
    await handleDryRunIo(req('create', { dataClass: 'Car', entities: [{ n: 1 }, { n: 2 }] }), args)
    await handleDryRunIo(req('purge', { dataClass: 'Employee', mode: 'all' }), args)
    await handleDryRunIo(
      req('method', { scope: 'singleton', singletonName: 'jobs', methodName: 'run' }),
      args
    )
    await handleDryRunIo(req('http', { method: 'GET', path: '/rest/$info' }), args)
    await handleDryRunIo(req('csvImport', { imports: [{ dataClass: 'City' }] }), args)
    expect(dryRunSummaryDetails(totals)).toEqual({
      records: {
        create: { Car: 2 },
        delete: { Employee: 5 },
        csv: { City: 4 },
      },
      csv: { 'cities.csv': 4 },
      methods: { 'jobs.run': 1 },
      http: { 'GET /rest/$info': 1 },
    })
  })

  test('startFlowSession dryRun stubs create without REST', async () => {
    const base = createEmptyFlowDocument({ name: 'dry' })
    const createPorts = { inputs: [{ name: 'in' }], outputs: [{ name: 'stdout' }] }
    const doc = {
      ...base,
      nodes: [
        ...base.nodes,
        {
          id: 'gen',
          type: 'create' as const,
          position: { x: 160, y: 0 },
          data: {
            name: 'Create',
            ...createPorts,
            config: { dataClass: 'Car', entities: [{ color: 'red' }] },
          },
        },
      ],
      edges: [
        {
          id: 'e-start-gen',
          source: 'start',
          target: 'gen',
          sourceHandle: 'stdout',
          targetHandle: 'in',
        },
        {
          id: 'e-gen-end',
          source: 'gen',
          target: 'end',
          sourceHandle: 'stdout',
          targetHandle: 'in',
        },
      ],
    }
    const logs: string[] = []
    let status = ''
    const session = startFlowSession(
      doc,
      {
        onState: (s) => {
          status = s.status
        },
        onLog: (e) => logs.push(e.message),
      },
      { dryRun: true }
    )
    await session.done
    expect(status).toBe('done')
    expect(logs.some((m) => m.includes('nothing will be written'))).toBe(true)
    expect(logs.some((m) => m.includes('would create 1 Car'))).toBe(true)
    expect(logs.some((m) => m.includes('[dry-run] summary:'))).toBe(true)
  })

  test('create with large count caps shadow but reports full count', async () => {
    const shadow = new DryRunShadow()
    const totals = emptyDryRunTotals()
    const res = await handleDryRunIo(
      req('create', { dataClass: 'Customer', fields: { n: 1 }, count: DRY_RUN_SHADOW_CAP + 50 }),
      {
        shadow,
        totals,
        log: () => {},
        realIo: async (r) => ({ id: r.id, ok: true }),
        nextStubIndex: () => 0,
      }
    )
    expect(res.ok).toBe(true)
    expect((res.result as { count: number }).count).toBe(DRY_RUN_SHADOW_CAP + 50)
    expect(shadow.get('Customer').length).toBe(DRY_RUN_SHADOW_CAP)
    expect(shadow.count('Customer')).toBe(DRY_RUN_SHADOW_CAP + 50)
    expect(totals.create).toBe(DRY_RUN_SHADOW_CAP + 50)
  })
})
