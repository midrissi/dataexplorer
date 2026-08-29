import { describe, expect, it } from 'bun:test'
import {
  buildCsvTableModel,
  detectCsvDelimiter,
  parseDelimited,
  resolveCsvDelimiter,
} from './csv-preview'

const AGENCY_SAMPLE = `name;address;$rel_CategoryAgency_label_category;$rel_Department_code_department;latitude;longitude
Aéroport AGEN-LA-GARENNE;LE PASSAGE 47520;Airport;47;44.175;0.591
Aéroport AJACCIO-NAPOLEON-BONAPARTE;AJACCIO 20090;Airport;2A;41.924;8.803
Aéroport BIARRITZ-BAYONNE-ANGLET;7, esplanade de l'Europe ANGLET 64600  CEDEX;Airport;64;43.468;-1.523
`

describe('csv-preview', () => {
  it('parses quoted commas without splitting', () => {
    expect(parseDelimited('a,"b,c",d\n', ',')).toEqual([['a', 'b,c', 'd']])
  })

  it('auto-detects semicolon for European CSV samples', () => {
    expect(detectCsvDelimiter(AGENCY_SAMPLE, { path: '/x/Agency.csv' })).toBe(';')
  })

  it('prefers tab for .tsv when scores are close', () => {
    const tsv = 'a\tb\tc\n1\t2\t3\n'
    expect(detectCsvDelimiter(tsv, { path: '/x/data.tsv' })).toBe('\t')
  })

  it('builds a header row model with resolved delimiter', () => {
    const model = buildCsvTableModel(AGENCY_SAMPLE, {
      delimiterMode: 'auto',
      headerRow: true,
      path: '/Agency.csv',
    })
    expect(model.delimiter).toBe(';')
    expect(model.headers[0]).toBe('name')
    expect(model.headers[2]).toBe('$rel_CategoryAgency_label_category')
    expect(model.body[0]?.[0]).toBe('Aéroport AGEN-LA-GARENNE')
    expect(model.columnCount).toBe(6)
  })

  it('keeps first row as data when headerRow is false', () => {
    const model = buildCsvTableModel(AGENCY_SAMPLE, {
      delimiterMode: ';',
      headerRow: false,
    })
    expect(model.headers[0]).toBe('')
    expect(model.body[0]?.[0]).toBe('name')
  })

  it('resolveCsvDelimiter respects explicit mode', () => {
    expect(resolveCsvDelimiter(AGENCY_SAMPLE, ',', '/a.csv')).toBe(',')
    expect(resolveCsvDelimiter(AGENCY_SAMPLE, 'auto', '/a.csv')).toBe(';')
  })
})
