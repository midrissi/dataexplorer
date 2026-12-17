import { cn, Input, ScrollArea } from '@4d/ui'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import {
  type FlowBlockCategory,
  type FlowBlockDefinition,
  listPaletteBlocks,
} from '~/lib/flows/blocks'
import type { FlowNodeType } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { PaletteBlockButton } from './PaletteBlockButton'

const CATEGORY_ORDER: FlowBlockCategory[] = [
  'inputs',
  'data',
  'network',
  'code',
  'logic',
  'operators',
  'files',
  'ai',
  'misc',
]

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

export function FlowPaletteAdd({ onAdd }: { onAdd: (type: FlowNodeType) => void }) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const llmConfigured = useAssistantLlmConfigured()
  const [query, setQuery] = useState('')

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

  const paletteList =
    matchCount === 0 ? (
      <p className="text-muted-foreground px-2.5 py-3 text-xs leading-snug">
        {t('flows.paletteNoMatch')}
      </p>
    ) : (
      <div className="space-y-2.5 p-2">
        {categories.map((cat) => (
          <section key={cat.id} aria-labelledby={`flow-palette-${cat.id}`}>
            <h3
              id={`flow-palette-${cat.id}`}
              className="text-muted-foreground mb-1.5 px-0.5 text-[11px] font-medium tracking-wide uppercase"
            >
              {t(`flows.categories.${cat.id}`)}
              <span className="text-muted-foreground/70 ml-1.5 font-mono tabular-nums">
                {cat.blocks.length}
              </span>
            </h3>
            <ul className={mobile ? 'flex flex-col gap-1' : 'flex flex-wrap gap-1'}>
              {cat.blocks.map((block) => {
                const type = block.type as FlowNodeType
                const disabled = type === 'ai' && !llmConfigured
                return (
                  <li key={block.type} className={mobile ? 'min-w-0' : undefined}>
                    <PaletteBlockButton
                      block={block}
                      disabled={disabled}
                      layout={mobile ? 'row' : 'chip'}
                      onAdd={onAdd}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="border-border/50 shrink-0 border-b px-2 py-1.5">
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('flows.paletteSearch')}
            aria-label={t('flows.paletteSearch')}
            className={cn('pl-7 text-xs', mobile ? 'h-9' : 'h-8')}
          />
        </div>
      </div>

      {mobile ? (
        <div className="bg-background/40 min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
          {paletteList}
        </div>
      ) : (
        <ScrollArea className="bg-background/40 min-h-0 flex-1">{paletteList}</ScrollArea>
      )}
    </div>
  )
}
