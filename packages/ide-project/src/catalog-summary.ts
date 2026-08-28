import type { CatalogSummary } from '@4d/ide-extension-api'
import type { CatalogDocument } from './catalog-xml'

export function parseCatalogSummary(catalog: CatalogDocument): CatalogSummary {
  return {
    tables: catalog.tables.map((table) => ({
      name: table.name,
      fields: table.fields.map((field) => field.name),
    })),
  }
}
