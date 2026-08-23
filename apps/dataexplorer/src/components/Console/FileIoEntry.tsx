import { cn } from '@4d/ui'
import { ChevronRight, Loader2 } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from '~/i18n'
import {
  formatByteSize,
  formatConsoleTimestamp,
  networkMethodToneClass,
} from '~/lib/console-format'
import { isMobileShell } from '~/lib/platform'
import type { FileIoDetails } from '~/store/console'
import { CopyLineButton } from './CopyLineButton'
import { ObjectTree } from './ObjectTree'

function isPendingFile(details: FileIoDetails): boolean {
  return details.pending === true
}

function isFailedFile(details: FileIoDetails): boolean {
  return !details.pending && details.error !== undefined
}

function FileIoPath({ details }: { details: FileIoDetails }) {
  const folder = details.folder?.trim() || ''
  const rest = details.path.startsWith('/') ? details.path : `/${details.path}`
  const title = details.absolutePath ?? (folder ? `/${folder}${rest}` : details.path)

  if (!folder) {
    return (
      <span className="min-w-0 truncate px-0.5 font-mono text-[11px] text-foreground" title={title}>
        {details.path}
      </span>
    )
  }

  return (
    <span className="min-w-0 truncate px-0.5 font-mono text-[11px]" title={title}>
      <span className="text-muted-foreground">/</span>
      <span className="font-semibold text-teal-700 dark:text-teal-400">{folder}</span>
      <span className="text-foreground">{rest}</span>
    </span>
  )
}

export function FileIoEntry({
  details,
  open,
  timestamp,
  copyText,
}: {
  details: FileIoDetails
  open: boolean
  timestamp?: number
  copyText: string
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const rootRef = useRef<HTMLDivElement>(null)
  const pending = isPendingFile(details)
  const failed = isFailedFile(details)

  useLayoutEffect(() => {
    if (!open) return
    const el = rootRef.current
    if (!el) return

    const container = el.closest<HTMLElement>('[data-console-scroll]')
    if (!container) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }

    const elRect = el.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const overflowsBottom = elRect.bottom > containerRect.bottom - 4
    const overflowsTop = elRect.top < containerRect.top + 4
    if (!overflowsBottom && !overflowsTop) return

    const nextTop = container.scrollTop + (elRect.top - containerRect.top) - 4
    container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' })
  }, [open])

  const statusBadge = pending ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500/15 px-1.5 py-px font-semibold text-[10px] text-sky-700 dark:text-sky-300">
      <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
      {t('console.pending')}
    </span>
  ) : failed ? (
    <span className="shrink-0 rounded bg-destructive/15 px-1.5 py-px font-semibold text-[10px] text-destructive">
      ERR
    </span>
  ) : (
    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-px font-semibold text-[10px] text-emerald-700 dark:text-emerald-400">
      OK
    </span>
  )

  const accentClass = pending ? 'bg-sky-500/60' : failed ? 'bg-destructive' : 'bg-emerald-500/60'

  const copyButton = (
    <CopyLineButton
      text={copyText}
      revealGroup="entry"
      className={mobile ? 'opacity-100' : undefined}
    />
  )

  const durationAndSize = (
    <>
      {!pending ? (
        <span className="rounded bg-muted/80 px-1.5 py-px text-[10px] text-muted-foreground tabular-nums">
          {details.durationMs.toFixed(0)} ms
        </span>
      ) : null}
      {details.sizeBytes !== undefined ? (
        <span className="rounded bg-muted/80 px-1.5 py-px text-[10px] text-muted-foreground tabular-nums">
          {formatByteSize(details.sizeBytes)}
        </span>
      ) : null}
      {details.itemCount !== undefined ? (
        <span className="rounded bg-muted/80 px-1.5 py-px text-[10px] text-muted-foreground tabular-nums">
          {t('console.fileItemCount', { count: details.itemCount })}
        </span>
      ) : null}
      {copyButton}
    </>
  )

  return (
    <div ref={rootRef} className="group/file min-w-0 flex-1">
      {mobile ? (
        <div className="flex w-full min-w-0 gap-2">
          <div
            aria-hidden="true"
            className={cn('mt-1 h-8 w-0.5 shrink-0 rounded-full', accentClass)}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <ChevronRight
                className={cn(
                  'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
                  open && 'rotate-90'
                )}
              />
              <span
                className={cn(
                  'rounded px-1.5 py-px font-semibold text-[10px] uppercase tracking-wide',
                  networkMethodToneClass(details.method)
                )}
              >
                {details.method}
              </span>
              {statusBadge}
              <div className="min-w-0 flex-1">
                <FileIoPath details={details} />
              </div>
              {copyButton}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 pl-5 text-[10px] text-muted-foreground tabular-nums">
              {!pending ? <span>{details.durationMs.toFixed(0)} ms</span> : null}
              {details.sizeBytes !== undefined ? (
                <span>{formatByteSize(details.sizeBytes)}</span>
              ) : null}
              {timestamp !== undefined ? (
                <time dateTime={new Date(timestamp).toISOString()} className="ml-auto shrink-0">
                  {formatConsoleTimestamp(timestamp)}
                </time>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex w-full min-w-0 items-center gap-1.5">
          <div
            aria-hidden="true"
            className={cn('h-3.5 w-0.5 shrink-0 rounded-full', accentClass)}
          />
          <span className="flex shrink-0 items-center gap-1">
            <ChevronRight
              className={cn(
                'h-3 w-3 shrink-0 text-muted-foreground transition-transform duration-150',
                open && 'rotate-90'
              )}
            />
            <span
              className={cn(
                'rounded px-1.5 py-px font-semibold text-[10px] uppercase tracking-wide',
                networkMethodToneClass(details.method)
              )}
            >
              {details.method}
            </span>
          </span>
          {statusBadge}
          <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,max-content)_auto_minmax(0.5rem,1fr)] items-center gap-x-1">
            <FileIoPath details={details} />
            <div className="flex shrink-0 items-center gap-0.5">{durationAndSize}</div>
            <div aria-hidden="true" />
          </div>
        </div>
      )}

      {open ? (
        <div data-file-details="" className={cn('mt-1 space-y-2 pb-2', mobile ? 'pl-7' : 'pl-8')}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[11px]">
            <dt className="text-muted-foreground">{t('console.filePath')}</dt>
            <dd className="min-w-0 break-all font-mono">{details.absolutePath ?? details.path}</dd>
            {details.mime ? (
              <>
                <dt className="text-muted-foreground">{t('console.fileType')}</dt>
                <dd className="min-w-0 font-mono">{details.mime}</dd>
              </>
            ) : null}
          </dl>
          {details.error !== undefined ? (
            <div>
              <p className="mb-0.5 font-medium text-[10px] text-destructive uppercase tracking-wide">
                {t('console.errorDetails')}
              </p>
              <ObjectTree value={details.error} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
