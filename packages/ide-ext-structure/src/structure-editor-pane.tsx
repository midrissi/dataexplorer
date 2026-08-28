import type { EditorPaneProps } from '@4d/ide-extension-api'
import { parseCatalogXml, serializeCatalogXml, type CatalogDocument } from '@4d/ide-project'
import { Input } from '@4d/ui'
import { useEffect, useState } from 'react'

export function StructureEditorPane({ document, onChange, onSave }: EditorPaneProps) {
  const [catalog, setCatalog] = useState<CatalogDocument>(() => parseCatalogXml(document.content))

  useEffect(() => {
    setCatalog(parseCatalogXml(document.content))
  }, [document.content])

  const persist = (next: CatalogDocument) => {
    setCatalog(next)
    onChange(serializeCatalogXml(next))
  }

  return (
    <div className="flex h-full">
      <aside className="w-56 shrink-0 overflow-auto border-r border-border p-2">
        <div className="mb-2 text-xs font-medium uppercase text-muted-foreground">Tables</div>
        {catalog.tables.map((table) => (
          <div key={table.uuid} className="rounded px-2 py-1 text-sm hover:bg-muted">
            {table.name}
          </div>
        ))}
      </aside>
      <div className="min-w-0 flex-1 overflow-auto p-4">
        <h2 className="mb-4 text-lg font-semibold">Structure — {catalog.name}</h2>
        <div className="space-y-6">
          {catalog.tables.map((table) => (
            <section key={table.uuid} className="rounded-md border border-border p-4">
              <h3 className="mb-3 font-medium">{table.name}</h3>
              <div className="space-y-2">
                {table.fields.map((field) => (
                  <div key={field.uuid} className="grid grid-cols-[1fr_80px_1fr] items-center gap-2 text-sm">
                    <Input
                      value={field.name}
                      onChange={(e) => {
                        const next = {
                          ...catalog,
                          tables: catalog.tables.map((t) =>
                            t.uuid === table.uuid
                              ? {
                                  ...t,
                                  fields: t.fields.map((f) =>
                                    f.uuid === field.uuid
                                      ? {
                                          ...f,
                                          name: e.target.value,
                                          attributes: { ...f.attributes, name: e.target.value },
                                        }
                                      : f,
                                  ),
                                }
                              : t,
                          ),
                        }
                        persist(next)
                      }}
                    />
                    <span className="text-muted-foreground">type {field.type}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">{field.uuid}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
        <button
          type="button"
          className="mt-6 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
          onClick={() => void onSave()}
        >
          Save structure
        </button>
      </div>
    </div>
  )
}
