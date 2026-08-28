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

const TRASHED_NAME_RE = /^\((.*)\)$/

/** True when the table is soft-deleted (4D Trash). */
export function isTrashedTable(table: CatalogTable): boolean {
  if (/\btrashed\s*=\s*["']true["']/i.test(table.extraXml)) return true
  return TRASHED_NAME_RE.test(table.name)
}

/** Display name without trash parentheses. */
export function displayTableName(table: CatalogTable): string {
  const match = table.name.match(TRASHED_NAME_RE)
  return match?.[1] ?? table.name
}

function setExtraTrashed(extraXml: string, trashed: boolean): string {
  const source = extraXml.trim() || '<table_extra/>'
  const parser = new DOMParser()
  const doc = parser.parseFromString(source, 'application/xml')
  const el = doc.documentElement
  if (el.tagName === 'parsererror' || !el) {
    return trashed ? '<table_extra trashed="true"/>' : '<table_extra/>'
  }
  if (trashed) el.setAttribute('trashed', 'true')
  else el.removeAttribute('trashed')
  return new XMLSerializer().serializeToString(el)
}

/** Soft-delete a table (move to 4D Trash). */
export function trashTable(catalog: CatalogDocument, tableUuid: string): CatalogDocument {
  return {
    ...catalog,
    tables: catalog.tables.map((table) => {
      if (table.uuid !== tableUuid || isTrashedTable(table)) return table
      const name = `(${table.name})`
      return {
        ...table,
        name,
        attributes: {
          ...table.attributes,
          name,
          hide_in_REST: 'true',
        },
        extraXml: setExtraTrashed(table.extraXml, true),
      }
    }),
  }
}

/** Restore a soft-deleted table from 4D Trash. */
export function restoreTable(catalog: CatalogDocument, tableUuid: string): CatalogDocument {
  return {
    ...catalog,
    tables: catalog.tables.map((table) => {
      if (table.uuid !== tableUuid || !isTrashedTable(table)) return table
      const name = displayTableName(table)
      const { hide_in_REST: _hideInRest, ...restAttrs } = table.attributes
      return {
        ...table,
        name,
        attributes: { ...restAttrs, name },
        extraXml: setExtraTrashed(table.extraXml, false),
      }
    }),
  }
}

/** Permanently remove a table (and its relations) from the catalog. */
export function permanentlyDeleteTable(
  catalog: CatalogDocument,
  tableUuid: string
): CatalogDocument {
  return {
    ...catalog,
    tables: catalog.tables.filter((table) => table.uuid !== tableUuid),
  }
}

/** Permanently remove every soft-deleted table from the catalog. */
export function emptyTrash(catalog: CatalogDocument): CatalogDocument {
  return {
    ...catalog,
    tables: catalog.tables.filter((table) => !isTrashedTable(table)),
  }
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

function collectByTagName(root: ParentNode, tagName: string): Element[] {
  const matches: Element[] = []
  const walk = (node: ParentNode) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType !== 1) continue
      const el = child as Element
      if (el.tagName === tagName) matches.push(el)
      walk(el)
    }
  }
  walk(root)
  return matches
}

export function serializeCatalogXml(catalog: CatalogDocument): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(catalog.rawXml, 'application/xml')
  const byUuid = new Map(catalog.tables.map((table) => [table.uuid, table]))

  for (const tableEl of collectByTagName(doc, 'table')) {
    const uuid = tableEl.getAttribute('uuid') ?? ''
    if (!byUuid.has(uuid)) {
      tableEl.remove()
    }
  }

  for (const relation of collectByTagName(doc, 'relation')) {
    const refs = collectByTagName(relation, 'table_ref')
    if (refs.some((ref) => !byUuid.has(ref.getAttribute('uuid') ?? ''))) {
      relation.remove()
    }
  }

  for (const table of catalog.tables) {
    const tableEl = collectByTagName(doc, 'table').find(
      (el) => el.getAttribute('uuid') === table.uuid
    )
    if (!tableEl) continue

    for (const [key, value] of Object.entries(table.attributes)) {
      tableEl.setAttribute(key, value)
    }
    for (const attr of [...tableEl.attributes]) {
      if (!(attr.name in table.attributes)) {
        tableEl.removeAttribute(attr.name)
      }
    }
    tableEl.setAttribute('name', table.name)
    tableEl.setAttribute('uuid', table.uuid)
    if (table.id) tableEl.setAttribute('id', table.id)

    for (const field of table.fields) {
      const fieldEl = [...tableEl.children].find(
        (el) => el.tagName === 'field' && el.getAttribute('uuid') === field.uuid
      )
      if (!fieldEl) continue
      for (const [key, value] of Object.entries(field.attributes)) {
        fieldEl.setAttribute(key, value)
      }
      fieldEl.setAttribute('name', field.name)
      fieldEl.setAttribute('type', field.type)
    }

    const existingExtra = [...tableEl.children].find((el) => el.tagName === 'table_extra')
    if (table.extraXml.trim()) {
      const extraDoc = parser.parseFromString(table.extraXml, 'application/xml')
      const extraEl = extraDoc.documentElement
      if (extraEl && extraEl.tagName !== 'parsererror') {
        const imported = doc.importNode(extraEl, true)
        if (existingExtra) tableEl.replaceChild(imported, existingExtra)
        else tableEl.appendChild(imported)
      }
    } else if (existingExtra) {
      existingExtra.remove()
    }
  }

  for (const ref of collectByTagName(doc, 'table_ref')) {
    const uuid = ref.getAttribute('uuid') ?? ''
    const table = byUuid.get(uuid)
    if (table) ref.setAttribute('name', table.name)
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
