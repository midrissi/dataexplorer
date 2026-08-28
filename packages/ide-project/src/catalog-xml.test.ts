import { describe, expect, test } from 'bun:test'
import {
  displayTableName,
  emptyTrash,
  isTrashedTable,
  parseCatalogXml,
  permanentlyDeleteTable,
  restoreTable,
  serializeCatalogXml,
  trashTable,
} from './catalog-xml'

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<base name="Cars" uuid="BASE">
  <table name="Agency" uuid="AAA" id="1">
    <field name="ID" uuid="F1" type="4" id="1"/>
    <table_extra>
      <editor_table_info displayable_fields_count="1"/>
    </table_extra>
  </table>
  <table name="(Adresses)" uuid="BBB" id="2" hide_in_REST="true">
    <field name="ID" uuid="F2" type="4" id="1"/>
    <table_extra trashed="true">
      <editor_table_info displayable_fields_count="1"/>
    </table_extra>
  </table>
  <relation uuid="REL1" name_Nto1="agency" name_1toN="things" state="1">
    <related_field>
      <field_ref uuid="F1" name="ID">
        <table_ref uuid="AAA" name="Agency"/>
      </field_ref>
    </related_field>
    <related_field>
      <field_ref uuid="F2" name="ID">
        <table_ref uuid="BBB" name="(Adresses)"/>
      </field_ref>
    </related_field>
  </relation>
</base>`

function tableByUuid(catalog: ReturnType<typeof parseCatalogXml>, uuid: string) {
  const table = catalog.tables.find((entry) => entry.uuid === uuid)
  expect(table).toBeDefined()
  return table as NonNullable<typeof table>
}

describe('catalog trash helpers', () => {
  test('detects trashed tables by name and extra attribute', () => {
    const catalog = parseCatalogXml(SAMPLE)
    const active = tableByUuid(catalog, 'AAA')
    const trashed = tableByUuid(catalog, 'BBB')
    expect(isTrashedTable(active)).toBe(false)
    expect(isTrashedTable(trashed)).toBe(true)
    expect(displayTableName(trashed)).toBe('Adresses')
  })

  test('restore removes parentheses and trashed flag', () => {
    const catalog = parseCatalogXml(SAMPLE)
    const restored = restoreTable(catalog, 'BBB')
    const table = tableByUuid(restored, 'BBB')
    expect(table.name).toBe('Adresses')
    expect(isTrashedTable(table)).toBe(false)
    expect(table.attributes.hide_in_REST).toBeUndefined()

    const xml = serializeCatalogXml(restored)
    expect(xml).toContain('name="Adresses"')
    expect(xml).not.toContain('trashed="true"')
    expect(xml).toContain('name="Adresses"')
    expect(xml).toContain('<table_ref uuid="BBB" name="Adresses"/>')
  })

  test('trash soft-deletes an active table', () => {
    const catalog = parseCatalogXml(SAMPLE)
    const next = trashTable(catalog, 'AAA')
    const table = tableByUuid(next, 'AAA')
    expect(table.name).toBe('(Agency)')
    expect(isTrashedTable(table)).toBe(true)
    expect(table.attributes.hide_in_REST).toBe('true')

    const xml = serializeCatalogXml(next)
    expect(xml).toContain('name="(Agency)"')
    expect(xml).toContain('trashed="true"')
  })

  test('permanent delete removes table and dependent relations', () => {
    const catalog = parseCatalogXml(SAMPLE)
    const next = permanentlyDeleteTable(catalog, 'BBB')
    expect(next.tables.map((t) => t.uuid)).toEqual(['AAA'])

    const xml = serializeCatalogXml(next)
    expect(xml).not.toContain('BBB')
    expect(xml).not.toContain('Adresses')
    expect(xml).not.toContain('<relation')
    expect(xml).toContain('name="Agency"')
  })

  test('emptyTrash permanently removes all trashed tables', () => {
    const catalog = trashTable(parseCatalogXml(SAMPLE), 'AAA')
    expect(catalog.tables.every(isTrashedTable)).toBe(true)

    const emptied = emptyTrash(catalog)
    expect(emptied.tables).toEqual([])

    const xml = serializeCatalogXml(emptied)
    expect(xml).not.toContain('Agency')
    expect(xml).not.toContain('Adresses')
    expect(xml).not.toContain('<relation')
  })

  test('emptyTrash leaves active tables untouched', () => {
    const catalog = parseCatalogXml(SAMPLE)
    const emptied = emptyTrash(catalog)
    expect(emptied.tables.map((t) => t.uuid)).toEqual(['AAA'])
    expect(isTrashedTable(tableByUuid(emptied, 'AAA'))).toBe(false)
  })
})
