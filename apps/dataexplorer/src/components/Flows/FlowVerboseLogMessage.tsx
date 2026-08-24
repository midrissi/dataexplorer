import { cn } from '@4d/ui'
import { ChevronRight, Loader2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { CopyLineButton } from '~/components/Console/CopyLineButton'
import { useScrollLogItemOnExpand } from '~/hooks/use-scroll-log-item-on-expand'
import { useTranslation } from '~/i18n'
import type { VerboseNodeLogPayload } from '~/lib/flows/verbose-log'
import { useFlowLogSelectNode } from './FlowLogSelectNodeContext'
import { FlowVerboseLogDetails } from './FlowVerboseLogDetails'

export function FlowVerboseLogMessage({
  nodeId,
  payload,
  copyText,
  isLast = false,
}: {
  nodeId: string | null
  payload: VerboseNodeLogPayload
  copyText?: string
  isLast?: boolean
}) {
  const { t } = useTranslation()
  const selectNode = useFlowLogSelectNode()
  const pending = payload.phase === 'running'
  const failed = payload.phase === 'error'
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const canInspect =
    payload.inputs !== undefined || payload.outputs !== undefined || payload.error !== undefined
  useScrollLogItemOnExpand(open && canInspect, rootRef, { isLast })
  const duration =
    typeof payload.durationMs === 'number' && Number.isFinite(payload.durationMs)
      ? t('flows.verboseDuration', { ms: Math.round(payload.durationMs) })
      : null

  const statusBadge = pending ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500/15 px-1.5 py-px font-semibold text-[10px] text-sky-700 dark:text-sky-300">
      <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
      {t('flows.verbosePending')}
    </span>
  ) : failed ? (
    <span className="shrink-0 rounded bg-destructive/15 px-1.5 py-px font-semibold text-[10px] text-destructive">
      {t('flows.verboseError')}
    </span>
  ) : payload.phase === 'cancelled' ? (
    <span className="shrink-0 rounded bg-muted px-1.5 py-px font-semibold text-[10px] text-muted-foreground">
      {t('flows.statusCancelled')}
    </span>
  ) : (
    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-px font-semibold text-[10px] text-emerald-700 dark:text-emerald-400">
      {t('flows.verboseDone')}
    </span>
  )

  const title = (
    <button
      type="button"
      className={cn(
        'min-w-0 truncate text-left font-medium text-foreground/90 text-xs hover:underline',
        nodeId && selectNode ? 'cursor-pointer' : 'cursor-default'
      )}
      title={nodeId ? t('flows.logSelectNode', { id: nodeId }) : payload.nodeName}
      onClick={(event) => {
        event.stopPropagation()
        if (nodeId) selectNode?.(nodeId)
      }}
    >
      {payload.nodeName}
    </button>
  )

  return (
    <div ref={rootRef} className="min-w-0 flex-1">
      <div className="grid min-h-4 min-w-0 grid-cols-[minmax(0,max-content)_auto_minmax(0.5rem,1fr)] items-center gap-x-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {canInspect ? (
            <button
              type="button"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-expanded={open}
              aria-label={open ? t('flows.verboseCollapse') : t('flows.verboseExpand')}
              onClick={() => setOpen((v) => !v)}
            >
              <ChevronRight className={cn('h-3 w-3 transition-transform', open && 'rotate-90')} />
            </button>
          ) : (
            <span className="w-4 shrink-0" aria-hidden />
          )}
          {statusBadge}
          {title}
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
            {payload.nodeType}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {duration ? (
            <span className="rounded bg-muted/80 px-1.5 py-px font-mono text-[10px] text-muted-foreground tabular-nums">
              {duration}
            </span>
          ) : null}
          {copyText ? <CopyLineButton text={copyText} /> : null}
        </div>
        <div aria-hidden="true" />
      </div>
      {open && canInspect ? (
        <FlowVerboseLogDetails
          inputs={payload.inputs}
          outputs={payload.outputs}
          error={payload.error}
        />
      ) : null}
    </div>
  )
}
