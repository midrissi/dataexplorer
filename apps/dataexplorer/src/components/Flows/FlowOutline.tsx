import { Button, Checkbox, cn, Input, ScrollArea, useConfirm } from '@4d/ui'
import { Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isFlowBoundaryNode } from '~/lib/flows/boundaries'
import { FLOW_NODE_ACCENT, flowNodeTypeLabelKey, getFlowNodeIcon } from '~/lib/flows/node-meta'
import { sortFlowNodesByLinkOrder } from '~/lib/flows/outline-order'
import type { FlowEdge, FlowNode } from '~/lib/flows/types'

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

function isRemovableOutlineNode(node: FlowNode): boolean {
  return !isFlowBoundaryNode(node)
}

/** Searchable outline of blocks in the active flow, with bulk selection/delete. */
export function FlowOutline({
  nodes,
  edges = [],
  selectedNodeId,
  onSelect,
  onDeleteNodes,
}: {
  nodes: FlowNode[]
  edges?: FlowEdge[]
  selectedNodeId: string | null
  onSelect: (nodeId: string) => void
  onDeleteNodes?: (nodeIds: string[]) => void
}) {
  const { t } = useTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const [query, setQuery] = useState('')
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set())

  const ordered = useMemo(() => sortFlowNodesByLinkOrder(nodes, edges), [nodes, edges])

  const filtered = useMemo(() => {
    const q = query.trim()
    return ordered.filter((node) => {
      const typeLabel = t(flowNodeTypeLabelKey(node.type))
      return nodeMatchesQuery(node, q, typeLabel)
    })
  }, [ordered, query, t])

  const removableFiltered = useMemo(() => filtered.filter(isRemovableOutlineNode), [filtered])

  const nodeIdSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes])

  // Drop checks for nodes that left the document.
  useEffect(() => {
    setCheckedIds((prev) => {
      let changed = false
      const next = new Set<string>()
      for (const id of prev) {
        if (nodeIdSet.has(id)) next.add(id)
        else changed = true
      }
      return changed ? next : prev
    })
  }, [nodeIdSet])

  const checkedRemovable = useMemo(() => {
    const ids: string[] = []
    for (const id of checkedIds) {
      const node = nodes.find((n) => n.id === id)
      if (node && isRemovableOutlineNode(node)) ids.push(id)
    }
    return ids
  }, [checkedIds, nodes])

  const allRemovableChecked =
    removableFiltered.length > 0 && removableFiltered.every((n) => checkedIds.has(n.id))

  const someRemovableChecked = removableFiltered.some((n) => checkedIds.has(n.id))

  const toggleChecked = (nodeId: string, next: boolean) => {
    setCheckedIds((prev) => {
      const copy = new Set(prev)
      if (next) copy.add(nodeId)
      else copy.delete(nodeId)
      return copy
    })
  }

  const toggleSelectAllRemovable = () => {
    setCheckedIds((prev) => {
      const copy = new Set(prev)
      if (allRemovableChecked) {
        for (const n of removableFiltered) copy.delete(n.id)
      } else {
        for (const n of removableFiltered) copy.add(n.id)
      }
      return copy
    })
  }

  const handleBulkDelete = async () => {
    if (!onDeleteNodes || checkedRemovable.length === 0) return
    const ok = await confirm({
      title: t('flows.deleteNodesConfirmTitle', { count: checkedRemovable.length }),
      description: t('flows.deleteNodesConfirmDescription'),
      confirmText: t('flows.deleteNode'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    onDeleteNodes(checkedRemovable)
    setCheckedIds(new Set())
  }

  const canBulkDelete = Boolean(onDeleteNodes) && checkedRemovable.length > 0

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ConfirmDialog />
      <div className="shrink-0 space-y-1.5 border-border/50 border-b px-1.5 py-1.5">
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
        {onDeleteNodes && removableFiltered.length > 0 ? (
          <div className="flex items-center gap-1.5">
            <Checkbox
              checked={allRemovableChecked ? true : someRemovableChecked ? 'indeterminate' : false}
              onCheckedChange={() => toggleSelectAllRemovable()}
              aria-label={t('flows.outlineSelectAll')}
              className="ml-0.5"
            />
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {checkedRemovable.length > 0
                ? t('flows.outlineSelectedCount', { count: checkedRemovable.length })
                : t('flows.outlineSelectAll')}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 gap-1 px-1.5 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={!canBulkDelete}
              onClick={() => void handleBulkDelete()}
            >
              <Trash2 className="h-3 w-3" aria-hidden />
              {t('flows.outlineDeleteSelected')}
            </Button>
          </div>
        ) : null}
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
              const removable = isRemovableOutlineNode(node)
              const checked = checkedIds.has(node.id)
              return (
                <li key={node.id}>
                  <div
                    className={cn(
                      'group flex w-full items-center gap-1.5 rounded-sm px-1 py-1 text-left transition-colors',
                      selected
                        ? 'bg-primary/12 text-foreground'
                        : 'text-foreground/90 hover:bg-muted/55'
                    )}
                  >
                    {onDeleteNodes ? (
                      removable ? (
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => toggleChecked(node.id, v === true)}
                          aria-label={t('flows.outlineSelectNode', { name: title })}
                          className="shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <span className="inline-flex h-4 w-4 shrink-0" aria-hidden />
                      )
                    ) : null}
                    <button
                      type="button"
                      aria-current={selected ? 'true' : undefined}
                      className={cn(
                        'flex min-w-0 flex-1 items-center gap-2 rounded-sm py-0.5 text-left',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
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
                        <span className="block truncate font-medium text-xs leading-4">
                          {title}
                        </span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground leading-4">
                          {node.id}
                          <span className="text-muted-foreground/70"> · {typeLabel}</span>
                        </span>
                      </span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>
    </div>
  )
}
