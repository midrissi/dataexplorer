import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'
import {
  Button,
  Checkbox,
  cn,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@4d/ui'
import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { CatalogCacheSnapshot } from './catalog-cache'
import { CatalogStatusBar } from './catalog-status-bar'
import {
  createEmptyHandler,
  type HttpHandler,
  type HttpVerb,
  HTTP_VERBS,
  parseHttpHandlers,
  serializeHttpHandlers,
  validateHandler,
} from './http-handlers-document'
import { EXT_ID } from './manifest'
import type { ProjectCatalog } from './project-catalog'

type Props = EditorPaneProps & {
  catalog: ProjectCatalog
  catalogSnapshot: CatalogCacheSnapshot
  reloadCatalog: () => void
}

export function HttpHandlersEditorPane({
  document,
  onChange,
  catalog,
  catalogSnapshot,
  reloadCatalog,
}: Props) {
  const t = useExtensionTranslation(EXT_ID)
  const parsed = useMemo(() => parseHttpHandlers(document.content), [document.content])
  const [handlers, setHandlers] = useState<HttpHandler[]>(() =>
    parsed.ok ? parsed.handlers : []
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<HttpHandler | null>(null)

  useEffect(() => {
    if (!parsed.ok) return
    if (editingId) return
    setHandlers(parsed.handlers)
  }, [parsed, editingId])

  const persist = (next: HttpHandler[]) => {
    setHandlers(next)
    onChange(serializeHttpHandlers(next))
  }

  if (!parsed.ok) {
    return (
      <div className="flex h-full flex-col gap-3 p-4">
        <p className="text-destructive text-sm" role="alert">
          {t('common.invalidJson')}: {parsed.error}
        </p>
      </div>
    )
  }

  const startEdit = (handler: HttpHandler) => {
    setEditingId(handler.id)
    setDraft({ ...handler, verbs: [...handler.verbs] })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
  }

  const confirmEdit = () => {
    if (!draft) return
    if (validateHandler(draft)) return
    persist(handlers.map((h) => (h.id === draft.id ? draft : h)))
    cancelEdit()
  }

  const addHandler = () => {
    if (editingId) return
    const handler = createEmptyHandler()
    const next = [...handlers, handler]
    setHandlers(next)
    startEdit(handler)
  }

  const removeHandler = (id: string) => {
    persist(handlers.filter((h) => h.id !== id))
    if (editingId === id) cancelEdit()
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
  const classOptions = singletonNames.length > 0 ? singletonNames : catalog.classes.map((c) => c.name)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <CatalogStatusBar snapshot={catalogSnapshot} onReload={reloadCatalog} t={t} />
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-border border-b px-3 py-2">
        <h2 className="font-medium text-sm">{t('http.title')}</h2>
        <p className="text-muted-foreground text-xs">{t('http.hint')}</p>
        <div className="ml-auto flex items-center gap-1.5">
          <Button type="button" size="sm" onClick={addHandler} disabled={Boolean(editingId)}>
            <Plus className="size-3.5" />
            {t('http.add')}
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-3">
        {handlers.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('common.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {handlers.map((handler, index) => {
              const isEditing = editingId === handler.id && draft
              const classInfo =
                catalog.singletons.find((c) => c.name === (isEditing ? draft.class : handler.class)) ??
                catalog.classes.find((c) => c.name === (isEditing ? draft.class : handler.class))
              return (
                <li
                  key={handler.id}
                  className={cn(
                    'rounded-md border border-border/70 bg-muted/10 p-2',
                    isEditing && 'border-primary/40 bg-primary/5'
                  )}
                >
                  {isEditing && draft ? (
                    <HandlerEditForm
                      draft={draft}
                      setDraft={setDraft}
                      classOptions={classOptions}
                      methods={classInfo?.methods.map((m) => m.name) ?? []}
                      onConfirm={confirmEdit}
                      onCancel={cancelEdit}
                      t={t}
                    />
                  ) : (
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="grid min-w-0 flex-1 gap-1 text-xs sm:grid-cols-4">
                        <div>
                          <span className="text-muted-foreground">{t('http.class')}: </span>
                          <span className="font-mono">{handler.class || '—'}</span>
                          {handler.class && !classInfo ? (
                            <span className="ml-1 text-amber-600 dark:text-amber-400">
                              ({t('http.missingClass')})
                            </span>
                          ) : null}
                        </div>
                        <div>
                          <span className="text-muted-foreground">{t('http.method')}: </span>
                          <span className="font-mono">{handler.method || '—'}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            {handler.asRegex ? t('http.regex') : t('http.pattern')}:{' '}
                          </span>
                          <span className="font-mono">
                            {handler.asRegex ? handler.regexPattern : handler.pattern || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">{t('http.verbs')}: </span>
                          <span className="font-mono">{handler.verbs.join(',') || '—'}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t('common.moveUp')}
                          onClick={() => move(index, -1)}
                          disabled={index === 0 || Boolean(editingId)}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t('common.moveDown')}
                          onClick={() => move(index, 1)}
                          disabled={index === handlers.length - 1 || Boolean(editingId)}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t('common.edit')}
                          onClick={() => startEdit(handler)}
                          disabled={Boolean(editingId)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t('common.duplicate')}
                          onClick={() => duplicateHandler(handler)}
                          disabled={Boolean(editingId)}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive"
                          aria-label={t('common.delete')}
                          onClick={() => removeHandler(handler.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function HandlerEditForm({
  draft,
  setDraft,
  classOptions,
  methods,
  onConfirm,
  onCancel,
  t,
}: {
  draft: HttpHandler
  setDraft: (next: HttpHandler) => void
  classOptions: string[]
  methods: string[]
  onConfirm: () => void
  onCancel: () => void
  t: (key: string, params?: Record<string, string>) => string
}) {
  const error = validateHandler(draft)
  const errorMessage =
    error === 'required'
      ? t('http.required')
      : error === 'trailingSlash'
        ? t('http.patternTrailingSlash')
        : null

  const toggleVerb = (verb: HttpVerb, checked: boolean) => {
    const verbs = checked
      ? [...new Set([...draft.verbs, verb])]
      : draft.verbs.filter((v) => v !== verb)
    setDraft({ ...draft, verbs })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{t('http.class')}</Label>
          {classOptions.length > 0 ? (
            <Select
              value={draft.class || undefined}
              onValueChange={(value) => setDraft({ ...draft, class: value, method: '' })}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('http.class')} />
              </SelectTrigger>
              <SelectContent>
                {classOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={draft.class}
              onChange={(e) => setDraft({ ...draft, class: e.target.value })}
            />
          )}
        </div>
        <div className="space-y-1.5">
          <Label>{t('http.method')}</Label>
          {methods.length > 0 ? (
            <Select
              value={draft.method || undefined}
              onValueChange={(value) => setDraft({ ...draft, method: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('http.method')} />
              </SelectTrigger>
              <SelectContent>
                {methods.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={draft.method}
              onChange={(e) => setDraft({ ...draft, method: e.target.value })}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1 space-y-1.5">
          <Label>{draft.asRegex ? t('http.regex') : t('http.pattern')}</Label>
          <Input
            value={draft.asRegex ? draft.regexPattern : draft.pattern}
            onChange={(e) =>
              setDraft(
                draft.asRegex
                  ? { ...draft, regexPattern: e.target.value }
                  : { ...draft, pattern: e.target.value }
              )
            }
          />
        </div>
        <div className="flex items-center gap-2 pb-1">
          <Switch
            checked={draft.asRegex}
            onCheckedChange={(checked) => setDraft({ ...draft, asRegex: checked })}
            id={`regex-${draft.id}`}
          />
          <Label htmlFor={`regex-${draft.id}`}>{t('http.regex')}</Label>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t('http.verbs')}</Label>
        <div className="flex flex-wrap gap-3">
          {HTTP_VERBS.map((verb) => (
            <div key={verb} className="flex items-center gap-1.5 text-xs">
              <Checkbox
                checked={draft.verbs.includes(verb)}
                onCheckedChange={(checked) => toggleVerb(verb, checked === true)}
                id={`verb-${draft.id}-${verb}`}
              />
              <Label htmlFor={`verb-${draft.id}-${verb}`}>{verb}</Label>
            </div>
          ))}
        </div>
      </div>

      {errorMessage ? (
        <p className="text-destructive text-xs" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button type="button" size="sm" onClick={onConfirm} disabled={Boolean(error)}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  )
}
