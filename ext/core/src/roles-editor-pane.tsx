import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation, useSyncedEditorViewState } from '@4d/ide-host'
import { Label, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@4d/ui'
import { Shield, UserRound } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogCacheSnapshot } from './catalog-cache'
import { CatalogStatusBar } from './catalog-status-bar'
import { EXT_ID } from './manifest'
import type { ProjectCatalog } from './project-catalog'
import {
  emptyRoles,
  GUEST,
  parseRolesJson,
  type SanitizedPrivilege,
  type SanitizedRoles,
  serializeRoles,
  validateName,
} from './roles-document'
import { privilegeHasMissingResources } from './roles-logic'
import { RolesPrivilegeDetail } from './roles-privilege-detail'
import { RolesRoleDetail } from './roles-role-detail'
import { MetaPill, RolesSidebarList } from './roles-sidebar-list'

type Props = EditorPaneProps & {
  catalog: ProjectCatalog
  catalogSnapshot: CatalogCacheSnapshot
  reloadCatalog: () => void
}

interface RolesViewState {
  tab?: 'roles' | 'privileges'
  selectedRoleId?: string
  selectedRoleName?: string
  selectedPrivilegeId?: string
  selectedPrivilegeName?: string
}

function resolveRoleId(
  roles: SanitizedRoles['roles'],
  saved: RolesViewState | undefined
): string | null {
  if (saved?.selectedRoleId && roles[saved.selectedRoleId]) return saved.selectedRoleId
  if (saved?.selectedRoleName) {
    const match = Object.values(roles).find((r) => r.role === saved.selectedRoleName)
    if (match) return match.id
  }
  return Object.keys(roles)[0] ?? null
}

function resolvePrivilegeId(
  privileges: SanitizedRoles['privileges'],
  saved: RolesViewState | undefined
): string | null {
  if (saved?.selectedPrivilegeId && privileges[saved.selectedPrivilegeId]) {
    return saved.selectedPrivilegeId
  }
  if (saved?.selectedPrivilegeName) {
    const match = Object.values(privileges).find((p) => p.privilege === saved.selectedPrivilegeName)
    if (match) return match.id
  }
  const privIds = Object.keys(privileges)
  const nonGuest = privIds.find((id) => privileges[id]?.privilege !== GUEST)
  return nonGuest ?? privIds[0] ?? null
}

