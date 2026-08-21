import {
  cn,
  Input,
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
import { Braces, ListTree, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import {
  type FlowBlockCategory,
  type FlowBlockDefinition,
  listPaletteBlocks,
} from '~/lib/flows/blocks'
import { FLOW_NODE_DND_MIME } from '~/lib/flows/create-node'
import { getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNode, FlowNodeType } from '~/lib/flows/types'
import { FlowOutline } from './FlowOutline'

const CATEGORY_ORDER: FlowBlockCategory[] = [
  'data',
  'network',
  'code',
  'logic',
  'operators',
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

function blockMatchesQuery(
  block: FlowBlockDefinition,
  query: string,
  label: string,
  useCase: string,
  doc: string
): boolean {
  if (!query) return true
  const q = query.toLowerCase()
  return (
    block.type.toLowerCase().includes(q) ||
    label.toLowerCase().includes(q) ||
    useCase.toLowerCase().includes(q) ||
    doc.toLowerCase().includes(q)
  )
}

function PaletteBlockButton({
  block,
  disabled,
  dense,
  onAdd,
}: {
  block: FlowBlockDefinition
  disabled: boolean
  dense: boolean
  onAdd: (type: FlowNodeType) => void
}) {
  const { t } = useTranslation()
  const type = block.type as FlowNodeType
  const Icon = getFlowNodeIcon(type)
  const label = t(block.labelKey)
  const useCase = t(block.useCaseKey)
  const doc = t(block.docKey)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block min-w-0">
          <button
            type="button"
            draggable={!disabled}
            disabled={disabled}
            className={cn(
              'group flex w-full min-w-0 items-center text-left transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              dense ? 'gap-1 rounded-sm px-1 py-0.5' : 'gap-1.5 rounded-sm px-1.5 py-1',
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-grab hover:bg-muted/55 active:cursor-grabbing'
            )}
            aria-label={disabled ? t('flows.aiRequiresLlm') : t('flows.addNode', { type: label })}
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
                'flex shrink-0 items-center justify-center rounded border border-border/60 bg-muted/30 text-muted-foreground transition-colors',
                dense ? 'h-5 w-5' : 'h-6 w-6',
                !disabled &&
                  'group-hover:border-border group-hover:bg-background group-hover:text-foreground'
              )}
            >
              <Icon className={dense ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden />
            </span>
            <span
              className={cn(
                'min-w-0 flex-1 truncate font-medium text-foreground/90',
                dense ? 'text-[10px] leading-tight' : 'text-[11px]'
              )}
            >
              {label}
            </span>
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-55 space-y-1 p-2">
        <div className="font-medium text-xs">{label}</div>
        {disabled ? (
          <div className="text-[11px] text-muted-foreground">{t('flows.aiRequiresLlm')}</div>
        ) : (
          <>
            <div className="text-[11px]">{useCase}</div>
            <div className="text-[10px] text-muted-foreground">{doc}</div>
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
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
  const [query, setQuery] = useState('')

  const columns = width >= 168 ? 2 : 1

  const categories = useMemo(() => {
    const blocks = listPaletteBlocks()
    const q = query.trim()
    const byCat = new Map<FlowBlockCategory, FlowBlockDefinition[]>()
    for (const block of blocks) {
      const label = t(block.labelKey)
      const useCase = t(block.useCaseKey)
      const doc = t(block.docKey)
      if (!blockMatchesQuery(block, q, label, useCase, doc)) continue
      const list = byCat.get(block.category) ?? []
      list.push(block)
      byCat.set(block.category, list)
    }
    return CATEGORY_ORDER.filter((id) => (byCat.get(id)?.length ?? 0) > 0).map((id) => ({
      id,
      blocks: byCat.get(id) ?? [],
    }))
  }, [query, t])

  const matchCount = useMemo(
    () => categories.reduce((n, cat) => n + cat.blocks.length, 0),
    [categories]
  )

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
            <div className="shrink-0 border-border/50 border-b px-1.5 py-1.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('flows.paletteSearch')}
                  aria-label={t('flows.paletteSearch')}
                  className="h-7 pl-7 text-[11px]"
                />
              </div>
            </div>

            <ScrollArea className="min-h-0 flex-1 bg-background/40">
              {matchCount === 0 ? (
                <p className="px-2.5 py-3 text-[11px] text-muted-foreground leading-snug">
                  {t('flows.paletteNoMatch')}
                </p>
              ) : (
                <div className="space-y-1.5 p-1">
                  {categories.map((cat) => (
                    <section key={cat.id} aria-labelledby={`flow-palette-${cat.id}`}>
                      <h3
                        id={`flow-palette-${cat.id}`}
                        className="sticky top-0 z-10 mb-0.5 bg-background/90 px-1 py-0.5 font-medium text-[9px] text-muted-foreground uppercase tracking-wide backdrop-blur-sm"
                      >
                        {t(`flows.categories.${cat.id}`)}
                        <span className="ml-1 font-mono text-muted-foreground/70 tabular-nums">
                          {cat.blocks.length}
                        </span>
                      </h3>
                      <ul
                        className={cn(
                          'gap-px',
                          columns === 2 ? 'grid grid-cols-2' : 'flex flex-col'
                        )}
                      >
                        {cat.blocks.map((block) => {
                          const type = block.type as FlowNodeType
                          const disabled = type === 'ai' && !llmConfigured
                          return (
                            <li key={block.type} className="min-w-0">
                              <PaletteBlockButton
                                block={block}
                                disabled={disabled}
                                dense={columns === 2}
                                onAdd={onAdd}
                              />
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  )
}
