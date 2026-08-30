import { Button, cn, Input } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Check, ChevronDown, ChevronRight, Circle, FoldVertical, Search } from 'lucide-react'
import { memo, useCallback, useDeferredValue, useMemo, useRef, useState } from 'react'
import type { ProjectCatalog } from './project-catalog'
import {
  buildCatalogPermissionTree,
  collapseAllCatalogNodes,
  type FlatCatalogRow,
  filterCatalogResources,
  flattenCatalogPermissionTree,
} from './roles-catalog-tree'
import { PERMISSION_ACTIONS, type PermissionType } from './roles-document'
import type { ComputedPermissions, PrivilegeDict } from './roles-logic'
import { getPermissionsOfPrivs } from './roles-logic'
import { RolesResourceIcon } from './roles-resource-icon'
import { TypeBadge, typeLabel } from './roles-type-badge'

type Props = {
  catalog: ProjectCatalog
  rolePrivs: PrivilegeDict
  otherPrivs: PrivilegeDict
  restrictedByDefault: boolean
  t: (key: string, params?: Record<string, string>) => string
}

const ROW_HEIGHT = 30
const ACTION_COL =
  'flex w-[4.75rem] min-w-[4.75rem] shrink-0 items-center justify-center whitespace-nowrap px-1 text-center'
const TYPE_COL = 'w-[9rem] min-w-[9rem] shrink-0 whitespace-nowrap px-2'
const ROLE_ACTIONS = PERMISSION_ACTIONS.filter((action) => action.key !== 'promote')
type RoleActionKey = (typeof ROLE_ACTIONS)[number]['key']
/** Header sticky only — solid bg, no blur (blur is costly while scrolling). */
const ACTIONS_STRIP = 'sticky right-0 z-[1] flex shrink-0 border-border/50 border-l bg-background'

