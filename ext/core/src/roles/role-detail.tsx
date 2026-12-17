import {
  Button,
  Checkbox,
  cn,
  Input,
  Label,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Info, Trash2, UserRound } from 'lucide-react'
import { useMemo } from 'react'
import type { ProjectCatalog } from '../catalog/project-catalog'
import { RolesComputedTable } from './computed-table'
import { GUEST, type SanitizedRole, type SanitizedRoles } from './document'
import { roleEffectivePrivilegeSets } from './logic'

type Props = {
  role: SanitizedRole
  data: SanitizedRoles
  catalog: ProjectCatalog
  t: (key: string, params?: Record<string, string>) => string
  onChange: (next: SanitizedRoles) => void
  onDelete: () => void
}

export function RolesRoleDetail({ role, data, catalog, t, onChange, onDelete }: Props) {
  const privileges = Object.values(data.privileges)

  const { rolePrivs, otherPrivs } = useMemo(
    () => roleEffectivePrivilegeSets(role.privileges, data.privileges, data.restrictedByDefault),
    [role.privileges, data.privileges, data.restrictedByDefault]
  )

  return (
    <div className="flex flex-col gap-4">
      <section className="border-border/70 bg-muted/10 overflow-hidden rounded-md border shadow-xs">
        <div className="border-border/60 bg-muted/25 flex h-7 items-center gap-2 border-b px-2.5">
          <UserRound className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
          <p className="text-xs leading-none font-medium">{t('roles.roleName')}</p>
          <div className="ml-auto">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive h-6 gap-1 px-2 text-[11px]"
              onClick={onDelete}
            >
              <Trash2 className="size-3" aria-hidden />
              {t('common.delete')}
            </Button>
          </div>
        </div>
        <div className="bg-background/40 p-3">
          <Input
            value={role.role}
            className="h-8 font-mono text-xs"
            aria-label={t('roles.roleName')}
            onChange={(e) => {
              const value = e.target.value
              onChange({
                ...data,
                roles: {
                  ...data.roles,
                  [role.id]: { ...role, role: value },
                },
              })
            }}
          />
        </div>
      </section>

      <section className="border-border/70 bg-muted/10 overflow-hidden rounded-md border shadow-xs">
        <div className="border-border/60 bg-muted/25 flex h-7 items-center gap-2 border-b px-2.5">
          <p className="text-xs leading-none font-medium">{t('roles.privileges')}</p>
          <span className="border-border/60 bg-background/80 text-muted-foreground inline-flex h-3.5 shrink-0 items-center rounded-full border px-1.5 font-mono text-[10px] leading-none tabular-nums">
            {role.privileges.length}
            <span className="text-muted-foreground/60">/{privileges.length}</span>
          </span>
        </div>
        <div className="bg-background/40 flex flex-wrap gap-1.5 p-2.5">
          {privileges.length === 0 ? (
            <p className="text-muted-foreground px-1 py-2 text-[11px]">{t('common.empty')}</p>
          ) : (
            privileges.map((priv) => {
              const checked = role.privileges.includes(priv.id)
              const isGuest = priv.privilege === GUEST
              const inputId = `role-priv-${role.id}-${priv.id}`
              return (
                <div
                  key={priv.id}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors',
                    checked || isGuest
                      ? 'border-primary/35 bg-primary/10 text-foreground'
                      : 'border-border/70 bg-background/80 text-muted-foreground hover:border-border hover:text-foreground'
                  )}
                >
                  <Checkbox
                    id={inputId}
                    checked={checked || isGuest}
                    disabled={isGuest}
                    onCheckedChange={(value) => {
                      if (isGuest) return
                      const nextIds =
                        value === true
                          ? [...role.privileges, priv.id]
                          : role.privileges.filter((id) => id !== priv.id)
                      onChange({
                        ...data,
                        roles: {
                          ...data.roles,
                          [role.id]: { ...role, privileges: nextIds },
                        },
                      })
                    }}
                  />
                  <Label htmlFor={inputId} className="cursor-pointer font-mono text-[11px]">
                    {priv.privilege === GUEST ? t('roles.guest') : priv.privilege}
                  </Label>
                </div>
              )
            })
          )}
        </div>
      </section>

      <section className="border-border/70 bg-muted/10 overflow-hidden rounded-md border shadow-xs">
        <div className="border-border/60 bg-muted/25 flex h-7 items-center gap-2 border-b px-2.5">
          <p className="text-xs leading-none font-medium">{t('roles.computedPermissions')}</p>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground inline-flex size-5 items-center justify-center rounded"
                  aria-label={t('roles.computedPermissionsHint')}
                >
                  <Info className="size-3" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                {t('roles.computedPermissionsHint')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="bg-background/40 space-y-2 p-2.5">
          <RolesComputedTable
            catalog={catalog}
            rolePrivs={rolePrivs}
            otherPrivs={otherPrivs}
            restrictedByDefault={data.restrictedByDefault}
            t={t}
          />
          <p className="text-muted-foreground px-0.5 text-[10px] leading-snug">
            {t('roles.computedPermissionsNote')}
          </p>
        </div>
      </section>
    </div>
  )
}
