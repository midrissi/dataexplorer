import type { EditorPaneProps } from '@4d/ide-extension-api'
import {
  type CatalogDocument,
  type CatalogTable,
  displayTableName,
  emptyTrash,
  isTrashedTable,
  parseCatalogXml,
  permanentlyDeleteTable,
  restoreTable,
  serializeCatalogXml,
  trashTable,
} from '@4d/ide-project'
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@4d/ui'
import { RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

interface StructureViewState {
  selectedTableUuid?: string
  sidebarScrollTop?: number
  contentScrollTop?: number
  trashExpanded?: boolean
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
  const [trashExpanded, setTrashExpanded] = useState(saved?.trashExpanded ?? true)
  const [pendingDeleteUuid, setPendingDeleteUuid] = useState<string | null>(null)
  const [pendingEmptyTrash, setPendingEmptyTrash] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCatalog(parseCatalogXml(document.content))
  }, [document.content])

  const { activeTables, trashedTables } = useMemo(() => {
    const active: CatalogTable[] = []
    const trashed: CatalogTable[] = []
    for (const table of catalog.tables) {
      if (isTrashedTable(table)) trashed.push(table)
      else active.push(table)
    }
    return { activeTables: active, trashedTables: trashed }
  }, [catalog.tables])

  useEffect(() => {
    if (selectedTableUuid && catalog.tables.some((t) => t.uuid === selectedTableUuid)) return
    const fallback = activeTables[0]?.uuid ?? trashedTables[0]?.uuid ?? null
    setSelectedTableUuid(fallback)
  }, [catalog.tables, activeTables, trashedTables, selectedTableUuid])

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
      trashExpanded,
      ...patch,
    })
  }

  const selectTable = (uuid: string) => {
    setSelectedTableUuid(uuid)
    onViewStateChange?.({
      selectedTableUuid: uuid,
      sidebarScrollTop: sidebarRef.current?.scrollTop,
      contentScrollTop: contentRef.current?.scrollTop,
      trashExpanded,
    })
  }

  const persist = (next: CatalogDocument) => {
    setCatalog(next)
    onChange(serializeCatalogXml(next))
  }

  const selectedTable = catalog.tables.find((t) => t.uuid === selectedTableUuid) ?? null
  const selectedIsTrashed = selectedTable ? isTrashedTable(selectedTable) : false
  const pendingDelete = catalog.tables.find((t) => t.uuid === pendingDeleteUuid) ?? null

  return (
    <div className="flex h-full">
      <aside
        ref={sidebarRef}
        className="border-border w-64 shrink-0 overflow-auto border-r p-2"
        onScroll={() => persistViewState({})}
      >
        <div className="text-muted-foreground mb-2 text-xs font-medium uppercase">Tables</div>
        {activeTables.length === 0 ? (
          <p className="text-muted-foreground px-2 py-1 text-xs">No active tables</p>
        ) : (
          activeTables.map((table) => (
            <TableListItem
              key={table.uuid}
              table={table}
              selected={table.uuid === selectedTableUuid}
              onSelect={() => selectTable(table.uuid)}
              onTrash={() => {
                const next = trashTable(catalog, table.uuid)
                persist(next)
                setTrashExpanded(true)
                persistViewState({ trashExpanded: true })
              }}
            />
          ))
        )}

        <div className="border-border mt-4 border-t pt-3">
          <div className="mb-2 flex items-center gap-1 px-1">
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium uppercase"
              onClick={() => {
                const next = !trashExpanded
                setTrashExpanded(next)
                persistViewState({ trashExpanded: next })
              }}
              aria-expanded={trashExpanded}
            >
              <Trash2 className="size-3.5 shrink-0" aria-hidden />
              <span className="flex-1 text-left">Trash</span>
              <span className="tabular-nums">{trashedTables.length}</span>
            </button>
            {trashedTables.length > 0 ? (
              <button
                type="button"
                className="text-muted-foreground hover:bg-muted hover:text-destructive shrink-0 rounded px-1.5 py-0.5 text-xs"
                title="Empty trash"
                onClick={() => setPendingEmptyTrash(true)}
              >
                Empty
              </button>
            ) : null}
          </div>
          {trashExpanded ? (
            trashedTables.length === 0 ? (
              <p className="text-muted-foreground px-2 py-1 text-xs">Trash is empty</p>
            ) : (
              trashedTables.map((table) => (
                <TrashListItem
                  key={table.uuid}
                  table={table}
                  selected={table.uuid === selectedTableUuid}
                  onSelect={() => selectTable(table.uuid)}
                  onRestore={() => {
                    const next = restoreTable(catalog, table.uuid)
                    persist(next)
                  }}
                  onDelete={() => setPendingDeleteUuid(table.uuid)}
                />
              ))
            )
          ) : null}
        </div>
      </aside>
      <div
        ref={contentRef}
        className="min-w-0 flex-1 overflow-auto p-4"
        onScroll={() => persistViewState({})}
      >
        <h2 className="mb-4 text-lg font-semibold">Structure — {catalog.name}</h2>
        {selectedTable ? (
          <section className="border-border rounded-md border p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="font-medium">
                {selectedIsTrashed ? displayTableName(selectedTable) : selectedTable.name}
              </h3>
              {selectedIsTrashed ? (
                <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-xs">
                  In trash
                </span>
              ) : null}
              {selectedIsTrashed ? (
                <div className="ml-auto flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => persist(restoreTable(catalog, selectedTable.uuid))}
                  >
                    Restore
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => setPendingDeleteUuid(selectedTable.uuid)}
                  >
                    Delete permanently
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    persist(trashTable(catalog, selectedTable.uuid))
                    setTrashExpanded(true)
                  }}
                >
                  Move to trash
                </Button>
              )}
            </div>
            <div className="space-y-2">
              {selectedTable.fields.map((field) => (
                <div
                  key={field.uuid}
                  className="grid grid-cols-[1fr_80px_1fr] items-center gap-2 text-sm"
                >
                  <Input
                    value={field.name}
                    disabled={selectedIsTrashed}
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
                  <span className="text-muted-foreground truncate font-mono text-[11px]">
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
          className="bg-primary text-primary-foreground mt-6 rounded-md px-3 py-1.5 text-sm"
          onClick={() => void onSave()}
        >
          Save structure
        </button>
      </div>

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDeleteUuid(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete permanently?</DialogTitle>
            <DialogDescription>
              {pendingDelete
                ? `“${displayTableName(pendingDelete)}” will be removed from the catalog. This cannot be undone from 4D Code (save to apply).`
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingDeleteUuid(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!pendingDelete}
              onClick={() => {
                if (!pendingDelete) return
                const next = permanentlyDeleteTable(catalog, pendingDelete.uuid)
                persist(next)
                setPendingDeleteUuid(null)
                if (selectedTableUuid === pendingDelete.uuid) {
                  setSelectedTableUuid(next.tables[0]?.uuid ?? null)
                }
              }}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingEmptyTrash}
        onOpenChange={(open) => !open && setPendingEmptyTrash(false)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Empty trash?</DialogTitle>
            <DialogDescription>
              {trashedTables.length === 1
                ? `Permanently delete “${displayTableName(trashedTables[0])}”? This cannot be undone from 4D Code (save to apply).`
                : `Permanently delete ${trashedTables.length} tables from trash? This cannot be undone from 4D Code (save to apply).`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingEmptyTrash(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                const next = emptyTrash(catalog)
                persist(next)
                setPendingEmptyTrash(false)
                if (selectedTableUuid && !next.tables.some((t) => t.uuid === selectedTableUuid)) {
                  setSelectedTableUuid(next.tables[0]?.uuid ?? null)
                }
              }}
            >
              Empty trash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TableListItem({
  table,
  selected,
  onSelect,
  onTrash,
}: {
  table: CatalogTable
  selected: boolean
  onSelect: () => void
  onTrash: () => void
}) {
  return (
    <div
      className={cn(
        'group hover:bg-muted flex items-center gap-1 rounded px-1',
        selected && 'bg-muted font-medium'
      )}
    >
      <button
        type="button"
        className="min-w-0 flex-1 truncate px-1 py-1 text-left text-sm"
        onClick={onSelect}
      >
        {table.name}
      </button>
      <button
        type="button"
        className="text-muted-foreground hover:bg-background hover:text-destructive shrink-0 rounded p-1 opacity-0 group-hover:opacity-100"
        title="Move to trash"
        aria-label={`Move ${table.name} to trash`}
        onClick={(e) => {
          e.stopPropagation()
          onTrash()
        }}
      >
        <Trash2 className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}

function TrashListItem({
  table,
  selected,
  onSelect,
  onRestore,
  onDelete,
}: {
  table: CatalogTable
  selected: boolean
  onSelect: () => void
  onRestore: () => void
  onDelete: () => void
}) {
  const label = displayTableName(table)
  return (
    <div
      className={cn(
        'group hover:bg-muted flex items-center gap-1 rounded px-1',
        selected && 'bg-muted font-medium'
      )}
    >
      <button
        type="button"
        className="text-muted-foreground min-w-0 flex-1 truncate px-1 py-1 text-left text-sm"
        onClick={onSelect}
      >
        {label}
      </button>
      <button
        type="button"
        className="text-muted-foreground hover:bg-background hover:text-foreground shrink-0 rounded p-1 opacity-0 group-hover:opacity-100"
        title="Restore"
        aria-label={`Restore ${label}`}
        onClick={(e) => {
          e.stopPropagation()
          onRestore()
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        className="text-muted-foreground hover:bg-background hover:text-destructive shrink-0 rounded p-1 opacity-0 group-hover:opacity-100"
        title="Delete permanently"
        aria-label={`Delete ${label} permanently`}
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
      >
        <Trash2 className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}