export function RolesEditorPane({
  document,
  onChange,
  catalog,
  catalogSnapshot,
  reloadCatalog,
  viewState,
  onViewStateChange,
  history,
}: Props) {
  const t = useExtensionTranslation(EXT_ID)
  const saved = viewState as RolesViewState | undefined
  const parsed = useMemo(() => parseRolesJson(document.content), [document.content])
  const [data, setData] = useState<SanitizedRoles>(() => (parsed.ok ? parsed.data : emptyRoles()))
  const [tab, setTab] = useState<'roles' | 'privileges'>(() =>
    saved?.tab === 'privileges' ? 'privileges' : 'roles'
  )
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(() =>
    parsed.ok ? resolveRoleId(parsed.data.roles, saved) : null
  )
  const [selectedPrivilegeId, setSelectedPrivilegeId] = useState<string | null>(() =>
    parsed.ok ? resolvePrivilegeId(parsed.data.privileges, saved) : null
  )
  /** Skip re-hydrating from the document after our own writes (empty resources
   * cannot round-trip through roles.json until at least one action is checked). */
  const lastWrittenRef = useRef<string | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const tabRef = useRef(tab)
  tabRef.current = tab
  const selectedRoleIdRef = useRef(selectedRoleId)
  selectedRoleIdRef.current = selectedRoleId
  const selectedPrivilegeIdRef = useRef(selectedPrivilegeId)
  selectedPrivilegeIdRef.current = selectedPrivilegeId

  useSyncedEditorViewState<RolesViewState>(history, viewState, (state) => {
    if (!state) return
    if (state.tab === 'roles' || state.tab === 'privileges') setTab(state.tab)
    const roles = dataRef.current.roles
    const privileges = dataRef.current.privileges
    setSelectedRoleId(resolveRoleId(roles, state))
    setSelectedPrivilegeId(resolvePrivilegeId(privileges, state))
  })

  useEffect(() => {
    if (!parsed.ok) return
    if (lastWrittenRef.current !== null && document.content === lastWrittenRef.current) {
      return
    }
    lastWrittenRef.current = null
    setData(parsed.data)
  }, [parsed, document.content])

  useEffect(() => {
    if (selectedRoleId && data.roles[selectedRoleId]) return
    setSelectedRoleId(resolveRoleId(data.roles, saved))
  }, [data.roles, selectedRoleId, saved])

  useEffect(() => {
    if (selectedPrivilegeId && data.privileges[selectedPrivilegeId]) return
    setSelectedPrivilegeId(resolvePrivilegeId(data.privileges, saved))
  }, [data.privileges, selectedPrivilegeId, saved])

  const persistViewState = (patch: Partial<RolesViewState>) => {
    const nextTab = patch.tab ?? tabRef.current
    const nextRoleId =
      patch.selectedRoleId !== undefined ? patch.selectedRoleId : selectedRoleIdRef.current
    const nextPrivId =
      patch.selectedPrivilegeId !== undefined
        ? patch.selectedPrivilegeId
        : selectedPrivilegeIdRef.current
    onViewStateChange?.({
      tab: nextTab,
      selectedRoleId: nextRoleId ?? undefined,
      selectedRoleName:
        patch.selectedRoleName ??
        (nextRoleId ? dataRef.current.roles[nextRoleId]?.role : undefined),
      selectedPrivilegeId: nextPrivId ?? undefined,
      selectedPrivilegeName:
        patch.selectedPrivilegeName ??
        (nextPrivId ? dataRef.current.privileges[nextPrivId]?.privilege : undefined),
    } satisfies RolesViewState)
  }

  const selectTab = (next: 'roles' | 'privileges') => {
    setTab(next)
    persistViewState({ tab: next })
  }

  const selectRole = (id: string) => {
    setSelectedRoleId(id)
    persistViewState({ selectedRoleId: id })
  }

  const selectPrivilege = (id: string) => {
    setSelectedPrivilegeId(id)
    persistViewState({ selectedPrivilegeId: id })
  }

  const persist = (next: SanitizedRoles) => {
    dataRef.current = next
    setData(next)
    const json = serializeRoles(next)
    lastWrittenRef.current = json
    // Ensure latest selection/tab is recorded with this edit for undo UI restore.
    persistViewState({})
    onChange(json)
  }

  if (!parsed.ok) {
    return (
      <div className="flex h-full flex-col gap-3 p-4">
        <p className="text-destructive text-sm" role="alert">
          {t('common.invalidJson')}: {parsed.error}
        </p>
      </div>
    )
  }

  const privileges = Object.values(data.privileges)
  const roles = Object.values(data.roles)
  const selectedRole = selectedRoleId ? data.roles[selectedRoleId] : null
  const selectedPrivilege = selectedPrivilegeId ? data.privileges[selectedPrivilegeId] : null

  const addRole = (name: string): boolean => {
    const trimmed = name.trim()
    if (!validateName(trimmed)) return false
    const current = dataRef.current
    const existing = Object.values(current.roles)
    if (existing.some((r) => r.role.toLowerCase() === trimmed.toLowerCase())) return false
    const id = `role-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const guestId = Object.values(current.privileges).find((p) => p.privilege === GUEST)?.id
    persist({
      ...current,
      roles: {
        ...current.roles,
        [id]: { id, role: trimmed, privileges: guestId ? [guestId] : [] },
      },
    })
    // Keep current selection so users can batch-create from the popover.
    return true
  }

  const addPrivilege = (name: string): boolean => {
    const trimmed = name.trim()
    if (!validateName(trimmed)) return false
    const current = dataRef.current
    const existing = Object.values(current.privileges)
    if (existing.some((p) => p.privilege.toLowerCase() === trimmed.toLowerCase())) {
      return false
    }
    const id = `priv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    persist({
      ...current,
      privileges: {
        ...current.privileges,
        [id]: { id, privilege: trimmed, includes: [], parents: [], resources: [] },
      },
    })
    // Keep current selection so users can batch-create from the popover.
    return true
  }

  const deleteRole = (id: string) => {
    const { [id]: _, ...rest } = data.roles
    persist({ ...data, roles: rest })
  }

  const deletePrivilege = (id: string) => {
    const priv = data.privileges[id]
    if (!priv || priv.privilege === GUEST) return
    const nextPrivs: Record<string, SanitizedPrivilege> = {}
    for (const [key, value] of Object.entries(data.privileges)) {
      if (key === id) continue
      nextPrivs[key] = {
        ...value,
        includes: value.includes.filter((p) => p !== id),
        parents: value.parents.filter((p) => p !== id),
      }
    }
    const nextRoles = { ...data.roles }
    for (const [roleId, role] of Object.entries(nextRoles)) {
      nextRoles[roleId] = {
        ...role,
        privileges: role.privileges.filter((p) => p !== id),
      }
    }
    persist({ ...data, privileges: nextPrivs, roles: nextRoles })
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <CatalogStatusBar snapshot={catalogSnapshot} onReload={reloadCatalog} t={t} />

      <Tabs
        value={tab}
        onValueChange={(value) => selectTab(value as 'roles' | 'privileges')}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-border/50 border-b bg-muted/15 px-3 py-1.5">
          <TabsList className="h-8 bg-muted/40">
            <TabsTrigger value="roles" className="gap-1.5 px-3 text-xs">
              <UserRound className="size-3 opacity-70" aria-hidden />
              {t('roles.tabRoles')}
              {roles.length > 0 ? (
                <span className="ml-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {roles.length}
                </span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="privileges" className="gap-1.5 px-3 text-xs">
              <Shield className="size-3 opacity-70" aria-hidden />
              {t('roles.tabPrivileges')}
              {privileges.length > 0 ? (
                <span className="ml-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {privileges.length}
                </span>
              ) : null}
            </TabsTrigger>
          </TabsList>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
            <div className="flex items-center gap-2 text-[11px]">
              <Switch
                id="roles-restricted"
                checked={data.restrictedByDefault}
                onCheckedChange={(checked) => persist({ ...data, restrictedByDefault: checked })}
              />
              <Label htmlFor="roles-restricted" className="cursor-pointer text-[11px]">
                {t('roles.restrictedByDefault')}
              </Label>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <Switch
                id="roles-force-login"
                checked={data.forceLogin}
                onCheckedChange={(checked) => persist({ ...data, forceLogin: checked })}
              />
              <Label htmlFor="roles-force-login" className="cursor-pointer text-[11px]">
                {t('roles.forceLogin')}
              </Label>
            </div>
          </div>
        </div>

        <TabsContent value="roles" className="mt-0 min-h-0 flex-1 data-[state=inactive]:hidden">
          <div className="flex h-full min-h-0">
            <RolesSidebarList
              icon={UserRound}
              title={t('roles.tabRoles')}
              count={roles.length}
              addLabel={t('roles.addRole')}
              createTitle={t('roles.createRoleTitle')}
              nameLabel={t('roles.createName')}
              createLabel={t('roles.create')}
              cancelLabel={t('common.cancel')}
              invalidNameLabel={t('roles.nameInvalid')}
              takenNameLabel={t('roles.nameTaken')}
              isNameTaken={(name) => {
                const key = name.trim().toLowerCase()
                return Object.values(dataRef.current.roles).some(
                  (r) => r.role.toLowerCase() === key
                )
              }}
              onCreate={addRole}
              emptyLabel={t('roles.rolesEmpty')}
              items={roles.map((role) => ({
                id: role.id,
                label: role.role,
                selected: selectedRoleId === role.id,
                onSelect: () => selectRole(role.id),
                onDelete: () => deleteRole(role.id),
                deleteLabel: t('common.delete'),
                accentClassName: 'bg-sky-500',
                meta:
                  role.privileges.length > 0 ? (
                    <MetaPill>
                      {role.privileges.length} {t('roles.privCountShort')}
                    </MetaPill>
                  ) : undefined,
              }))}
            />
            <div className="min-h-0 flex-1 overflow-auto bg-background/60 p-3">
              {!selectedRole ? (
                <EmptyDetail message={t('roles.noneSelected')} />
              ) : (
                <RolesRoleDetail
                  role={selectedRole}
                  data={data}
                  catalog={catalog}
                  t={t}
                  onChange={persist}
                  onDelete={() => deleteRole(selectedRole.id)}
                />
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent
          value="privileges"
          className="mt-0 min-h-0 flex-1 data-[state=inactive]:hidden"
        >
          <div className="flex h-full min-h-0">
            <RolesSidebarList
              icon={Shield}
              title={t('roles.tabPrivileges')}
              count={privileges.length}
              addLabel={t('roles.addPrivilege')}
              createTitle={t('roles.createPrivilegeTitle')}
              nameLabel={t('roles.createName')}
              createLabel={t('roles.create')}
              cancelLabel={t('common.cancel')}
              invalidNameLabel={t('roles.nameInvalid')}
              takenNameLabel={t('roles.nameTaken')}
              isNameTaken={(name) => {
                const key = name.trim().toLowerCase()
                return Object.values(dataRef.current.privileges).some(
                  (p) => p.privilege.toLowerCase() === key
                )
              }}
              onCreate={addPrivilege}
              emptyLabel={t('roles.privilegesEmpty')}
              items={privileges.map((priv) => {
                const isGuest = priv.privilege === GUEST
                const hasMissing = privilegeHasMissingResources(priv, catalog)
                return {
                  id: priv.id,
                  label: isGuest ? t('roles.guest') : priv.privilege,
                  selected: selectedPrivilegeId === priv.id,
                  onSelect: () => selectPrivilege(priv.id),
                  onDelete: isGuest ? undefined : () => deletePrivilege(priv.id),
                  deleteLabel: t('common.delete'),
                  accentClassName: isGuest
                    ? 'bg-amber-500'
                    : hasMissing
                      ? 'bg-destructive'
                      : 'bg-primary',
                  meta: (
                    <>
                      {hasMissing ? (
                        <MetaPill
                          className="border-destructive/40 bg-destructive/10 text-destructive"
                          title={t('roles.missingResourcesHint')}
                        >
                          !
                        </MetaPill>
                      ) : null}
                      {priv.resources.length > 0 ? (
                        <MetaPill>{priv.resources.length}</MetaPill>
                      ) : null}
                      {priv.includes.length > 0 ? (
                        <MetaPill className="border-primary/30 bg-primary/10 text-primary">
                          +{priv.includes.length}
                        </MetaPill>
                      ) : null}
                    </>
                  ),
                }
              })}
            />
            <div className="min-h-0 flex-1 overflow-auto bg-background/60 p-3">
              {!selectedPrivilege ? (
                <EmptyDetail message={t('roles.noneSelected')} />
              ) : (
                <RolesPrivilegeDetail
                  privilege={selectedPrivilege}
                  data={data}
                  catalog={catalog}
                  t={t}
                  onChange={persist}
                  onDelete={() => deletePrivilege(selectedPrivilege.id)}
                  onSelectPrivilege={selectPrivilege}
                />
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function EmptyDetail({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[12rem] items-center justify-center rounded-md border border-border/60 border-dashed bg-muted/10 px-6">
      <p className="text-center text-muted-foreground text-xs leading-relaxed">{message}</p>
    </div>
  )
}
