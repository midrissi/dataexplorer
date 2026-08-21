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
import { encodeFlowNodeDragType, FLOW_NODE_DND_MIME } from '~/lib/flows/create-node'
import { getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNode, FlowNodeType } from '~/lib/flows/types'
import { FlowOutline } from './FlowOutline'

/** Prefer 2 columns only when each cell can hold ~12ch labels at text-xs. */
const FLOWS_PALETTE_TWO_COL_MIN = 280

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
  onAdd,
}: {
  block: FlowBlockDefinition
  disabled: boolean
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
              'group flex w-full min-w-0 items-center gap-1.5 rounded-sm px-1.5 py-1 text-left transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-grab hover:bg-muted/55 active:cursor-grabbing'
            )}
            aria-label={disabled ? t('flows.aiRequiresLlm') : t('flows.addNode', { type: label })}
            onClick={(e) => {
              if (disabled) return
              if (e.currentTarget.dataset.dragged === '1') return
              onAdd(type)
            }}
            onDragStart={(e) => {
              if (disabled) {
                e.preventDefault()
                return
              }
              // text/plain survives Electron / desktop webviews; custom MIME often does not.
              e.dataTransfer.setData('text/plain', encodeFlowNodeDragType(type))
              e.dataTransfer.setData(FLOW_NODE_DND_MIME, type)
              e.dataTransfer.effectAllowed = 'copyMove'
            }}
            onDragEnd={(e) => {
              // Suppress the click that browsers fire after a successful drag.
              if (e.dataTransfer.dropEffect !== 'none') {
                e.currentTarget.dataset.dragged = '1'
                window.setTimeout(() => {
                  delete e.currentTarget.dataset.dragged
                }, 0)
              }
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
            <span className="min-w-0 flex-1 truncate font-medium text-foreground/90 text-xs leading-4">
              {label}
            </span>
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-55 space-y-1 p-2">
        <div className="font-medium text-xs">{label}</div>
        {disabled ? (
          <div className="text-muted-foreground text-xs">{t('flows.aiRequiresLlm')}</div>
        ) : (
          <>
            <div className="text-xs">{useCase}</div>
            <div className="text-[11px] text-muted-foreground">{doc}</div>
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

  const columns = width >= FLOWS_PALETTE_TWO_COL_MIN ? 2 : 1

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
            <TabsTrigger value="outline" className="h-7 gap-1 px-2 text-xs">
              <ListTree className="h-3.5 w-3.5" aria-hidden />
              {t('flows.outline')}
            </TabsTrigger>
            <TabsTrigger value="add" className="h-7 px-2 text-xs">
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
                  className="h-8 pl-7 text-xs"
                />
              </div>
            </div>

            <ScrollArea className="min-h-0 flex-1 bg-background/40">
              {matchCount === 0 ? (
                <p className="px-2.5 py-3 text-muted-foreground text-xs leading-snug">
                  {t('flows.paletteNoMatch')}
                </p>
              ) : (
                <div className="space-y-2 p-1.5">
                  {categories.map((cat) => (
                    <section key={cat.id} aria-labelledby={`flow-palette-${cat.id}`}>
                      <h3
                        id={`flow-palette-${cat.id}`}
                        className="sticky top-0 z-10 mb-1 bg-background/90 px-1.5 py-1 font-medium text-[11px] text-muted-foreground uppercase tracking-wide backdrop-blur-sm"
                      >
                        {t(`flows.categories.${cat.id}`)}
                        <span className="ml-1.5 font-mono text-muted-foreground/70 tabular-nums">
                          {cat.blocks.length}
                        </span>
                      </h3>
                      <ul
                        className={cn(
                          'gap-0.5',
                          columns === 2 ? 'grid grid-cols-2' : 'flex flex-col'
                        )}
                      >
                        {cat.blocks.map((block) => {
                          const type = block.type as FlowNodeType
                          const disabled = type === 'ai' && !llmConfigured
                          return (
                            <li key={block.type} className="min-w-0">
                              <PaletteBlockButton block={block} disabled={disabled} onAdd={onAdd} />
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
