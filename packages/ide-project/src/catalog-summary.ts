import type { CatalogDocument } from './catalog-xml'

export interface CatalogSummary {
  tables: Array<{ name: string; fields: string[] }>
}

export function parseCatalogSummary(catalog: CatalogDocument): CatalogSummary {
  return {
    tables: catalog.tables.map((table) => ({
      name: table.name,
      fields: table.fields.map((field) => field.name),
    })),
  }
}