export function RolesComputedTable({
  catalog,
  rolePrivs,
  otherPrivs,
  restrictedByDefault,
  t,
}: Props) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query.trim())
  const tree = useMemo(() => buildCatalogPermissionTree(catalog), [catalog])
  const [dsCollapsed, setDsCollapsed] = useState(false)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const scrollRef = useRef<HTMLDivElement>(null)
  const computedCacheRef = useRef({
    rolePrivs,
    otherPrivs,
    restrictedByDefault,
    map: new Map<string, ComputedPermissions>(),
  })
  if (
    computedCacheRef.current.rolePrivs !== rolePrivs ||
    computedCacheRef.current.otherPrivs !== otherPrivs ||
    computedCacheRef.current.restrictedByDefault !== restrictedByDefault
  ) {
    computedCacheRef.current = {
      rolePrivs,
      otherPrivs,
      restrictedByDefault,
      map: new Map(),
    }
  }
  const computedCache = computedCacheRef.current.map

  const rows = useMemo(() => {
    if (deferredQuery) {
      return filterCatalogResources(catalog.resources, deferredQuery)
    }
    return flattenCatalogPermissionTree(tree, { dsCollapsed, collapsed })
  }, [deferredQuery, catalog.resources, tree, dsCollapsed, collapsed])

  const searching = Boolean(deferredQuery)

  const actionLabels = useMemo(() => {
    const labels = {} as Record<RoleActionKey, string>
    for (const action of ROLE_ACTIONS) {
      labels[action.key] = t(`roles.action.${action.key}`)
    }
    return labels
  }, [t])

  const typeLabels = useMemo(() => {
    const types: PermissionType[] = [
      'datastore',
      'dataclass',
      'attribute',
      'method',
      'dsMethod',
      'dataclassMethod',
      'entityMethod',
      'entityselMethod',
      'singleton',
      'singletonMethod',
    ]
    const labels = {} as Record<PermissionType, string>
    for (const type of types) {
      labels[type] = typeLabel(t, type)
    }
    return labels
  }, [t])

  const inheritedFromLabel = t('roles.inheritedFrom')
  const expandLabel = t('roles.expand')
  const collapseLabel = t('roles.collapse')

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    getItemKey: (index) => rows[index]?.id ?? index,
  })

  const onToggle = useCallback((toggleId: string) => {
    if (toggleId === 'ds') {
      setDsCollapsed((value) => !value)
      return
    }
    setCollapsed((prev) => ({
      ...prev,
      [toggleId]: !(prev[toggleId] ?? true),
    }))
  }, [])

  const collapseAll = () => {
    const next = collapseAllCatalogNodes(tree)
    setDsCollapsed(next.dsCollapsed)
    setCollapsed(next.collapsed)
  }

  const getComputed = (applyTo: string, type: PermissionType): ComputedPermissions => {
    const key = `${type}|${applyTo}`
    const cached = computedCache.get(key)
    if (cached) return cached
    const next = getPermissionsOfPrivs(applyTo, type, otherPrivs, rolePrivs, restrictedByDefault)
    computedCache.set(key, next)
    return next
  }

  return (
    <div className="w-full min-w-0 space-y-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          disabled={searching}
          onClick={collapseAll}
          aria-label={t('roles.collapseAll')}
          title={t('roles.collapseAll')}
        >
          <FoldVertical className="size-3.5" aria-hidden />
        </Button>
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('roles.searchPermissions')}
            className="h-8 pl-7 text-xs"
            spellCheck={false}
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="px-1 py-4 text-center text-[11px] text-muted-foreground">
          {t('roles.searchNoResults')}
        </p>
      ) : (
        <div className="w-full min-w-0 overflow-hidden rounded-md border border-border/70 bg-background/80 shadow-xs">
          <div className="flex w-full min-w-0 items-center border-border/60 border-b bg-muted/35 text-[10px] text-muted-foreground">
            <div className="min-w-[12rem] flex-1 truncate px-2 py-1.5 font-medium tracking-wide">
              {t('roles.resource')}
            </div>
            <div className={cn(TYPE_COL, 'py-1.5 font-medium tracking-wide')}>
              {t('roles.resourceType')}
            </div>
            <div className={cn(ACTIONS_STRIP, 'bg-muted/40')}>
              {ROLE_ACTIONS.map((action) => (
                <div
                  key={action.key}
                  className={cn(ACTION_COL, 'py-1.5 font-medium')}
                  title={actionLabels[action.key]}
                >
                  {actionLabels[action.key]}
                </div>
              ))}
            </div>
          </div>

          <div ref={scrollRef} className="max-h-[min(32rem,60vh)] overflow-auto overscroll-contain">
            <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index]
                if (!row) return null
                return (
                  <div
                    key={row.id}
                    className="absolute top-0 left-0 w-full will-change-transform"
                    style={{
                      height: ROW_HEIGHT,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <ComputedRowContent
                      row={row}
                      odd={virtualRow.index % 2 === 1}
                      searching={searching}
                      computed={getComputed(row.applyTo, row.type)}
                      actionLabels={actionLabels}
                      typeLabel={typeLabels[row.type]}
                      inheritedFromLabel={inheritedFromLabel}
                      expandLabel={expandLabel}
                      collapseLabel={collapseLabel}
                      onToggle={onToggle}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const ComputedRowContent = memo(function ComputedRowContent({
  row,
  odd,
  searching,
  computed,
  actionLabels,
  typeLabel: typeLabelText,
  inheritedFromLabel,
  expandLabel,
  collapseLabel,
  onToggle,
}: {
  row: FlatCatalogRow
  odd: boolean
  searching: boolean
  computed: ComputedPermissions
  actionLabels: Record<RoleActionKey, string>
  typeLabel: string
  inheritedFromLabel: string
  expandLabel: string
  collapseLabel: string
  onToggle: (toggleId: string) => void
}) {
  const pad = searching ? 0 : row.depth * 10

  return (
    <div
      className={cn(
        'group flex h-full w-full items-center border-border/30 border-t text-[11px]',
        odd ? 'bg-muted/15' : 'bg-background',
        'hover:bg-accent/40'
      )}
    >
      <div className="flex min-w-[12rem] flex-1 items-center gap-1 truncate pr-1 pl-1.5">
        <span style={{ width: pad }} className="shrink-0" aria-hidden />
        {row.hasChildren && row.toggleId && !searching ? (
          <button
            type="button"
            className="inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-expanded={!row.collapsed}
            aria-label={row.collapsed ? expandLabel : collapseLabel}
            onClick={() => {
              if (row.toggleId) onToggle(row.toggleId)
            }}
          >
            {row.collapsed ? (
              <ChevronRight className="size-3.5" aria-hidden />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden />
            )}
          </button>
        ) : (
          <span className="inline-block size-5 shrink-0" aria-hidden />
        )}
        <RolesResourceIcon type={row.type} />
        <span
          className={cn(
            'min-w-0 truncate whitespace-nowrap font-mono',
            row.depth === 0 ? 'font-medium text-foreground' : 'text-foreground/85'
          )}
          title={row.applyTo}
        >
          {row.applyTo}
        </span>
      </div>

      <div className={cn(TYPE_COL, 'flex items-center overflow-hidden')}>
        <TypeBadge type={row.type} label={typeLabelText} className="max-w-full truncate" />
      </div>

      <div
        className={cn(
          'flex shrink-0 border-border/50 border-l',
          odd ? 'bg-muted/15' : 'bg-background',
          'group-hover:bg-accent/40'
        )}
      >
        {ROLE_ACTIONS.map((action) => {
          const applicable = action.canApplyTo.includes(row.type)
          if (!applicable) {
            return (
              <div key={action.key} className={cn(ACTION_COL, 'text-muted-foreground/40')}>
                ·
              </div>
            )
          }
          const slot = computed[action.key]
          const inherited = !slot.value && (slot.inherited || slot.from.length > 0)
          return (
            <div key={action.key} className={ACTION_COL}>
              <ReadOnlyPermissionMark
                checked={slot.value}
                inherited={inherited}
                ariaLabel={`${row.applyTo} ${actionLabels[action.key]}`}
                title={
                  slot.from.length > 0
                    ? `${inheritedFromLabel}: ${slot.from.join(', ')}`
                    : undefined
                }
              />
            </div>
          )
        })}
      </div>
    </div>
  )
})

/** Lightweight read-only mark — no Radix Checkbox / Tooltip per cell. */
function ReadOnlyPermissionMark({
  checked,
  inherited,
  ariaLabel,
  title,
}: {
  checked: boolean
  inherited: boolean
  ariaLabel: string
  title?: string
}) {
  const active = checked || inherited
  return (
    <span
      role="img"
      aria-label={ariaLabel}
      title={title}
      className={cn(
        'inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm border border-primary',
        active ? 'bg-primary text-primary-foreground opacity-100' : 'opacity-50',
        !active && 'bg-transparent'
      )}
    >
      {checked ? (
        <Check className="size-3" strokeWidth={3} aria-hidden />
      ) : inherited ? (
        <Circle className="size-2 fill-none stroke-current" strokeWidth={2.5} aria-hidden />
      ) : null}
    </span>
  )
}
