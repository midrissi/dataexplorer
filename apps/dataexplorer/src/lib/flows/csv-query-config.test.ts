import { describe, expect, it } from 'bun:test'
import { csvOutputPorts, resolveCsvImports } from './csv-config'
import { queryOutputPorts, resolveQueryItems } from './query-config'

describe('resolveCsvImports', () => {
  it('keeps legacy single-file config', () => {
    expect(
      resolveCsvImports({
        dataClass: 'Agency',
        template: '{{$files.dataInit/Agency.csv}}',
      })
    ).toEqual([
      {
        port: 'Agency',
        dataClass: 'Agency',
        template: '{{$files.dataInit/Agency.csv}}',
        skipIfNotEmpty: false,
      },
    ])
  })

  it('builds unique ports for multi imports', () => {
    const ports = csvOutputPorts({
      imports: [
        { dataClass: 'Agency', template: '{{$files.a/Agency.csv}}' },
        { dataClass: 'Region', template: '{{$files.a/Region.csv}}', port: 'Region' },
      ],
    })
    expect(ports.map((p) => p.name)).toEqual(['Agency', 'Region'])
  })
})

describe('resolveQueryItems', () => {
  it('keeps legacy single query', () => {
    expect(resolveQueryItems({ dataClass: 'Car', top: 50 })).toEqual([
      { port: 'Car', dataClass: 'Car', filter: undefined, top: 50 },
    ])
  })

  it('exposes one port per query', () => {
    expect(
      queryOutputPorts({
        queries: [
          { dataClass: 'CarModel', top: 100 },
          { dataClass: 'Color', port: 'colors', top: 20 },
        ],
      }).map((p) => p.name)
    ).toEqual(['CarModel', 'colors'])
  })

  it('keeps stdout when dataClass is a template expression', () => {
    expect(
      resolveQueryItems({
        queries: [{ port: '', dataClass: '{{vars.dataClass}}', top: '{{vars.top}}' }],
      })
    ).toEqual([
      { port: 'stdout', dataClass: '{{vars.dataClass}}', filter: undefined, top: '{{vars.top}}' },
    ])
    expect(
      queryOutputPorts({
        queries: [{ dataClass: '{{vars.dataClass}}', top: 10 }],
      }).map((p) => p.name)
    ).toEqual(['stdout'])
  })

  it('honors an explicit port even when dataClass is templated', () => {
    expect(
      queryOutputPorts({
        queries: [{ port: 'entities', dataClass: '{{vars.dataClass}}', top: 10 }],
      }).map((p) => p.name)
    ).toEqual(['entities'])
  })
})
