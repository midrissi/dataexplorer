import { Button, Checkbox, cn, Input, ScrollArea, useConfirm } from '@4d/ui'
import { Power, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isFlowBoundaryNode } from '~/lib/flows/boundaries'
import { flowNodeTypeLabelKey } from '~/lib/flows/node-meta'
import type { FlowNodeFlagPatch } from '~/lib/flows/outline-node-flags'
import { sortFlowNodesByLinkOrder } from '~/lib/flows/outline-order'
import type { FlowEdge, FlowNode } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { FlowOutlineRow } from './FlowOutlineRow'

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
  onPatchNodeFlags,
  onEnableNodes,
}: {
  nodes: FlowNode[]
  edges?: FlowEdge[]
  selectedNodeId: string | null
  onSelect: (nodeId: string) => void
  onDeleteNodes?: (nodeIds: string[]) => void
  onPatchNodeFlags?: (nodeId: string, patch: FlowNodeFlagPatch) => void
  onEnableNodes?: (nodeIds: string[]) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const { confirm, ConfirmDialog } = useConfirm()
  const [query, setQuery] = useState('')
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set())
  /** Hovering a selectable icon reveals checkboxes on all removable rows. */
  const [revealChecks, setRevealChecks] = useState(false)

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
  const selectAllState: boolean | 'indeterminate' = allRemovableChecked
    ? true
    : someRemovableChecked
      ? 'indeterminate'
      : false

  const selectionActive = checkedRemovable.length > 0
  const showChecks = Boolean(onDeleteNodes) && (mobile || selectionActive || revealChecks)

  const disabledFilteredIds = useMemo(
    () => filtered.filter((n) => n.data.disabled).map((n) => n.id),
    [filtered]
  )
  const canEnableAll = Boolean(onEnableNodes) && disabledFilteredIds.length > 0

  const toggleChecked = (nodeId: string, next: boolean) => {
    setCheckedIds((prev) => {
      const copy = new Set(prev)
      if (next) copy.add(nodeId)
      else copy.delete(nodeId)
      return copy
    })
  }

  const setSelectAllRemovable = (checked: boolean) => {
    setCheckedIds((prev) => {
      const copy = new Set(prev)
      if (checked) {
        for (const n of removableFiltered) copy.add(n.id)
      } else {
        for (const n of removableFiltered) copy.delete(n.id)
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
    setRevealChecks(false)
  }

  const canBulkDelete = Boolean(onDeleteNodes) && checkedRemovable.length > 0

  /** Shared leading column so select-all, icons, and row checks share one axis. */
  const leadingClass = cn(
    'flex shrink-0 items-center justify-center',
    mobile ? 'h-8 w-8' : 'h-6 w-6'
  )
  const rowPadClass = 'px-1.5'
  const showToolbar = Boolean(onDeleteNodes) && removableFiltered.length > 0

  const listBody =
    filtered.length === 0 ? (
      <p className="px-2.5 py-3 text-muted-foreground text-xs leading-snug">
        {nodes.length === 0 ? t('flows.outlineEmpty') : t('flows.outlineNoMatch')}
      </p>
    ) : (
      <ul
        className="space-y-px p-1.5"
        aria-label={t('flows.outline')}
        onMouseLeave={() => {
          if (!selectionActive) setRevealChecks(false)
        }}
      >
        {filtered.map((node) => (
          <li key={node.id}>
            <FlowOutlineRow
              node={node}
              selected={node.id === selectedNodeId}
              removable={isRemovableOutlineNode(node)}
              checked={checkedIds.has(node.id)}
              showCheckbox={showChecks && isRemovableOutlineNode(node)}
              canSelectForDelete={Boolean(onDeleteNodes)}
              leadingClass={leadingClass}
              rowPadClass={rowPadClass}
              onSelect={() => onSelect(node.id)}
              onToggleChecked={(next) => toggleChecked(node.id, next)}
              onRevealChecks={() => setRevealChecks(true)}
              onPatchFlags={
                onPatchNodeFlags ? (patch) => onPatchNodeFlags(node.id, patch) : undefined
              }
            />
          </li>
        ))}
      </ul>
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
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
            className={cn('pl-7 text-xs', mobile ? 'h-9' : 'h-8')}
          />
        </div>
        {showToolbar ? (
          <div className={cn('flex items-center gap-1.5', rowPadClass, mobile && 'min-h-9')}>
            <span className={leadingClass}>
              <Checkbox
                checked={selectAllState}
                onCheckedChange={(v) => setSelectAllRemovable(v === true)}
                aria-label={t('flows.outlineSelectAll')}
              />
            </span>
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {checkedRemovable.length > 0
                ? t('flows.outlineSelectedCount', { count: checkedRemovable.length })
                : t('flows.outlineSelectAll')}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn('shrink-0 gap-1 text-[11px]', mobile ? 'min-h-8 px-2' : 'h-7 px-1.5')}
              disabled={!canEnableAll}
              onClick={() => onEnableNodes?.(disabledFilteredIds)}
            >
              <Power className="h-3 w-3" aria-hidden />
              {t('flows.outlineEnableAll')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn(
                'shrink-0 gap-1 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive',
                mobile ? 'min-h-8 px-2' : 'h-7 px-1.5'
              )}
              disabled={!canBulkDelete}
              onClick={() => void handleBulkDelete()}
            >
              <Trash2 className="h-3 w-3" aria-hidden />
              {t('flows.outlineDeleteSelected')}
            </Button>
          </div>
        ) : onEnableNodes && filtered.length > 0 ? (
          <div className={cn('flex items-center justify-end', rowPadClass)}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn('gap-1 text-[11px]', mobile ? 'min-h-8 px-2' : 'h-7 px-1.5')}
              disabled={!canEnableAll}
              onClick={() => onEnableNodes(disabledFilteredIds)}
            >
              <Power className="h-3 w-3" aria-hidden />
              {t('flows.outlineEnableAll')}
            </Button>
          </div>
        ) : null}
      </div>

      {mobile ? (
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain bg-background/40 [-webkit-overflow-scrolling:touch]">
          {listBody}
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1 bg-background/40">{listBody}</ScrollArea>
      )}
    </div>
  )
}
