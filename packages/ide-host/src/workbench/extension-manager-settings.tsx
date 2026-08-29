import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  SegmentedControl,
  useConfirm,
} from '@4d/ui'
import { Blocks, FolderCode, FolderOpen, RefreshCw, Search } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
import {
  type ExtensionCatalogEntry,
  getExtensionCatalog,
  setExtensionCatalog,
  toCatalogEntry,
} from '../services/extension-catalog'
import {
  collectDependentsToDisable,
  collectDepsToEnable,
} from '../services/extension-dependencies'
import { resolveExtensionText } from '../services/extension-i18n'
import {
  clearUnpackedExtension,
  installUserExtension,
  parsePreparedExtensionJson,
  parseUserExtensionPackageBytes,
  setExtensionEnabled,
  setUnpackedExtension,
  uninstallUserExtension,
} from '../services/extension-state-store'
import { ExtensionManagerDetail } from './extension-manager-detail'
import { ExtensionManagerList } from './extension-manager-list'
import { useExtensionCatalog } from './use-extension-catalog'
import { useWorkbenchStore } from './workbench-store'

type StatusFilter = 'all' | 'enabled' | 'disabled'

export function ExtensionManagerSettings() {
  const { t, locale } = useIdeTranslation()
  const bridge = useNativeBridge()
  const { confirm, ConfirmDialog } = useConfirm()
  const catalog = useExtensionCatalog()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [installError, setInstallError] = useState<string | null>(null)
  const [reloadNeeded, setReloadNeeded] = useState(false)
  const [installingUnpacked, setInstallingUnpacked] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const selected = catalog.find((entry) => entry.id === selectedId) ?? catalog[0] ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matched = catalog.filter((entry) => {
      if (statusFilter === 'enabled' && !entry.enabled) return false
      if (statusFilter === 'disabled' && entry.enabled) return false
      if (!q) return true
      const name = resolveExtensionText(entry.id, entry.displayName, undefined, locale)
      const description = entry.description
        ? resolveExtensionText(entry.id, entry.description, undefined, locale)
        : ''
      return (
        name.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        description.toLowerCase().includes(q)
      )
    })
    return [...matched].sort((a, b) => {
      if (a.required !== b.required) return a.required ? -1 : 1
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
      return resolveExtensionText(a.id, a.displayName, undefined, locale).localeCompare(
        resolveExtensionText(b.id, b.displayName, undefined, locale)
      )
    })
  }, [catalog, query, statusFilter, locale])

  const counts = useMemo(() => {
    let enabled = 0
    let disabled = 0
    for (const entry of catalog) {
      if (entry.enabled) enabled += 1
      else disabled += 1
    }
    return { all: catalog.length, enabled, disabled }
  }, [catalog])

  const markReload = useCallback(() => setReloadNeeded(true), [])

  const onToggle = (entry: ExtensionCatalogEntry, enabled: boolean) => {
    if (entry.required || !entry.hostSupported) return
    void (async () => {
      const depNodes = getExtensionCatalog().map((item) => ({
        id: item.id,
        extensionDependencies: item.extensionDependencies,
        hostSupported: item.hostSupported,
        enabled: item.enabled,
      }))

      let idsToFlip = [entry.id]
      if (enabled) {
        idsToFlip = [...collectDepsToEnable(depNodes, entry.id), entry.id]
      } else {
        const dependents = collectDependentsToDisable(depNodes, entry.id)
        if (dependents.length > 0) {
          const names = dependents
            .map((id) => {
              const dep = getExtensionCatalog().find((item) => item.id === id)
              return dep ? resolveExtensionText(dep.id, dep.displayName) : id
            })
            .join(', ')
          const ok = await confirm({
            title: t('extensions.disableDependentsTitle'),
            description: t('extensions.disableDependentsDescription', {
              name: resolveExtensionText(entry.id, entry.displayName),
              dependents: names,
            }),
            confirmText: t('extensions.disable'),
            cancelText: t('explorer.cancel'),
            variant: 'destructive',
          })
          if (!ok) return
          idsToFlip = [entry.id, ...dependents]
        }
      }

      for (const id of idsToFlip) {
        if (!setExtensionEnabled(id, enabled)) return
      }
      const flipSet = new Set(idsToFlip)
      setExtensionCatalog(
        getExtensionCatalog().map((item) =>
          flipSet.has(item.id) ? { ...item, enabled } : item
        )
      )
      markReload()
    })()
  }

  const onUninstall = (entry: ExtensionCatalogEntry) => {
    if (entry.builtin) return
    void (async () => {
      const ok = await confirm({
        title: t('extensions.uninstallConfirmTitle'),
        description: t('extensions.uninstallConfirmDescription', {
          name: resolveExtensionText(entry.id, entry.displayName),
        }),
        confirmText: t('extensions.uninstall'),
        cancelText: t('explorer.cancel'),
        variant: 'destructive',
      })
      if (!ok) return
      uninstallUserExtension(entry.id)
      setExtensionCatalog(getExtensionCatalog().filter((item) => item.id !== entry.id))
      if (selectedId === entry.id) setSelectedId(null)
      markReload()
    })()
  }

  const onInstallFile = async (file: File) => {
    setInstallError(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const pkg = await parseUserExtensionPackageBytes(bytes)
      if (getExtensionCatalog().some((entry) => entry.id === pkg.id && entry.builtin)) {
        throw new Error(t('extensions.cannotOverwriteBuiltin'))
      }
      clearUnpackedExtension(pkg.id)
      installUserExtension(pkg)
      const next = [
        ...getExtensionCatalog().filter((entry) => entry.id !== pkg.id),
        toCatalogEntry(pkg, {
          builtin: false,
          required: false,
          enabled: true,
        }),
      ]
      setExtensionCatalog(next)
      setSelectedId(pkg.id)
      markReload()
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error))
    }
  }

  const onLoadUnpacked = async () => {
    setInstallError(null)
    if (!bridge) {
      setInstallError(t('extensions.unpackedDesktopOnly'))
      return
    }
    setInstallingUnpacked(true)
    try {
      const folder = await bridge.pickDirectory()
      if (!folder) return
      const json = await bridge.prepareUnpackedExtension(folder)
      const pkg = parsePreparedExtensionJson(json)
      if (getExtensionCatalog().some((entry) => entry.id === pkg.id && entry.builtin)) {
        throw new Error(t('extensions.cannotOverwriteBuiltin'))
      }
      const folderPath = folder.replace(/\\/g, '/').replace(/\/+$/, '')
      setUnpackedExtension({ id: pkg.id, folderPath })
      installUserExtension(pkg)
      const next = [
        ...getExtensionCatalog().filter((entry) => entry.id !== pkg.id),
        toCatalogEntry(pkg, {
          builtin: false,
          required: false,
          enabled: true,
          unpackedPath: folderPath,
        }),
      ]
      setExtensionCatalog(next)
      setSelectedId(pkg.id)
      markReload()
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error))
    } finally {
      setInstallingUnpacked(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-background">
      <ConfirmDialog />
      <nav
        className="flex w-[min(22rem,40%)] min-w-0 shrink-0 flex-col border-border/70 border-r bg-muted/10"
        aria-label={t('extensions.title')}
      >
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <Blocks className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 font-medium text-xs">{t('extensions.title')}</p>
          {counts.all > 0 ? (
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
              {counts.all}
            </span>
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            accept=".4dext,application/gzip"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void onInstallFile(file)
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 text-muted-foreground"
            aria-label={t('extensions.installFromFile')}
            title={t('extensions.installFromFile')}
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderOpen className="size-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 text-muted-foreground"
            aria-label={t('extensions.loadUnpacked')}
            title={t('extensions.loadUnpacked')}
            disabled={installingUnpacked || !bridge}
            onClick={() => void onLoadUnpacked()}
          >
            <FolderCode className="size-3.5" aria-hidden />
          </Button>
        </div>

        <div className="space-y-1.5 border-border/50 border-b bg-muted/15 px-2 py-1.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-1.5 size-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('extensions.searchPlaceholder')}
              className="h-6 border-border/60 bg-background/80 pl-6 text-[11px]"
              aria-label={t('extensions.searchPlaceholder')}
            />
          </div>
          <SegmentedControl
            size="sm"
            fullWidth
            value={statusFilter}
            aria-label={t('extensions.filterGroup')}
            options={[
              {
                value: 'all',
                label: (
                  <span className="flex items-center gap-1">
                    <span className="truncate">{t('extensions.filterAll')}</span>
                    <span className="tabular-nums opacity-70">{counts.all}</span>
                  </span>
                ),
              },
              {
                value: 'enabled',
                label: (
                  <span className="flex items-center gap-1">
                    <span className="truncate">{t('extensions.filterEnabled')}</span>
                    <span className="tabular-nums opacity-70">{counts.enabled}</span>
                  </span>
                ),
              },
              {
                value: 'disabled',
                label: (
                  <span className="flex items-center gap-1">
                    <span className="truncate">{t('extensions.filterDisabled')}</span>
                    <span className="tabular-nums opacity-70">{counts.disabled}</span>
                  </span>
                ),
              },
            ]}
            onValueChange={(next) => setStatusFilter(next)}
          />

          {reloadNeeded ? (
            <Alert variant="warning" className="py-1.5">
              <RefreshCw aria-hidden />
              <AlertTitle className="text-[11px]">{t('extensions.reloadTitle')}</AlertTitle>
              <AlertDescription className="flex flex-col gap-1 text-[10px]">
                <span>{t('extensions.reloadRequired')}</span>
                <Button
                  type="button"
                  size="sm"
                  className="h-6 w-fit text-[11px]"
                  onClick={() =>
                    void useWorkbenchStore.getState().executeCommand('workbench.reload')
                  }
                >
                  {t('extensions.reloadNow')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {installError ? (
            <Alert variant="destructive" className="min-w-0 py-1.5">
              <AlertTitle className="text-[11px]">{t('extensions.installFailed')}</AlertTitle>
              <AlertDescription className="min-w-0 overflow-hidden break-words text-[10px] [overflow-wrap:anywhere]">
                {installError}
              </AlertDescription>
            </Alert>
          ) : null}
        </div>

        <ExtensionManagerList
          entries={filtered}
          selectedId={selected?.id ?? null}
          onSelect={setSelectedId}
          onToggle={onToggle}
          onUninstall={onUninstall}
          emptyReason={catalog.length === 0 ? 'catalog' : query.trim() ? 'search' : 'filter'}
          emptyQuery={query}
          emptyFilterLabel={
            statusFilter === 'enabled'
              ? t('extensions.filterEnabled').toLowerCase()
              : statusFilter === 'disabled'
                ? t('extensions.filterDisabled').toLowerCase()
                : t('extensions.filterAll').toLowerCase()
          }
          onClearSearch={() => setQuery('')}
          onClearFilter={() => setStatusFilter('all')}
          onInstall={() => fileInputRef.current?.click()}
        />
      </nav>

      <div className="min-w-0 flex-1 bg-background">
        {selected ? (
          <ExtensionManagerDetail
            key={selected.id}
            entry={selected}
            onToggle={(enabled) => onToggle(selected, enabled)}
            onUninstall={() => onUninstall(selected)}
          />
        ) : (
          <div className="relative flex h-full items-center justify-center overflow-hidden px-6">
            <div className="fade-in-0 flex max-w-sm animate-in flex-col items-center text-center duration-200">
              <div className="mb-3 flex size-10 items-center justify-center rounded-md border border-border/60 bg-muted/25 shadow-xs">
                <Blocks className="size-4 text-muted-foreground" aria-hidden />
              </div>
              <h3 className="font-medium text-foreground text-xs">
                {t('extensions.selectHintTitle')}
              </h3>
              <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                {t('extensions.selectHintBody')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
