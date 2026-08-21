import { cn, Input, ScrollArea } from '@4d/ui'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from '~/i18n'
import { FLOW_NODE_ACCENT, flowNodeTypeLabelKey, getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNode } from '~/lib/flows/types'

function nodeMatchesQuery(node: FlowNode, query: string, typeLabel: string): boolean {
  if (!query) return true
  const q = query.toLowerCase()
  return (
    node.id.toLowerCase().includes(q) ||
    node.data.name.toLowerCase().includes(q) ||
    String(node.type).toLowerCase().includes(q) ||
    typeLabel.toLowerCase().includes(q)
  )
}

/** Searchable outline of blocks in the active flow. */
export function FlowOutline({
  nodes,
  selectedNodeId,
  onSelect,
}: {
  nodes: FlowNode[]
  selectedNodeId: string | null
  onSelect: (nodeId: string) => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')

  const ordered = useMemo(() => {
    return [...nodes].sort((a, b) => {
      const dy = a.position.y - b.position.y
      if (Math.abs(dy) > 40) return dy
      return a.position.x - b.position.x
    })
  }, [nodes])

  const filtered = useMemo(() => {
    const q = query.trim()
    return ordered.filter((node) => {
      const typeLabel = t(flowNodeTypeLabelKey(node.type))
      return nodeMatchesQuery(node, q, typeLabel)
    })
  }, [ordered, query, t])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-border/50 border-b px-1.5 py-1.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('flows.outlineSearch')}
            aria-label={t('flows.outlineSearch')}
            className="h-8 pl-7 text-xs"
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 bg-background/40">
        {filtered.length === 0 ? (
          <p className="px-2.5 py-3 text-muted-foreground text-xs leading-snug">
            {nodes.length === 0 ? t('flows.outlineEmpty') : t('flows.outlineNoMatch')}
          </p>
        ) : (
          <ul className="space-y-px p-1.5" aria-label={t('flows.outline')}>
            {filtered.map((node) => {
              const Icon = getFlowNodeIcon(node.type)
              const accent = FLOW_NODE_ACCENT[node.type]
              const typeLabel = t(flowNodeTypeLabelKey(node.type))
              const selected = node.id === selectedNodeId
              const title = node.data.name.trim() || node.id
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    className={cn(
                      'group flex w-full items-center gap-2 rounded-sm px-1.5 py-1.5 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'bg-primary/12 text-foreground'
                        : 'text-foreground/90 hover:bg-muted/55'
                    )}
                    onClick={() => onSelect(node.id)}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded border text-muted-foreground',
                        accent.chip
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-xs leading-4">{title}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground leading-4">
                        {node.id}
                        <span className="text-muted-foreground/70"> · {typeLabel}</span>
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>
    </div>
  )
}
