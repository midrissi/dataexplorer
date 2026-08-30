import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowDown,
  ArrowUp,
  Check,
  CircleAlert,
  Copy,
  GripVertical,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import { HTTP_VERBS, type HttpHandler, validateHandler } from './document'
import { HttpHandlersEditForm } from './edit-form'
import {
  HTTP_HANDLERS_ACTIONS,
  HTTP_HANDLERS_GRID,
  HTTP_HANDLERS_INDEX,
  HTTP_HANDLERS_REGEX_SLOT,
  HTTP_HANDLERS_ROW,
  HTTP_HANDLERS_TEXT,
  HTTP_HANDLERS_VERBS,
} from './layout'
import { HttpRegexFlag } from './regex-flag'
import { HttpVerbBadge, verbAccentClass } from './verb-badge'

type Props = {
  handler: HttpHandler
  draft: HttpHandler | null
  index: number
  total: number
  isEditing: boolean
  classMissing: boolean
  methodMissing: boolean
  classOptions: string[]
  methods: string[]
  actionsLocked: boolean
  onStartEdit: () => void
  onConfirm: () => void
  onCancel: () => void
  onSetDraft: (next: HttpHandler) => void
  onMove: (delta: number) => void
  onDuplicate: () => void
  onRemove: () => void
  t: (key: string, params?: Record<string, string>) => string
}

