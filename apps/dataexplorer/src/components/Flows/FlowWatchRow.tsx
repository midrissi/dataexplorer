import { Button, cn, Input } from '@4d/ui'
import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ObjectTree } from '~/components/Console/ObjectTree'
import { useTranslation } from '~/i18n'
import type { FlowWatchExpression } from '~/lib/flows/ui-state'
import { isMobileShell } from '~/lib/platform'

const CONSOLE_TEXT = 'font-mono text-[11px] leading-tight'
const WATCH_EXPR_H = 'h-5'

export type FlowWatchValue =
  | { status: 'idle' }
  | { status: 'ok'; value: unknown }
  | { status: 'error'; message: string }

export function FlowWatchRow({
  watch,
  value,
  onChange,
  onRemove,
}: {
  watch: FlowWatchExpression
  value: FlowWatchValue
  onChange: (expression: string) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [editing, setEditing] = useState(!watch.expression.trim())
  const [draft, setDraft] = useState(watch.expression)

  useEffect(() => {
    if (!editing) setDraft(watch.expression)
  }, [watch.expression, editing])

  const commit = () => {
    const next = draft.trim()
    if (!next) {
      onRemove()
      return
    }
    onChange(next)
    setEditing(false)
  }

  return (
    <li
      className={cn(
        'group flex items-start gap-1 border-border/40 border-b px-1.5 last:border-b-0',
        mobile ? 'gap-1.5 py-1.5' : 'py-0.5'
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex shrink-0 items-center justify-center rounded-sm bg-emerald-500/15 font-semibold text-[10px] text-emerald-700 leading-none dark:text-emerald-400',
          mobile ? 'h-5 w-5' : 'h-3.5 w-3.5'
        )}
        aria-hidden
      >
        ›
      </span>
      <div className="min-w-0 flex-1">
        <div className={cn(mobile ? 'min-h-9 w-full' : cn(WATCH_EXPR_H, 'w-full'))}>
          {editing ? (
            mobile ? (
              <Input
                className="h-9 font-mono text-xs"
                value={draft}
                placeholder={t('flows.watchPlaceholder')}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commit()
                  }
                  if (e.key === 'Escape') {
                    if (!watch.expression.trim()) onRemove()
                    else {
                      setDraft(watch.expression)
                      setEditing(false)
                    }
                  }
                }}
              />
            ) : (
              <input
                className={cn(
                  WATCH_EXPR_H,
                  CONSOLE_TEXT,
                  'box-border w-full rounded-sm border border-border/70 bg-background px-1 leading-none outline-none focus-visible:ring-1 focus-visible:ring-ring'
                )}
                value={draft}
                placeholder={t('flows.watchPlaceholder')}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commit()
                  }
                  if (e.key === 'Escape') {
                    if (!watch.expression.trim()) onRemove()
                    else {
                      setDraft(watch.expression)
                      setEditing(false)
                    }
                  }
                }}
              />
            )
          ) : (
            <button
              type="button"
              className={cn(
                CONSOLE_TEXT,
                'box-border flex w-full items-center truncate rounded-sm border border-transparent px-1 text-left text-foreground leading-none hover:text-primary',
                mobile ? 'min-h-9 text-xs' : WATCH_EXPR_H
              )}
              onClick={() => setEditing(true)}
              title={watch.expression}
            >
              {watch.expression}
            </button>
          )}
        </div>
        <div className={cn('min-w-0 overflow-x-auto pl-1', CONSOLE_TEXT, mobile && 'text-xs')}>
          {value.status === 'idle' ? (
            <span className="text-muted-foreground">{t('flows.watchEmpty')}</span>
          ) : null}
          {value.status === 'error' ? (
            <span className="text-destructive">{value.message}</span>
          ) : null}
          {value.status === 'ok' ? (
            <ObjectTree value={value.value} defaultOpen={false} gutter={false} />
          ) : null}
        </div>
      </div>
      <div
        className={cn(
          'flex shrink-0 items-center gap-0',
          mobile
            ? 'h-9 opacity-100'
            : 'h-5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100'
        )}
      >
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className={mobile ? 'h-8 w-8 p-0' : 'h-5 w-5 p-0'}
          aria-label={t('flows.watchEdit')}
          onClick={() => setEditing(true)}
        >
          <Pencil className={mobile ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className={cn(
            'text-destructive hover:text-destructive',
            mobile ? 'h-8 w-8 p-0' : 'h-5 w-5 p-0'
          )}
          aria-label={t('flows.watchRemove')}
          onClick={onRemove}
        >
          <Trash2 className={mobile ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
        </Button>
      </div>
    </li>
  )
}
