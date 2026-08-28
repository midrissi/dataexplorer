import type { EditorPaneProps } from '@4d/ide-extension-api'
import { type CatalogDocument, parseCatalogXml, serializeCatalogXml } from '@4d/ide-project'
import { cn, Input } from '@4d/ui'
import { useEffect, useRef, useState } from 'react'

interface StructureViewState {
  selectedTableUuid?: string
  sidebarScrollTop?: number
  contentScrollTop?: number
}

export function StructureEditorPane({
  document,
  onChange,
  onSave,
  viewState,
  onViewStateChange,
}: EditorPaneProps) {
  const saved = viewState as StructureViewState | undefined
  const [catalog, setCatalog] = useState<CatalogDocument>(() => parseCatalogXml(document.content))
  const [selectedTableUuid, setSelectedTableUuid] = useState<string | null>(
    () => saved?.selectedTableUuid ?? null
  )
  const sidebarRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCatalog(parseCatalogXml(document.content))
  }, [document.content])

  useEffect(() => {
    if (selectedTableUuid && catalog.tables.some((t) => t.uuid === selectedTableUuid)) return
    const fallback = catalog.tables[0]?.uuid ?? null
    setSelectedTableUuid(fallback)
  }, [catalog.tables, selectedTableUuid])

  useEffect(() => {
    if (sidebarRef.current && saved?.sidebarScrollTop !== undefined) {
      sidebarRef.current.scrollTop = saved.sidebarScrollTop
    }
    if (contentRef.current && saved?.contentScrollTop !== undefined) {
      contentRef.current.scrollTop = saved.contentScrollTop
    }
  }, [saved?.sidebarScrollTop, saved?.contentScrollTop])

  const persistViewState = (patch: Partial<StructureViewState>) => {
    onViewStateChange?.({
      selectedTableUuid: selectedTableUuid ?? undefined,
      sidebarScrollTop: sidebarRef.current?.scrollTop,
      contentScrollTop: contentRef.current?.scrollTop,
      ...patch,
    })
  }

  const selectTable = (uuid: string) => {
    setSelectedTableUuid(uuid)
    onViewStateChange?.({
      selectedTableUuid: uuid,
      sidebarScrollTop: sidebarRef.current?.scrollTop,
      contentScrollTop: contentRef.current?.scrollTop,
    })
  }

  const persist = (next: CatalogDocument) => {
    setCatalog(next)
    onChange(serializeCatalogXml(next))
  }

  const selectedTable = catalog.tables.find((t) => t.uuid === selectedTableUuid) ?? null

  return (
    <div className="flex h-full">
      <aside
        ref={sidebarRef}
        className="w-56 shrink-0 overflow-auto border-border border-r p-2"
        onScroll={() => persistViewState({})}
      >
        <div className="mb-2 font-medium text-muted-foreground text-xs uppercase">Tables</div>
        {catalog.tables.map((table) => (
          <button
            key={table.uuid}
            type="button"
            className={cn(
              'block w-full rounded px-2 py-1 text-left text-sm hover:bg-muted',
              table.uuid === selectedTableUuid && 'bg-muted font-medium'
            )}
            onClick={() => selectTable(table.uuid)}
          >
            {table.name}
          </button>
        ))}
      </aside>
      <div
        ref={contentRef}
        className="min-w-0 flex-1 overflow-auto p-4"
        onScroll={() => persistViewState({})}
      >
        <h2 className="mb-4 font-semibold text-lg">Structure — {catalog.name}</h2>
        {selectedTable ? (
          <section className="rounded-md border border-border p-4">
            <h3 className="mb-3 font-medium">{selectedTable.name}</h3>
            <div className="space-y-2">
              {selectedTable.fields.map((field) => (
                <div
                  key={field.uuid}
                  className="grid grid-cols-[1fr_80px_1fr] items-center gap-2 text-sm"
                >
                  <Input
                    value={field.name}
                    onChange={(e) => {
                      const next = {
                        ...catalog,
                        tables: catalog.tables.map((t) =>
                          t.uuid === selectedTable.uuid
                            ? {
                                ...t,
                                fields: t.fields.map((f) =>
                                  f.uuid === field.uuid
                                    ? {
                                        ...f,
                                        name: e.target.value,
                                        attributes: { ...f.attributes, name: e.target.value },
                                      }
                                    : f
                                ),
                              }
                            : t
                        ),
                      }
                      persist(next)
                    }}
                  />
                  <span className="text-muted-foreground">type {field.type}</span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {field.uuid}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <p className="text-muted-foreground text-sm">No tables in this structure file.</p>
        )}
        <button
          type="button"
          className="mt-6 rounded-md bg-primary px-3 py-1.5 text-primary-foreground text-sm"
          onClick={() => void onSave()}
        >
          Save structure
        </button>
      </div>
    </div>
  )
}
