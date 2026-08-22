import { cn } from '@4d/ui'
import { CircleOff } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { flowNodeTypeLabelKey, getFlowNodeAccent, getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNode } from '~/lib/flows/types'
import { flowEdgeEndpointTitle } from './flow-inspector-edge'

export function FlowInspectorEdgeEndpoint({
  roleLabel,
  node,
  nodeId,
  portId,
  portLabel,
  missingLabel,
  viewBlockLabel,
  onSelect,
}: {
  roleLabel: string
  node: FlowNode | undefined
  nodeId: string
  portId: string
  portLabel: string
  missingLabel: string
  viewBlockLabel: string
  onSelect?: (nodeId: string) => void
}) {
  const { t } = useTranslation()
  const isMissing = !node
  const typeLabel = node ? t(flowNodeTypeLabelKey(node.type)) : ''
  const title = node ? flowEdgeEndpointTitle(node.data.name, typeLabel) : missingLabel
  const Icon = node ? getFlowNodeIcon(node.type) : CircleOff
  const accent = node ? getFlowNodeAccent(node.type) : null
  const interactive = Boolean(onSelect && node)
  const isErrorPort = portId === 'error'

  const body = (
    <>
      {accent ? (
        <span className={cn('absolute inset-y-0 left-0 w-0.5', accent.bar)} aria-hidden />
      ) : null}
      <div className="flex items-start gap-2 px-2.5 py-2 pl-3">
        <Icon
          className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', isMissing ? 'text-warning' : 'opacity-90')}
          aria-hidden
        />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'truncate font-medium text-[11px]',
                isMissing ? 'text-warning' : 'text-foreground'
              )}
            >
              {title}
            </span>
            <span className="shrink-0 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
              {roleLabel}
            </span>
          </div>
          {node && typeLabel !== title ? (
            <div className="truncate text-[10px] text-muted-foreground">{typeLabel}</div>
          ) : null}
          <div className="mt-1 flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                'inline-flex max-w-full truncate rounded-sm border px-1 py-px font-mono text-[10px]',
                isErrorPort
                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                  : 'border-border/60 bg-background/80 text-muted-foreground'
              )}
            >
              {portLabel}
            </span>
            <span className="min-w-0 truncate font-mono text-[10px] text-muted-foreground/80">
              {nodeId}
            </span>
          </div>
        </div>
      </div>
    </>
  )

  const frame = cn(
    'relative w-full overflow-hidden rounded-md border text-left transition-colors duration-fast',
    isMissing ? 'border-warning/40 bg-warning/10' : 'border-border/70 bg-background/80 shadow-sm',
    interactive &&
      'cursor-pointer outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'
  )

  if (interactive) {
    return (
      <button
        type="button"
        className={frame}
        aria-label={`${viewBlockLabel}: ${title}`}
        onClick={() => onSelect?.(nodeId)}
      >
        {body}
      </button>
    )
  }

  return (
    <div className={frame} role={isMissing ? 'status' : undefined}>
      {body}
    </div>
  )
}
