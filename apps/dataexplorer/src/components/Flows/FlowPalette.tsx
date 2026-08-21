import {
  cn,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Braces, ListTree } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import { type FlowBlockCategory, listPaletteBlocks } from '~/lib/flows/blocks'
import { FLOW_NODE_DND_MIME } from '~/lib/flows/create-node'
import { getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNode, FlowNodeType } from '~/lib/flows/types'
import { FlowOutline } from './FlowOutline'

const CATEGORY_ORDER: FlowBlockCategory[] = [
  'data',
  'network',
  'code',
  'logic',
  'files',
  'ai',
  'misc',
]

type PaletteTab = 'outline' | 'add'

const PALETTE_TAB_STORAGE_KEY = 'flows:paletteTab:v1'

function readStoredPaletteTab(): PaletteTab {
  try {
    const stored = localStorage.getItem(PALETTE_TAB_STORAGE_KEY)
    if (stored === 'outline' || stored === 'add') return stored
  } catch {
    // ignore quota / private mode
  }
  return 'outline'
}

function writeStoredPaletteTab(tab: PaletteTab) {
  try {
    localStorage.setItem(PALETTE_TAB_STORAGE_KEY, tab)
  } catch {
    // ignore quota / private mode
  }
}

export function FlowPalette({
  onAdd,
  width,
  nodes = [],
  selectedNodeId = null,
  onSelectNode,
}: {
  onAdd: (type: FlowNodeType) => void
  width: number
  nodes?: FlowNode[]
  selectedNodeId?: string | null
  onSelectNode?: (nodeId: string) => void
}) {
  const { t } = useTranslation()
  const llmConfigured = useAssistantLlmConfigured()
  const [tab, setTab] = useState<PaletteTab>(readStoredPaletteTab)

  const categories = useMemo(() => {
    const blocks = listPaletteBlocks()
    const byCat = new Map<FlowBlockCategory, typeof blocks>()
    for (const block of blocks) {
      const list = byCat.get(block.category) ?? []
      list.push(block)
      byCat.set(block.category, list)
    }
    return CATEGORY_ORDER.filter((id) => (byCat.get(id)?.length ?? 0) > 0).map((id) => ({
      id,
      blocks: byCat.get(id) ?? [],
    }))
  }, [])

  return (
    <TooltipProvider delayDuration={250}>
      <div
        className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden bg-muted/10"
        style={{ width }}
      >
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <Braces className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="font-medium text-xs">{t('flows.palette')}</p>
        </div>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            const next = v as PaletteTab
            setTab(next)
            writeStoredPaletteTab(next)
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabsList className="h-8 w-full shrink-0 justify-start rounded-none border-border/50 border-b bg-transparent px-1.5">
            <TabsTrigger value="outline" className="h-7 gap-1 px-2 text-[11px]">
              <ListTree className="h-3 w-3" aria-hidden />
              {t('flows.outline')}
            </TabsTrigger>
            <TabsTrigger value="add" className="h-7 px-2 text-[11px]">
              {t('flows.paletteAdd')}
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="outline"
            className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
          >
            <FlowOutline
              nodes={nodes}
              selectedNodeId={selectedNodeId}
              onSelect={(id) => onSelectNode?.(id)}
            />
          </TabsContent>

          <TabsContent
            value="add"
            className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
          >
            <ScrollArea className="min-h-0 flex-1 bg-background/40">
              <div className="space-y-2 p-1.5">
                {categories.map((cat) => (
                  <section key={cat.id} aria-labelledby={`flow-palette-${cat.id}`}>
                    <h3
                      id={`flow-palette-${cat.id}`}
                      className="mb-0.5 px-1.5 font-medium text-[10px] text-muted-foreground uppercase tracking-wide"
                    >
                      {t(`flows.categories.${cat.id}`)}
                    </h3>
                    <ul className="space-y-px">
                      {cat.blocks.map((block) => {
                        const type = block.type as FlowNodeType
                        const Icon = getFlowNodeIcon(type)
                        const label = t(block.labelKey)
                        const disabled = type === 'ai' && !llmConfigured
                        return (
                          <li key={block.type}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="block w-full">
                                  <button
                                    type="button"
                                    draggable={!disabled}
                                    disabled={disabled}
                                    className={cn(
                                      'group flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left transition-colors',
                                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                      disabled
                                        ? 'cursor-not-allowed opacity-50'
                                        : 'cursor-grab hover:bg-muted/55 active:cursor-grabbing'
                                    )}
                                    aria-label={
                                      disabled
                                        ? t('flows.aiRequiresLlm')
                                        : t('flows.addNode', { type: label })
                                    }
                                    onClick={() => {
                                      if (disabled) return
                                      onAdd(type)
                                    }}
                                    onDragStart={(e) => {
                                      if (disabled) {
                                        e.preventDefault()
                                        return
                                      }
                                      e.dataTransfer.setData(FLOW_NODE_DND_MIME, type)
                                      e.dataTransfer.effectAllowed = 'move'
                                    }}
                                  >
                                    <span
                                      className={cn(
                                        'flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border/60 bg-muted/30 text-muted-foreground transition-colors',
                                        !disabled &&
                                          'group-hover:border-border group-hover:bg-background group-hover:text-foreground'
                                      )}
                                    >
                                      <Icon className="h-3.5 w-3.5" aria-hidden />
                                    </span>
                                    <span className="min-w-0 truncate font-medium text-[11px] text-foreground/90">
                                      {label}
                                    </span>
                                  </button>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-55 space-y-1 p-2">
                                <div className="font-medium text-xs">{label}</div>
                                {disabled ? (
                                  <div className="text-[11px] text-muted-foreground">
                                    {t('flows.aiRequiresLlm')}
                                  </div>
                                ) : (
                                  <>
                                    <div className="text-[11px]">{t(block.useCaseKey)}</div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {t(block.docKey)}
                                    </div>
                                  </>
                                )}
                              </TooltipContent>
                            </Tooltip>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  )
}
