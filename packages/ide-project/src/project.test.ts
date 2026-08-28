import { describe, expect, test } from 'bun:test'
import { parseCatalogSummary, parseCatalogXml, parseSettingsXml, serializeSettingsXml } from './index'

const SAMPLE_SETTINGS = `<?xml version="1.0" encoding="UTF-8"?><preferences stamp="5">
  <com.4d>
    <web>
      <standalone_server>
        <configuration allow_ssl="false" publish_at_startup="true"/>
        <options>
          <cors enabled="true">
            <domain methods="GET" name="*"/>
          </cors>
        </options>
        <rest launch_at_startup="true"/>
      </standalone_server>
    </web>
  </com.4d>
</preferences>`

describe('settings xml', () => {
  test('parse and round-trip known flags', () => {
    const parsed = parseSettingsXml(SAMPLE_SETTINGS)
    expect(parsed.restEnabled).toBe(true)
    expect(parsed.corsEnabled).toBe(true)
    expect(parsed.publishAtStartup).toBe(true)
    const serialized = serializeSettingsXml({ ...parsed, restEnabled: false })
    expect(serialized).toContain('launch_at_startup="false"')
  })
})

describe('catalog xml', () => {
  test('parse tables and fields', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<base name="Demo">
  <table name="Agency" uuid="abc" id="1">
    <field name="ID" uuid="f1" type="4" id="1"/>
    <field name="name" uuid="f2" type="10" id="2"/>
  </table>
</base>`
    const catalog = parseCatalogXml(xml)
    expect(catalog.name).toBe('Demo')
    expect(catalog.tables).toHaveLength(1)
    expect(parseCatalogSummary(catalog).tables[0]?.fields).toEqual(['ID', 'name'])
  })
})
