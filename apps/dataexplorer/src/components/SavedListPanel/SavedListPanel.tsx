import { Button, cn, useConfirm } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { OpenInNewTabHint } from '~/components/OpenInNewTabHint'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'

export type SavedListClearConfirm = {
  title: string
  description: string
  confirmText: string
  cancelText: string
}

/**
 * Shared chrome for History / Favourites panels (HTTP Client + Method Executor).
 * Bordered header with icon, title, count, optional extras, clear, and a scrollable list.
 */
export function SavedListPanel({
  icon: Icon,
  title,
  titleId,
  count,
  countMax,
  headerExtra,
  clearLabel,
  clearDisabled,
  onClear,
  clearConfirm,
  emptyTitle,
  emptyDescription,
  onClose,
  children,
  className,
  modClickHintKey,
}: {
  icon: LucideIcon
  title: string
  titleId?: string
  count?: number
  countMax?: number
  headerExtra?: ReactNode
  clearLabel: string
  clearDisabled?: boolean
  onClear: () => void
  clearConfirm: SavedListClearConfirm
  emptyTitle: string
  emptyDescription: string
  onClose: () => void
  children: ReactNode
  className?: string
  /** Override footer mod-click hint (e.g. Method Executor background + HTTP Client). */
  modClickHintKey?: string
}) {
  const { t } = useTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const mobile = isMobileShell()
  const isEmpty = (count ?? 0) === 0

  const handleClearAll = async () => {
    const ok = await confirm({
      title: clearConfirm.title,
      description: <span>{clearConfirm.description}</span>,
      confirmText: clearConfirm.confirmText,
      cancelText: clearConfirm.cancelText,
      variant: 'destructive',
    })
    if (!ok) return
    onClear()
    onClose()
  }

  return (
    <div
      className={cn(
        'border-border/70 bg-muted/10 overflow-hidden shadow-xs',
        mobile ? 'flex h-full min-h-0 flex-col border-0' : 'rounded-md border',
        className
      )}
    >
      <ConfirmDialog />
      <div
        className={cn(
          'border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1',
          mobile && 'shrink-0 flex-col items-stretch gap-2 px-3 py-2'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Icon className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
            <p id={titleId} className={cn('text-xs font-medium', mobile && 'text-sm')}>
              {title}
            </p>
            {count != null && count > 0 ? (
              <span className="bg-background/80 text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                {count}
                {countMax != null ? (
                  <span className="text-muted-foreground/60">/{countMax}</span>
                ) : null}
              </span>
            ) : null}
          </div>
          {mobile ? (
            <Button
              variant="ghost"
              className="h-9 shrink-0 px-3 text-sm"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X className="mr-1 h-4 w-4" />
              {t('common.close')}
            </Button>
          ) : null}
        </div>
        <div className={cn('flex shrink-0 items-center gap-1', mobile && 'justify-between')}>
          {headerExtra}
          <Button
            variant="ghost"
            size="sm"
            className={cn('text-muted-foreground h-6 px-2 text-[11px]', mobile && 'h-9 text-xs')}
            onClick={() => void handleClearAll()}
            disabled={clearDisabled ?? isEmpty}
          >
            {clearLabel}
          </Button>
        </div>
      </div>

      {isEmpty ? (
        <div className="p-2">
          <EmptyPanel
            icon={Icon}
            badgeTone="muted"
            title={emptyTitle}
            description={emptyDescription}
            ghost="rows"
            bordered
            size="sm"
          />
        </div>
      ) : (
        <>
          <div
            className={cn(
              'bg-background/40 overflow-y-auto overscroll-contain',
              mobile ? 'min-h-0 flex-1' : 'max-h-56'
            )}
          >
            {children}
          </div>
          <OpenInNewTabHint
            className="border-border/50 bg-muted/15 border-t px-2 py-1"
            labelKey={modClickHintKey}
          />
        </>
      )}
    </div>
  )
}
