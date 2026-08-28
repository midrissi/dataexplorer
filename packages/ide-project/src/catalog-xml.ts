export interface CatalogField {
  name: string
  type: string
  id: string
  uuid: string
  attributes: Record<string, string>
}

export interface CatalogTable {
  name: string
  id: string
  uuid: string
  fields: CatalogField[]
  attributes: Record<string, string>
  extraXml: string
}

export interface CatalogDocument {
  name: string
  rawXml: string
  tables: CatalogTable[]
}

export function parseCatalogXml(xml: string): CatalogDocument {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xml, 'application/xml')
  const base = doc.querySelector('base')
  const tables: CatalogTable[] = []

  for (const tableEl of doc.querySelectorAll('table')) {
    const fields: CatalogField[] = []
    for (const fieldEl of [...tableEl.children].filter((el) => el.tagName === 'field')) {
      const attrs: Record<string, string> = {}
      for (const attr of fieldEl.attributes) {
        attrs[attr.name] = attr.value
      }
      fields.push({
        name: fieldEl.getAttribute('name') ?? '',
        type: fieldEl.getAttribute('type') ?? '',
        id: fieldEl.getAttribute('id') ?? '',
        uuid: fieldEl.getAttribute('uuid') ?? '',
        attributes: attrs,
      })
    }

    const tableAttrs: Record<string, string> = {}
    for (const attr of tableEl.attributes) {
      tableAttrs[attr.name] = attr.value
    }

    const extraEl = [...tableEl.children].find((el) => el.tagName === 'table_extra')
    tables.push({
      name: tableEl.getAttribute('name') ?? '',
      id: tableEl.getAttribute('id') ?? '',
      uuid: tableEl.getAttribute('uuid') ?? '',
      fields,
      attributes: tableAttrs,
      extraXml: extraEl ? new XMLSerializer().serializeToString(extraEl) : '',
    })
  }

  return {
    name: base?.getAttribute('name') ?? '',
    rawXml: xml,
    tables,
  }
}

export function serializeCatalogXml(catalog: CatalogDocument): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(catalog.rawXml, 'application/xml')

  for (const table of catalog.tables) {
    const tableEl = [...doc.querySelectorAll('table')].find(
      (el) => el.getAttribute('name') === table.name
    )
    if (!tableEl) continue

    for (const attr of Object.entries(table.attributes)) {
      tableEl.setAttribute(attr[0], attr[1])
    }

    for (const field of table.fields) {
      const fieldEl = [...tableEl.children].find(
        (el) => el.tagName === 'field' && el.getAttribute('name') === field.name
      )
      if (!fieldEl) continue
      for (const attr of Object.entries(field.attributes)) {
        fieldEl.setAttribute(attr[0], attr[1])
      }
      fieldEl.setAttribute('name', field.name)
      fieldEl.setAttribute('type', field.type)
    }
  }

  return new XMLSerializer().serializeToString(doc)
}

export function updateTableFieldName(
  catalog: CatalogDocument,
  tableName: string,
  fieldName: string,
  newName: string
): CatalogDocument {
  return {
    ...catalog,
    tables: catalog.tables.map((table) => {
      if (table.name !== tableName) return table
      return {
        ...table,
        fields: table.fields.map((field) =>
          field.name === fieldName
            ? { ...field, name: newName, attributes: { ...field.attributes, name: newName } }
            : field
        ),
      }
    }),
  }
}
