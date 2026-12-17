import { Button, cn, Input, TooltipProvider } from '@4d/ui'
import { Database, Eraser, RotateCcw, Search, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { PERMISSION_ACTIONS, type PermissionAction } from './document'
import { canRemoveResource, type DisplayResource, isInheritedOnlyRow } from './logic'
import { RolesPermissionCell } from './permission-cell'
import { RolesResourceIcon } from './resource-icon'
import { TypeBadge } from './type-badge'

type Props = {
  resources: DisplayResource[]
  privilegeNames: Record<string, string>
  t: (key: string, params?: Record<string, string>) => string
  showInherited: boolean
  hasConfigured: boolean
  hasMissing: boolean
  onToggle: (resource: DisplayResource, action: PermissionAction, checked: boolean) => void
  onRemove: (resource: DisplayResource) => void
  onReset: () => void
  onDeleteMissing: () => void
  onSelectPrivilege?: (privilegeId: string) => void
}

/** Content-min width for full action labels (Read/Create/…). */
const ACTION_COL =
  'flex w-[4.75rem] min-w-[4.75rem] shrink-0 items-center justify-center whitespace-nowrap px-1 text-center'
const TYPE_COL = 'w-[9rem] min-w-[9rem] shrink-0 whitespace-nowrap px-2'
const ACTIONS_STRIP =
  'sticky right-0 z-[1] flex shrink-0 items-center border-border/50 border-l bg-muted/30 backdrop-blur-sm'

export function RolesPermissionsTable({
  resources,
  privilegeNames,
  t,
  showInherited,
  hasConfigured,
  hasMissing,
  onToggle,
  onRemove,
  onReset,
  onDeleteMissing,
  onSelectPrivilege,
}: Props) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query.trim().toLowerCase())

  const filtered = useMemo(() => {
    return resources.filter((resource) => {
      if (!showInherited && isInheritedOnlyRow(resource)) return false
      if (!deferredQuery) return true
      return resource.resource.toLowerCase().includes(deferredQuery)
    })
  }, [resources, showInherited, deferredQuery])

  return (
    <div className="w-full min-w-0 space-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <div className="relative min-w-[10rem] flex-1">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2"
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
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          disabled={!hasConfigured}
          onClick={onReset}
          aria-label={t('roles.resetPermissions')}
          title={t('roles.resetPermissions')}
        >
          <RotateCcw className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="text-destructive hover:text-destructive size-8 shrink-0"
          disabled={!hasMissing}
          onClick={onDeleteMissing}
          aria-label={t('roles.deleteMissing')}
          title={t('roles.deleteMissing')}
        >
          <Eraser className="size-3.5" aria-hidden />
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="border-border/60 bg-muted/15 flex w-full flex-col items-center gap-2 rounded-md border border-dashed px-3 py-8 text-center">
          <div className="border-border/50 bg-background/80 flex size-8 items-center justify-center rounded-full border">
            <Database className="text-muted-foreground size-3.5" aria-hidden />
          </div>
          <p className="text-foreground/80 text-xs font-medium">
            {resources.length === 0 ? t('roles.permissionsEmptyTitle') : t('roles.searchNoResults')}
          </p>
          <p className="text-muted-foreground max-w-[16rem] text-[11px] leading-relaxed">
            {resources.length === 0
              ? t('roles.permissionsEmptyDescription')
              : t('roles.searchNoResultsHint')}
          </p>
        </div>
      ) : (
        <div className="border-border/70 bg-background/80 w-full min-w-0 overflow-hidden rounded-md border shadow-xs">
          <TooltipProvider delayDuration={200}>
            <div className="border-border/60 bg-muted/35 text-muted-foreground flex w-full min-w-0 items-center border-b text-[10px]">
              <div className="min-w-[12rem] flex-1 truncate px-2 py-1.5 font-medium tracking-wide">
                {t('roles.resource')}
              </div>
              <div className={cn(TYPE_COL, 'py-1.5 font-medium tracking-wide')}>
                {t('roles.resourceType')}
              </div>
              <div className={cn(ACTIONS_STRIP, 'bg-muted/40')}>
                {PERMISSION_ACTIONS.map((action) => (
                  <div
                    key={action.key}
                    className={cn(ACTION_COL, 'py-1.5 font-medium')}
                    title={t(`roles.action.${action.key}`)}
                  >
                    {t(`roles.action.${action.key}`)}
                  </div>
                ))}
                <div className="w-7 min-w-7 shrink-0" aria-hidden />
              </div>
            </div>

            <div className="max-h-[min(24rem,50vh)] overflow-auto overscroll-contain">
              {filtered.map((resource, index) => {
                const checkedCount = resource.permissions.filter((p) => p.checked).length
                const missing = resource.exists === false
                const removable = canRemoveResource(resource)
                return (
                  <div
                    key={`${resource.type}:${resource.resource}`}
                    className={cn(
                      'group border-border/30 flex w-full min-w-0 items-center border-t text-[11px] transition-colors',
                      index % 2 === 1 ? 'bg-muted/15' : 'bg-background/40',
                      missing && 'opacity-70',
                      'hover:bg-accent/40'
                    )}
                  >
                    <div className="flex min-w-[12rem] flex-1 items-center gap-1.5 truncate px-2 py-1.5">
                      <RolesResourceIcon type={resource.type} />
                      <span
                        className={cn(
                          'min-w-0 truncate font-mono whitespace-nowrap',
                          missing ? 'text-destructive' : 'text-foreground/90'
                        )}
                        title={resource.resource}
                      >
                        {resource.resource}
                      </span>
                      {checkedCount > 0 ? (
                        <span className="inline-flex h-3.5 shrink-0 items-center rounded border border-emerald-500/25 bg-emerald-500/10 px-1 text-[9px] leading-none font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                          {checkedCount}
                        </span>
                      ) : null}
                      {missing ? (
                        <span className="border-destructive/30 bg-destructive/10 text-destructive inline-flex h-3.5 shrink-0 items-center rounded border px-1 text-[9px] leading-none font-medium">
                          {t('roles.missingBadge')}
                        </span>
                      ) : null}
                    </div>
                    <div className={cn(TYPE_COL, 'flex items-center overflow-hidden py-1.5')}>
                      <TypeBadge type={resource.type} t={t} className="max-w-full truncate" />
                    </div>
                    <div className={cn(ACTIONS_STRIP, 'bg-background/90 group-hover:bg-accent/30')}>
                      {PERMISSION_ACTIONS.map((action) => {
                        const perm = resource.permissions.find((p) => p.name === action.key)
                        const applicable = action.canApplyTo.includes(resource.type)
                        if (!applicable || !perm) {
                          return (
                            <div
                              key={action.key}
                              className={cn(ACTION_COL, 'text-muted-foreground/40 py-1.5')}
                            >
                              ·
                            </div>
                          )
                        }
                        const inherited = !perm.checked && perm.from.length > 0
                        return (
                          <div key={action.key} className={cn(ACTION_COL, 'py-1.5')}>
                            <RolesPermissionCell
                              checked={perm.checked}
                              inherited={inherited}
                              missing={missing}
                              ariaLabel={`${resource.resource} ${t(`roles.action.${action.key}`)}`}
                              inheritedFromLabel={t('roles.inheritedFrom')}
                              fromEntries={perm.from.map((id) => ({
                                id,
                                label: privilegeNames[id] ?? id,
                              }))}
                              onCheckedChange={(value) => onToggle(resource, action.key, value)}
                              onSelectPrivilege={onSelectPrivilege}
                            />
                          </div>
                        )
                      })}
                      <div className="flex w-7 min-w-7 shrink-0 justify-center py-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive size-6 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 disabled:opacity-0"
                          disabled={!removable}
                          onClick={() => onRemove(resource)}
                          aria-label={
                            removable ? t('common.delete') : t('roles.cannotRemoveInherited')
                          }
                          title={removable ? t('common.delete') : t('roles.cannotRemoveInherited')}
                        >
                          <Trash2 className="size-3" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </TooltipProvider>
        </div>
      )}
    </div>
  )
}
