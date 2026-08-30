import { Button, Checkbox, type ConfirmOptions, cn, Input, Label, Switch } from '@4d/ui'
import { Shield, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CatalogResourceOption, ProjectCatalog } from './project-catalog'
import { ResourceAutocomplete, resourceKey } from './resource-autocomplete'
import {
  allowedIncludes,
  GUEST,
  PERMISSION_ACTIONS,
  type PermissionAction,
  type PrivilegeResource,
  type SanitizedPrivilege,
  type SanitizedRoles,
  validateName,
} from './roles-document'
import {
  collectMissingResources,
  type DisplayResource,
  getInheritedResources,
  markResourcesExist,
  removePermission,
  removeResourcesEverywhere,
  resetResources,
  toggleStoredPermission,
  withPrivileges,
} from './roles-logic'
import { RolesPermissionsTable } from './roles-permissions-table'
import { typeLabel } from './roles-type-badge'

type Props = {
  privilege: SanitizedPrivilege
  data: SanitizedRoles
  catalog: ProjectCatalog
  t: (key: string, params?: Record<string, string>) => string
  onChange: (next: SanitizedRoles) => void
  onDelete: () => void
  onSelectPrivilege?: (privilegeId: string) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

export function RolesPrivilegeDetail({
  privilege,
  data,
  catalog,
  t,
  onChange,
  onDelete,
  onSelectPrivilege,
  confirm,
}: Props) {
  const isGuest = privilege.privilege === GUEST
  const includeOptions = allowedIncludes(privilege.id, data.privileges)
  const [showInherited, setShowInherited] = useState(true)

  const privilegeNames = useMemo(() => {
    const map: Record<string, string> = {}
    for (const item of Object.values(data.privileges)) {
      map[item.id] = item.privilege === GUEST ? t('roles.guest') : item.privilege
    }
    return map
  }, [data.privileges, t])

  const displayResources = useMemo(() => {
    const merged = getInheritedResources(privilege.id, data.privileges)
    return markResourcesExist(merged, catalog)
  }, [privilege.id, data.privileges, catalog])

  const assignedKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const resource of privilege.resources) {
      keys.add(resourceKey(resource.type, resource.resource))
    }
    return keys
  }, [privilege.resources])

  const hasConfigured = privilege.resources.length > 0
  const missingTargets = useMemo(
    () => collectMissingResources(data.privileges, catalog),
    [data.privileges, catalog]
  )
  const hasMissing = missingTargets.length > 0

  const updatePrivilege = (patch: Partial<SanitizedPrivilege>) => {
    onChange({
      ...data,
      privileges: {
        ...data.privileges,
        [privilege.id]: { ...privilege, ...patch },
      },
    })
  }

  const addCatalogResource = (option: CatalogResourceOption) => {
    if (privilege.resources.some((r) => r.resource === option.applyTo && r.type === option.type)) {
      return
    }
    const resource: PrivilegeResource = {
      resource: option.applyTo,
      type: option.type,
      permissions: PERMISSION_ACTIONS.filter(({ canApplyTo }) =>
        canApplyTo.includes(option.type)
      ).map(({ key }) => ({ name: key, checked: false })),
    }
    updatePrivilege({ resources: [...privilege.resources, resource] })
  }

  const toggleInclude = (childId: string, checked: boolean) => {
    if (checked) {
      const child = data.privileges[childId]
      if (!child) return
      onChange({
        ...data,
        privileges: {
          ...data.privileges,
          [privilege.id]: {
            ...privilege,
            includes: [...privilege.includes, childId],
          },
          [childId]: {
            ...child,
            parents: [...child.parents.filter((p) => p !== privilege.id), privilege.id],
          },
        },
      })
    } else {
      const child = data.privileges[childId]
      if (!child) return
      onChange({
        ...data,
        privileges: {
          ...data.privileges,
          [privilege.id]: {
            ...privilege,
            includes: privilege.includes.filter((id) => id !== childId),
          },
          [childId]: {
            ...child,
            parents: child.parents.filter((id) => id !== privilege.id),
          },
        },
      })
    }
  }

  const toggleAction = (resource: DisplayResource, action: PermissionAction, checked: boolean) => {
    onChange(
      withPrivileges(
        data,
        toggleStoredPermission(privilege.id, resource, action, checked, data.privileges)
      )
    )
  }

  const removeResource = (resource: DisplayResource) => {
    onChange(
      withPrivileges(
        data,
        removePermission(
          privilege.id,
          { applyTo: resource.resource, type: resource.type },
          data.privileges
        )
      )
    )
  }

  const handleReset = async () => {
    const ok = await confirm({
      title: t('roles.resetPermissionsTitle'),
      description: t('roles.resetPermissionsDescription'),
      confirmText: t('roles.reset'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    onChange(withPrivileges(data, resetResources(privilege.id, data.privileges)))
  }

  const handleDeleteMissing = async () => {
    if (missingTargets.length === 0) return
    const ok = await confirm({
      title: t('roles.deleteMissingTitle'),
      description: t('roles.deleteMissingDescription', {
        count: String(missingTargets.length),
      }),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    onChange(withPrivileges(data, removeResourcesEverywhere(missingTargets, data.privileges)))
  }

  const includeChips = [
    ...privilege.includes.map((id) => ({ id, on: true as const })),
    ...includeOptions
      .filter((id) => data.privileges[id]?.privilege !== GUEST)
      .map((id) => ({ id, on: false as const })),
  ]

  const canToggleInherited = Object.keys(data.privileges).length > 1

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex h-7 items-center gap-2 border-border/60 border-b bg-muted/25 px-2.5">
          <Shield className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="font-medium text-xs leading-none">{t('roles.privilegeName')}</p>
          {isGuest ? (
            <span className="inline-flex h-3.5 shrink-0 items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 font-medium text-[9px] text-amber-700 uppercase leading-none tracking-wide dark:text-amber-400">
              {t('roles.guestBadge')}
            </span>
          ) : null}
          <div className="ml-auto">
            {!isGuest ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                onClick={onDelete}
              >
                <Trash2 className="size-3" aria-hidden />
                {t('common.delete')}
              </Button>
            ) : null}
          </div>
        </div>
        <div className="bg-background/40 p-3">
          <Input
            value={privilege.privilege}
            disabled={isGuest}
            className="h-8 font-mono text-xs"
            aria-label={t('roles.privilegeName')}
            onChange={(e) => {
              const value = e.target.value
              if (!validateName(value) && value.length > 0) return
              updatePrivilege({ privilege: value })
            }}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex h-7 items-center gap-2 border-border/60 border-b bg-muted/25 px-2.5">
          <p className="font-medium text-xs leading-none">{t('roles.includes')}</p>
          {privilege.includes.length > 0 ? (
            <span className="inline-flex h-3.5 shrink-0 items-center rounded-full border border-border/60 bg-background/80 px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums leading-none">
              {privilege.includes.length}
            </span>
          ) : null}
          {canToggleInherited ? (
            <div className="ml-auto flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span className="hidden sm:inline" id="roles-show-inherited-label">
                {t('roles.showInherited')}
              </span>
              <Switch
                checked={showInherited}
                onCheckedChange={setShowInherited}
                aria-labelledby="roles-show-inherited-label"
                aria-label={t('roles.showInherited')}
              />
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5 bg-background/40 p-2.5">
          {includeChips.length === 0 ? (
            <p className="px-1 py-2 text-[11px] text-muted-foreground">
              {t('roles.includesEmpty')}
            </p>
          ) : (
            includeChips.map(({ id, on }) => {
              const option = data.privileges[id]
              if (!option) return null
              const inputId = `incl-${on ? 'on' : 'off'}-${privilege.id}-${id}`
              return (
                <div
                  key={id}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors',
                    on
                      ? 'border-primary/35 bg-primary/10 text-foreground'
                      : 'border-border/70 bg-background/80 text-muted-foreground hover:border-border hover:text-foreground'
                  )}
                >
                  <Checkbox
                    id={inputId}
                    checked={on}
                    onCheckedChange={(value) => toggleInclude(id, value === true)}
                  />
                  <Label htmlFor={inputId} className="cursor-pointer font-mono text-[11px]">
                    {option.privilege}
                  </Label>
                </div>
              )
            })
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex h-7 items-center gap-2 border-border/60 border-b bg-muted/25 px-2.5">
          <p className="font-medium text-xs leading-none">{t('roles.permissions')}</p>
          {displayResources.length > 0 ? (
            <span className="inline-flex h-3.5 shrink-0 items-center rounded-full border border-border/60 bg-background/80 px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums leading-none">
              {displayResources.length}
            </span>
          ) : null}
        </div>
        <div className="space-y-2.5 bg-background/40 p-2.5">
          <ResourceAutocomplete
            resources={catalog.resources}
            excludeKeys={assignedKeys}
            placeholder={t('roles.resourcePlaceholder')}
            emptyHint={t('roles.resourceNoMatches')}
            manualHint={t('roles.resourceManualHint')}
            addLabel={t('roles.addResource')}
            allowManual
            typeLabel={(type) => typeLabel(t, type)}
            onAdd={addCatalogResource}
          />
          <p className="px-0.5 text-[10px] text-muted-foreground leading-snug">
            {t('roles.resourceHint')}
          </p>
          <RolesPermissionsTable
            resources={displayResources}
            privilegeNames={privilegeNames}
            t={t}
            showInherited={showInherited}
            hasConfigured={hasConfigured}
            hasMissing={hasMissing}
            onToggle={toggleAction}
            onRemove={removeResource}
            onReset={() => void handleReset()}
            onDeleteMissing={() => void handleDeleteMissing()}
            onSelectPrivilege={onSelectPrivilege}
          />
        </div>
      </section>
    </div>
  )
}