export function HttpHandlersRow({
  handler,
  draft,
  index,
  total,
  isEditing,
  classMissing,
  methodMissing,
  classOptions,
  methods,
  actionsLocked,
  onStartEdit,
  onConfirm,
  onCancel,
  onSetDraft,
  onMove,
  onDuplicate,
  onRemove,
  t,
}: Props) {
  const incomplete = Boolean(validateHandler(handler))
  const accentSource = isEditing && draft ? draft.verbs[0] : handler.verbs[0]
  const accent = verbAccentClass(accentSource)
  const pattern = handler.asRegex ? handler.regexPattern : handler.pattern
  const editError = isEditing && draft ? validateHandler(draft) : null
  const editErrorMessage =
    editError === 'required'
      ? t('http.required')
      : editError === 'trailingSlash'
        ? t('http.patternTrailingSlash')
        : null
  const warnMessage = classMissing
    ? t('http.missingClass')
    : methodMissing
      ? t('http.missingMethod')
      : incomplete
        ? t('http.incomplete')
        : null

  const dragDisabled = actionsLocked || isEditing
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: handler.id,
    disabled: dragDisabled,
  })
  const style = {
    transform: CSS.Transform.toString(transform ? { ...transform, x: 0 } : null),
    transition,
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative border-border/50 border-b last:border-b-0',
        'transition-colors duration-150',
        isEditing ? 'bg-primary/5' : 'hover:bg-muted/25',
        isDragging && 'z-10 bg-muted/80 opacity-90 shadow-sm'
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full transition-opacity',
          accent,
          isEditing ? 'opacity-100' : 'opacity-50 group-hover:opacity-100'
        )}
      />

      <div className={HTTP_HANDLERS_ROW}>
        <div className={HTTP_HANDLERS_INDEX}>
          <button
            type="button"
            className={cn(
              'inline-flex size-3.5 shrink-0 touch-none items-center justify-center rounded-sm text-muted-foreground/50',
              dragDisabled
                ? 'cursor-default opacity-30'
                : 'cursor-grab hover:bg-muted hover:text-muted-foreground active:cursor-grabbing'
            )}
            aria-label={t('http.dragToReorder')}
            title={t('http.dragToReorder')}
            disabled={dragDisabled}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-3" aria-hidden />
          </button>
          <span className="inline-flex h-3.5 min-w-3.5 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/80 px-0.5 font-mono text-[10px] text-muted-foreground tabular-nums leading-none">
            {index + 1}
          </span>
        </div>

        {isEditing && draft ? (
          <HttpHandlersEditForm
            draft={draft}
            setDraft={onSetDraft}
            classOptions={classOptions}
            methods={methods}
            onConfirm={onConfirm}
            onCancel={onCancel}
            t={t}
          />
        ) : (
          // biome-ignore lint/a11y/noStaticElementInteractions: double-click opens edit mode
          <div
            className={cn(HTTP_HANDLERS_GRID, 'select-none')}
            onDoubleClick={(event) => {
              if (actionsLocked) return
              event.preventDefault()
              window.getSelection()?.removeAllRanges()
              onStartEdit()
            }}
          >
            <TooltipProvider delayDuration={200}>
              <div className="relative flex h-8 min-w-0 items-center overflow-hidden">
                <p
                  className={cn(
                    HTTP_HANDLERS_TEXT,
                    incomplete ? 'text-muted-foreground' : 'text-foreground/90'
                  )}
                  title={`${handler.class}.${handler.method}`}
                >
                  <span className={classMissing ? 'text-amber-700 dark:text-amber-400' : undefined}>
                    {handler.class || '—'}
                  </span>
                  <span className="text-muted-foreground/60">.</span>
                  <span
                    className={methodMissing ? 'text-amber-700 dark:text-amber-400' : undefined}
                  >
                    {handler.method || '—'}
                  </span>
                </p>
                {warnMessage ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="absolute top-1/2 right-0 inline-flex size-3.5 -translate-y-1/2 items-center justify-center text-amber-600 dark:text-amber-400"
                        aria-label={warnMessage}
                      >
                        <CircleAlert className="size-3" aria-hidden />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs text-xs">
                      {warnMessage}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
              </div>

              <div className="flex h-8 min-w-0 items-center gap-1.5 overflow-hidden">
                <span
                  className={cn(HTTP_HANDLERS_TEXT, 'flex-1 text-foreground/85')}
                  title={pattern || undefined}
                >
                  {pattern || '—'}
                </span>
                <div className={HTTP_HANDLERS_REGEX_SLOT}>
                  <HttpRegexFlag
                    active={handler.asRegex}
                    reserved={!handler.asRegex}
                    label={t('http.regex')}
                  />
                </div>
              </div>

              <div className={HTTP_HANDLERS_VERBS}>
                {HTTP_VERBS.map((verb) => (
                  <HttpVerbBadge key={verb} verb={verb} active={handler.verbs.includes(verb)} />
                ))}
              </div>
            </TooltipProvider>
          </div>
        )}

        <div className={HTTP_HANDLERS_ACTIONS}>
          {isEditing ? (
            <div className="flex items-center rounded-sm bg-muted/95 p-px shadow-sm ring-1 ring-border/50">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-5 text-muted-foreground hover:text-foreground"
                aria-label={t('common.cancel')}
                title={t('common.cancel')}
                onClick={onCancel}
              >
                <X className="size-3" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-5 text-muted-foreground hover:text-emerald-600 disabled:opacity-40 dark:hover:text-emerald-400"
                aria-label={t('common.save')}
                title={editErrorMessage ?? t('common.save')}
                onClick={onConfirm}
                disabled={Boolean(editError)}
              >
                <Check className="size-3" aria-hidden />
              </Button>
            </div>
          ) : (
            <div className="pointer-events-none flex items-center opacity-0 transition-opacity focus-within:pointer-events-auto focus-within:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
              <div className="flex items-center rounded-sm bg-muted/95 p-px shadow-sm ring-1 ring-border/50">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 text-muted-foreground"
                  aria-label={t('common.moveUp')}
                  title={t('common.moveUp')}
                  onClick={() => onMove(-1)}
                  disabled={index === 0 || actionsLocked}
                >
                  <ArrowUp className="size-3" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 text-muted-foreground"
                  aria-label={t('common.moveDown')}
                  title={t('common.moveDown')}
                  onClick={() => onMove(1)}
                  disabled={index === total - 1 || actionsLocked}
                >
                  <ArrowDown className="size-3" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 text-muted-foreground"
                  aria-label={t('common.edit')}
                  title={t('common.edit')}
                  onClick={onStartEdit}
                  disabled={actionsLocked}
                >
                  <Pencil className="size-3" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 text-muted-foreground"
                  aria-label={t('common.duplicate')}
                  title={t('common.duplicate')}
                  onClick={onDuplicate}
                  disabled={actionsLocked}
                >
                  <Copy className="size-3" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-5 text-muted-foreground hover:text-destructive"
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                  onClick={onRemove}
                >
                  <Trash2 className="size-3" aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
