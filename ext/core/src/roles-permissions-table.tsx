import { Button, Checkbox, cn } from '@4d/ui'
import { Database, Trash2 } from 'lucide-react'
import { TypeBadge } from './roles-type-badge'
import {
  type PermissionAction,
  PERMISSION_ACTIONS,
  type PrivilegeResource,
} from './roles-document'

type Props = {
  resources: PrivilegeResource[]
  t: (key: string, params?: Record<string, string>) => string
  onToggle: (resource: PrivilegeResource, action: PermissionAction, checked: boolean) => void
  onRemove: (resource: PrivilegeResource) => void
}

export function RolesPermissionsTable({ resources, t, onToggle, onRemove }: Props) {
  if (resources.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-md border border-border/60 border-dashed bg-muted/15 px-3 py-8 text-center">
        <div className="flex size-8 items-center justify-center rounded-full border border-border/50 bg-background/80">
          <Database className="size-3.5 text-muted-foreground" aria-hidden />
        </div>
        <p className="font-medium text-foreground/80 text-xs">{t('roles.permissionsEmptyTitle')}</p>
        <p className="max-w-[16rem] text-[11px] text-muted-foreground leading-relaxed">
          {t('roles.permissionsEmptyDescription')}
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-md border border-border/70 shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-[11px]">
          <thead>
            <tr className="border-border/60 border-b bg-muted/30 text-muted-foreground">
              <th className="px-2.5 py-1.5 font-medium">{t('roles.resource')}</th>
              <th className="px-2 py-1.5 font-medium">{t('roles.resourceType')}</th>
              {PERMISSION_ACTIONS.map((action) => (
                <th key={action.key} className="px-1.5 py-1.5 text-center font-medium">
                  <span className="sr-only sm:not-sr-only">{t(`roles.action.${action.key}`)}</span>
                  <span className="sm:hidden" aria-hidden>
                    {t(`roles.actionShort.${action.key}`)}
                  </span>
                </th>
              ))}
              <th className="w-8 px-1 py-1.5">
                <span className="sr-only">{t('common.delete')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resources.map((resource, index) => {
              const checkedCount = resource.permissions.filter((p) => p.checked).length
              return (
                <tr
                  key={`${resource.type}:${resource.resource}`}
                  className={cn(
                    'group border-border/40 border-t transition-colors hover:bg-muted/25',
                    index % 2 === 1 && 'bg-muted/10'
                  )}
                >
                  <td className="px-2.5 py-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 truncate font-mono text-[11px] text-foreground/90">
                        {resource.resource}
                      </span>
                      {checkedCount > 0 ? (
                        <span className="shrink-0 rounded border border-emerald-500/25 bg-emerald-500/10 px-1 py-px font-medium text-[9px] text-emerald-700 tabular-nums dark:text-emerald-400">
                          {checkedCount}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <TypeBadge type={resource.type} t={t} />
                  </td>
                  {PERMISSION_ACTIONS.map((action) => {
                    const perm = resource.permissions.find((p) => p.name === action.key)
                    const applicable = action.canApplyTo.includes(resource.type)
                    return (
                      <td key={action.key} className="px-1.5 py-1.5 text-center">
                        {applicable && perm ? (
                          <Checkbox
                            checked={perm.checked}
                            aria-label={`${resource.resource} ${t(`roles.action.${action.key}`)}`}
                            onCheckedChange={(value) =>
                              onToggle(resource, action.key, value === true)
                            }
                          />
                        ) : (
                          <span className="text-muted-foreground/50">·</span>
                        )}
                      </td>
                    )
                  })}
                  <td className="px-1 py-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                      onClick={() => onRemove(resource)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="size-3" aria-hidden />
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
