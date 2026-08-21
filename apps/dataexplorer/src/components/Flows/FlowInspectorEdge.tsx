import { Button, cn } from '@4d/ui'
import { ArrowRight, Cable, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { flowNodeTypeLabelKey } from '~/lib/flows/node-meta'
import type { FlowDocument, FlowEdge, FlowNode } from '~/lib/flows/types'
import { FlowInspectorField, FlowInspectorSection } from './FlowInspectorSection'

function nodeLabel(node: FlowNode | undefined, t: (key: string) => string): string {
  if (!node) return '—'
  const typeLabel = t(flowNodeTypeLabelKey(node.type))
  const name = node.data.name?.trim()
  return name && name !== typeLabel ? `${name} (${typeLabel})` : typeLabel
}

function portLabel(
  t: (key: string, params?: Record<string, string | number>) => string,
  handle: string | null | undefined,
  fallback: string
): string {
  if (!handle || handle === 'default') return fallback
  const key = `flows.ports.${handle}`
  const label = t(key)
  return label === key ? handle : label
}

export function FlowInspectorEdge({
  edge,
  document,
  onDelete,
  layout = 'rail',
}: {
  edge: FlowEdge
  document: FlowDocument
  onDelete: (edgeId: string) => void
  layout?: 'rail' | 'dock'
}) {
  const { t } = useTranslation()
  const isDock = layout === 'dock'
  const source = document.nodes.find((n) => n.id === edge.source)
  const target = document.nodes.find((n) => n.id === edge.target)
  const sourcePort = portLabel(t, edge.sourceHandle, t('flows.ports.stdout'))
  const targetPort = portLabel(t, edge.targetHandle, t('flows.ports.in'))

  const body = (
    <FlowInspectorSection
      icon={Cable}
      title={t('flows.edge')}
      badge={t('flows.connection')}
      className={isDock ? 'max-w-md' : undefined}
    >
      <div className="flex items-center gap-2 rounded bg-primary/10 px-2 py-1.5 text-primary">
        <Cable className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium text-[11px]">
          {t('flows.connection')}
        </span>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
          {nodeLabel(source, t)}
        </span>
        <ArrowRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-right font-medium text-foreground">
          {nodeLabel(target, t)}
        </span>
      </div>

      <FlowInspectorField label={t('flows.edgeId')}>
        <code className="block truncate rounded bg-muted/40 px-1.5 py-1 font-mono text-[11px]">
          {edge.id}
        </code>
      </FlowInspectorField>

      <div className="grid grid-cols-2 gap-2">
        <FlowInspectorField label={t('flows.edgeSource')}>
          <div className="space-y-0.5 leading-tight">
            <div className="truncate text-[11px]">{nodeLabel(source, t)}</div>
            <div className="truncate font-mono text-[10px] text-muted-foreground">
              {edge.source}
            </div>
          </div>
        </FlowInspectorField>
        <FlowInspectorField label={t('flows.edgeTarget')}>
          <div className="space-y-0.5 leading-tight">
            <div className="truncate text-[11px]">{nodeLabel(target, t)}</div>
            <div className="truncate font-mono text-[10px] text-muted-foreground">
              {edge.target}
            </div>
          </div>
        </FlowInspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <FlowInspectorField label={t('flows.edgeSourcePort')}>
          <code className="block truncate rounded bg-muted/40 px-1.5 py-1 font-mono text-[11px]">
            {sourcePort}
          </code>
        </FlowInspectorField>
        <FlowInspectorField label={t('flows.edgeTargetPort')}>
          <code className="block truncate rounded bg-muted/40 px-1.5 py-1 font-mono text-[11px]">
            {targetPort}
          </code>
        </FlowInspectorField>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 w-full justify-start px-1.5 text-[11px] text-destructive hover:bg-destructive/10"
        onClick={() => onDelete(edge.id)}
      >
        <Trash2 className="mr-1.5 h-3 w-3" />
        {t('flows.deleteEdge')}
      </Button>
    </FlowInspectorSection>
  )

  if (isDock) {
    return <div className="p-2">{body}</div>
  }

  return (
    <div className={cn('flex h-full min-h-0 w-72 shrink-0 flex-col border-l bg-muted/10')}>
      <div className="flex h-7 items-center gap-1.5 border-border/50 border-b bg-muted/20 px-2">
        <Cable className="h-3 w-3 text-muted-foreground" aria-hidden />
        <span className="font-medium text-[11px]">{t('flows.inspector')}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2">{body}</div>
    </div>
  )
}
