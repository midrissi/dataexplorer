import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation, useSyncedEditorViewState } from '@4d/ide-host'
import { Button, cn } from '@4d/ui'
import { Plus, Route } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogCacheSnapshot } from './catalog-cache'
import { CatalogStatusBar } from './catalog-status-bar'
import {
  createEmptyHandler,
  type HttpHandler,
  parseHttpHandlers,
  serializeHttpHandlers,
  validateHandler,
} from './http-handlers-document'
import {
  HTTP_HANDLERS_ACTIONS,
  HTTP_HANDLERS_GRID,
  HTTP_HANDLERS_ROW,
} from './http-handlers-layout'
import { HttpHandlersRow } from './http-handlers-row'
import { EXT_ID } from './manifest'
import type { ProjectCatalog } from './project-catalog'

type Props = EditorPaneProps & {
  catalog: ProjectCatalog
  catalogSnapshot: CatalogCacheSnapshot
  reloadCatalog: () => void
}

interface HttpHandlersViewState {
  editingId?: string | null
  selectedId?: string | null
}

export function HttpHandlersEditorPane({
  document,
  onChange,
  catalog,
  catalogSnapshot,
  reloadCatalog,
  viewState,
  onViewStateChange,
  history,
}: Props) {
  const t = useExtensionTranslation(EXT_ID)
  const saved = viewState as HttpHandlersViewState | undefined
  const parsed = useMemo(() => parseHttpHandlers(document.content), [document.content])
  const [handlers, setHandlers] = useState<HttpHandler[]>(() => (parsed.ok ? parsed.handlers : []))
  const [editingId, setEditingId] = useState<string | null>(() => saved?.editingId ?? null)
  const [draft, setDraft] = useState<HttpHandler | null>(null)
  const editingIdRef = useRef(editingId)
  editingIdRef.current = editingId
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  useSyncedEditorViewState<HttpHandlersViewState>(history, viewState, (state) => {
    const nextEditing = state?.editingId ?? null
    setEditingId(nextEditing)
    if (!nextEditing) {
      setDraft(null)
      return
    }
    const handler = handlersRef.current.find((h) => h.id === nextEditing)
    setDraft(handler ? { ...handler, verbs: [...handler.verbs] } : null)
  })

  const onViewStateChangeRef = useRef(onViewStateChange)
  onViewStateChangeRef.current = onViewStateChange

  // Undo/redo must win over an in-progress draft — always rehydrate from document.
  useEffect(() => {
    if (!parsed.ok) return
    setHandlers(parsed.handlers)
    const currentEditing = editingIdRef.current
    if (!currentEditing) return
    const handler = parsed.handlers.find((h) => h.id === currentEditing)
    if (handler) {
      setDraft({ ...handler, verbs: [...handler.verbs] })
      return
    }
    setEditingId(null)
    setDraft(null)
    onViewStateChangeRef.current?.({
      editingId: null,
      selectedId: null,
    } satisfies HttpHandlersViewState)
  }, [parsed])

  const persistViewState = useCallback(
    (patch: Partial<HttpHandlersViewState>) => {
      onViewStateChange?.({
        editingId: patch.editingId !== undefined ? patch.editingId : editingIdRef.current,
        selectedId: patch.selectedId,
      } satisfies HttpHandlersViewState)
    },
    [onViewStateChange]
  )

  const persist = (next: HttpHandler[]) => {
    setHandlers(next)
    persistViewState({})
    onChange(serializeHttpHandlers(next))
  }

  // Cmd+Z cancels an unconfirmed new-row draft (nothing in the document history yet).
  useEffect(() => {
    if (!editingId || !draft || !parsed.ok) return
    const isNew = !parsed.handlers.some((h) => h.id === editingId)
    if (!isNew) return
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== 'z' || event.shiftKey) return
      event.preventDefault()
      event.stopPropagation()
      setEditingId(null)
      setDraft(null)
      persistViewState({ editingId: null })
      setHandlers((prev) => prev.filter((h) => h.id !== editingId))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [editingId, draft, parsed, persistViewState])

  if (!parsed.ok) {
    return (
      <div className="flex h-full flex-col gap-3 p-4">
        <div
          className="rounded-md border border-destructive/35 bg-destructive/5 px-3 py-2.5 text-[11px] text-destructive"
          role="alert"
        >
          {t('common.invalidJson')}: {parsed.error}
        </div>
      </div>
    )
  }

  const startEdit = (handler: HttpHandler) => {
    setEditingId(handler.id)
    setDraft({ ...handler, verbs: [...handler.verbs] })
    persistViewState({ editingId: handler.id, selectedId: handler.id })
  }

  const cancelEdit = () => {
    // Discarding an unsaved new row: if it isn't in the persisted document yet, drop it.
    const id = editingId
    setEditingId(null)
    setDraft(null)
    persistViewState({ editingId: null })
    if (id && !parsed.handlers.some((h) => h.id === id)) {
      setHandlers((prev) => prev.filter((h) => h.id !== id))
    }
  }

  const confirmEdit = () => {
    if (!draft) return
    if (validateHandler(draft)) return
    const next = handlers.some((h) => h.id === draft.id)
      ? handlers.map((h) => (h.id === draft.id ? draft : h))
      : [...handlers, draft]
    persist(next)
    setEditingId(null)
    setDraft(null)
    persistViewState({ editingId: null, selectedId: draft.id })
  }

  const addHandler = () => {
    if (editingId) return
    const handler = createEmptyHandler()
    setHandlers([...handlers, handler])
    startEdit(handler)
  }

  const removeHandler = (id: string) => {
    persist(handlers.filter((h) => h.id !== id))
    if (editingId === id) {
      setEditingId(null)
      setDraft(null)
      persistViewState({ editingId: null })
    }
  }

  const duplicateHandler = (handler: HttpHandler) => {
    if (editingId) return
    const copy = { ...handler, id: createEmptyHandler().id, verbs: [...handler.verbs] }
    persist([...handlers, copy])
  }

  const move = (index: number, delta: number) => {
    if (editingId) return
    const target = index + delta
    if (target < 0 || target >= handlers.length) return
    const next = [...handlers]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    persist(next)
  }

  const singletonNames = catalog.singletons.map((c) => c.name)
  const classOptions =
    singletonNames.length > 0 ? singletonNames : catalog.classes.map((c) => c.name)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <CatalogStatusBar snapshot={catalogSnapshot} onReload={reloadCatalog} t={t} />

      <header className="flex shrink-0 items-center gap-2 border-border/60 border-b bg-muted/25 px-2.5 py-1.5">
        <Route className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <h2 className="min-w-0 truncate font-medium text-xs">{t('http.title')}</h2>
        {handlers.length > 0 ? (
          <span className="inline-flex h-3.5 shrink-0 items-center rounded-full border border-border/60 bg-background/80 px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums leading-none">
            {handlers.length}
          </span>
        ) : null}
        <p className="hidden min-w-0 flex-1 truncate text-[11px] text-muted-foreground sm:block">
          {t('http.hint')}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="ml-auto h-7 shrink-0 gap-1 px-2 text-[11px]"
          onClick={addHandler}
          disabled={Boolean(editingId)}
        >
          <Plus className="size-3.5" aria-hidden />
          {t('http.add')}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto bg-background/60 p-3">
        {handlers.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-border/60 border-dashed bg-muted/10 px-4 py-10 text-center">
            <div className="flex size-9 items-center justify-center rounded-full border border-border/50 bg-background/80">
              <Route className="size-4 text-muted-foreground" aria-hidden />
            </div>
            <p className="font-medium text-foreground/85 text-xs">{t('http.emptyTitle')}</p>
            <p className="max-w-[18rem] text-[11px] text-muted-foreground leading-relaxed">
              {t('http.emptyDescription')}
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-1 h-7 gap-1 text-[11px]"
              onClick={addHandler}
            >
              <Plus className="size-3.5" aria-hidden />
              {t('http.add')}
            </Button>
          </div>
        ) : (
          <section className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
            <div
              className={cn(
                HTTP_HANDLERS_ROW,
                'h-8 border-border/60 border-b bg-muted/25 text-[10px] text-muted-foreground'
              )}
            >
              <span className="w-5 shrink-0 text-center font-medium tracking-wide">#</span>
              <div className={HTTP_HANDLERS_GRID}>
                <span className="font-medium tracking-wide">{t('http.handler')}</span>
                <span className="font-medium tracking-wide">{t('http.pattern')}</span>
                <span className="font-medium tracking-wide">{t('http.verbs')}</span>
              </div>
              <span className={HTTP_HANDLERS_ACTIONS} aria-hidden />
            </div>

            <ul className="bg-background/40">
              {handlers.map((handler, index) => {
                const isEditing = editingId === handler.id && Boolean(draft)
                const activeClass = isEditing && draft ? draft.class : handler.class
                const activeMethod = isEditing && draft ? draft.method : handler.method
                const classInfo =
                  catalog.singletons.find((c) => c.name === activeClass) ??
                  catalog.classes.find((c) => c.name === activeClass)
                const classMissing = Boolean(activeClass) && !classInfo
                const methodMissing =
                  Boolean(activeMethod) &&
                  Boolean(classInfo) &&
                  !(classInfo?.methods.some((m) => m.name === activeMethod) ?? false)

                return (
                  <HttpHandlersRow
                    key={handler.id}
                    handler={handler}
                    draft={isEditing ? draft : null}
                    index={index}
                    total={handlers.length}
                    isEditing={isEditing}
                    classMissing={classMissing}
                    methodMissing={methodMissing}
                    classOptions={classOptions}
                    methods={classInfo?.methods.map((m) => m.name) ?? []}
                    actionsLocked={Boolean(editingId)}
                    onStartEdit={() => startEdit(handler)}
                    onConfirm={confirmEdit}
                    onCancel={cancelEdit}
                    onSetDraft={setDraft}
                    onMove={(delta) => move(index, delta)}
                    onDuplicate={() => duplicateHandler(handler)}
                    onRemove={() => removeHandler(handler.id)}
                    t={t}
                  />
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
