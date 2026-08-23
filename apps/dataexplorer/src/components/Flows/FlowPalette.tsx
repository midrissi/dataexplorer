import { cn, SegmentedControl, type SegmentedControlOption, TooltipProvider } from '@4d/ui'
import { ListTree, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from '~/i18n'
import type { FlowNodeFlagPatch } from '~/lib/flows/outline-node-flags'
import type { FlowEdge, FlowNode, FlowNodeType } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { FlowOutline } from './FlowOutline'
import { FlowPaletteAdd } from './FlowPaletteAdd'

type MobilePane = 'outline' | 'add'

export function FlowPalette({
  onAdd,
  nodes = [],
  edges = [],
  selectedNodeId = null,
  onSelectNode,
  onDeleteNodes,
  onPatchNodeFlags,
  onEnableNodes,
}: {
  onAdd: (type: FlowNodeType) => void
  nodes?: FlowNode[]
  edges?: FlowEdge[]
  selectedNodeId?: string | null
  onSelectNode?: (nodeId: string) => void
  onDeleteNodes?: (nodeIds: string[]) => void
  onPatchNodeFlags?: (nodeId: string, patch: FlowNodeFlagPatch) => void
  onEnableNodes?: (nodeIds: string[]) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [pane, setPane] = useState<MobilePane>('add')

  const paneOptions = useMemo(
    (): SegmentedControlOption<MobilePane>[] => [
      {
        value: 'outline',
        icon: ListTree,
        ariaLabel: t('flows.outline'),
        label: (
          <>
            {t('flows.outline')}
            <span className="ml-1 font-mono text-[10px] tabular-nums opacity-70">
              {nodes.length}
            </span>
          </>
        ),
      },
      {
        value: 'add',
        icon: Plus,
        label: t('flows.paletteAdd'),
      },
    ],
    [nodes.length, t]
  )

  const outline = (
    <FlowOutline
      nodes={nodes}
      edges={edges}
      selectedNodeId={selectedNodeId}
      onSelect={(id) => onSelectNode?.(id)}
      onDeleteNodes={onDeleteNodes}
      onPatchNodeFlags={onPatchNodeFlags}
      onEnableNodes={onEnableNodes}
    />
  )
  const add = <FlowPaletteAdd onAdd={onAdd} />

  return (
    <TooltipProvider delayDuration={250}>
      {mobile ? (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
          <div className="shrink-0 border-border/60 border-b px-2 py-1.5">
            <SegmentedControl
              value={pane}
              options={paneOptions}
              onValueChange={setPane}
              fullWidth
              size="md"
              aria-label={t('flows.palette')}
            />
          </div>
          <section
            className={cn(
              'flex min-h-0 flex-1 flex-col overflow-hidden',
              pane !== 'outline' && 'hidden'
            )}
            hidden={pane !== 'outline'}
            aria-label={t('flows.outline')}
          >
            {outline}
          </section>
          <section
            className={cn(
              'flex min-h-0 flex-1 flex-col overflow-hidden',
              pane !== 'add' && 'hidden'
            )}
            hidden={pane !== 'add'}
            aria-label={t('flows.paletteAdd')}
          >
            {add}
          </section>
        </div>
      ) : (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden sm:flex-row">
          <section
            className="flex max-h-40 min-h-0 w-full shrink-0 flex-col overflow-hidden border-border/60 border-b sm:max-h-none sm:w-80 sm:border-r sm:border-b-0"
            aria-label={t('flows.outline')}
          >
            <div className="flex h-8 shrink-0 items-center gap-1.5 border-border/50 border-b px-2">
              <ListTree className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              <h2 className="font-medium text-xs">{t('flows.outline')}</h2>
            </div>
            {outline}
          </section>
          <section
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            aria-label={t('flows.paletteAdd')}
          >
            <div className="flex h-8 shrink-0 items-center gap-1.5 border-border/50 border-b px-2">
              <Plus className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              <h2 className="font-medium text-xs">{t('flows.paletteAdd')}</h2>
            </div>
            {add}
          </section>
        </div>
      )}
    </TooltipProvider>
  )
}
