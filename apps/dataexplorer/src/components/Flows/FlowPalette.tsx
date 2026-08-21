import { TooltipProvider } from '@4d/ui'
import { ListTree, Plus } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowEdge, FlowNode, FlowNodeType } from '~/lib/flows/types'
import { FlowOutline } from './FlowOutline'
import { FlowPaletteAdd } from './FlowPaletteAdd'

export function FlowPalette({
  onAdd,
  nodes = [],
  edges = [],
  selectedNodeId = null,
  onSelectNode,
  onDeleteNodes,
}: {
  onAdd: (type: FlowNodeType) => void
  nodes?: FlowNode[]
  edges?: FlowEdge[]
  selectedNodeId?: string | null
  onSelectNode?: (nodeId: string) => void
  onDeleteNodes?: (nodeIds: string[]) => void
}) {
  const { t } = useTranslation()

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden sm:flex-row">
        <section
          className="flex max-h-40 min-h-0 w-full shrink-0 flex-col border-border/60 border-b sm:max-h-none sm:w-64 sm:border-r sm:border-b-0"
          aria-label={t('flows.outline')}
        >
          <div className="flex h-8 shrink-0 items-center gap-1.5 border-border/50 border-b px-2">
            <ListTree className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            <h2 className="font-medium text-xs">{t('flows.outline')}</h2>
          </div>
          <FlowOutline
            nodes={nodes}
            edges={edges}
            selectedNodeId={selectedNodeId}
            onSelect={(id) => onSelectNode?.(id)}
            onDeleteNodes={onDeleteNodes}
          />
        </section>

        <section
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          aria-label={t('flows.paletteAdd')}
        >
          <div className="flex h-8 shrink-0 items-center gap-1.5 border-border/50 border-b px-2">
            <Plus className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            <h2 className="font-medium text-xs">{t('flows.paletteAdd')}</h2>
          </div>
          <FlowPaletteAdd onAdd={onAdd} />
        </section>
      </div>
    </TooltipProvider>
  )
}
