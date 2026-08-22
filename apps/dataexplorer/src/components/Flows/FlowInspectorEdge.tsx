import { Button, ClickToCopy, cn } from '@4d/ui'
import { ArrowDown, Cable, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowDocument, FlowEdge } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { FlowInspectorEdgeEndpoint } from './FlowInspectorEdgeEndpoint'
import { FlowInspectorField, FlowInspectorSection } from './FlowInspectorSection'
import { flowEdgePortId } from './flow-inspector-edge'

function translatedPort(
  t: (key: string) => string,
  handle: string | null | undefined,
  fallback: string
): string {
  const id = flowEdgePortId(handle, fallback)
  const key = `flows.ports.${id}`
  const label = t(key)
  return label === key ? id : label
}

export function FlowInspectorEdge({
  edge,
  document,
  onDelete,
  onSelectNode,
  layout = 'rail',
}: {
  edge: FlowEdge
  document: FlowDocument
  onDelete: (edgeId: string) => void
  onSelectNode?: (nodeId: string) => void
  layout?: 'rail' | 'dock'
}) {
  const { t } = useTranslation()
  const isDock = layout === 'dock'
  const mobile = isMobileShell()
  const source = document.nodes.find((n) => n.id === edge.source)
  const target = document.nodes.find((n) => n.id === edge.target)
  const sourcePort = translatedPort(t, edge.sourceHandle, 'stdout')
  const targetPort = translatedPort(t, edge.targetHandle, 'in')
  const missing = !source || !target

  const body = (
    <FlowInspectorSection
      icon={Cable}
      title={t('flows.edge')}
      badge={t('flows.connection')}
      className={isDock ? 'max-w-md' : undefined}
    >
      <div className="flex flex-col">
        <FlowInspectorEdgeEndpoint
          roleLabel={t('flows.edgeSource')}
          node={source}
          nodeId={edge.source}
          portId={flowEdgePortId(edge.sourceHandle, 'stdout')}
          portLabel={sourcePort}
          missingLabel={t('flows.edgeMissingNode')}
          viewBlockLabel={t('flows.edgeViewBlock')}
          onSelect={onSelectNode}
        />
        <div className="flex items-center gap-2 py-1 pl-3" aria-hidden>
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-primary/25 bg-primary/10">
            <ArrowDown className="h-3 w-3 text-primary" />
          </div>
          <div className="h-px flex-1 bg-border/60" />
        </div>
        <FlowInspectorEdgeEndpoint
          roleLabel={t('flows.edgeTarget')}
          node={target}
          nodeId={edge.target}
          portId={flowEdgePortId(edge.targetHandle, 'in')}
          portLabel={targetPort}
          missingLabel={t('flows.edgeMissingNode')}
          viewBlockLabel={t('flows.edgeViewBlock')}
          onSelect={onSelectNode}
        />
      </div>

      <p className="text-[10px] text-muted-foreground/90 leading-snug">{t('flows.edgeHint')}</p>

      {missing ? (
        <p className="text-[10px] text-warning leading-snug" role="status">
          {t('flows.edgeMissingNodeHint')}
        </p>
      ) : null}

      <FlowInspectorField label={t('flows.edgeId')}>
        <ClickToCopy
          as="code"
          value={edge.id}
          tooltipLabel={t('common.clickToCopy')}
          tooltipCopiedLabel={t('common.copied')}
          className="block w-full truncate rounded-md border border-border/50 bg-muted/40 px-2 py-1.5 text-left font-mono text-[11px] hover:bg-muted/70"
        >
          {edge.id}
        </ClickToCopy>
      </FlowInspectorField>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-full justify-start px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => onDelete(edge.id)}
      >
        <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        {t('flows.deleteEdge')}
      </Button>
    </FlowInspectorSection>
  )

  if (isDock) {
    return (
      <div
        className={cn(
          'p-2',
          mobile &&
            'h-full min-h-0 touch-pan-y overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]'
        )}
      >
        {body}
      </div>
    )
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
