import { Alert, AlertDescription, AlertTitle, Button, cn, Input, useConfirm } from '@4d/ui'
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
  const { t } = useIdeTranslation()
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
      return (
        entry.displayName.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        (entry.description?.toLowerCase().includes(q) ?? false)
      )
    })
    return [...matched].sort((a, b) => {
      if (a.required !== b.required) return a.required ? -1 : 1
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
      return a.displayName.localeCompare(b.displayName)
    })
  }, [catalog, query, statusFilter])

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
    if (entry.required) return
    setExtensionEnabled(entry.id, enabled)
    setExtensionCatalog(
      getExtensionCatalog().map((item) => (item.id === entry.id ? { ...item, enabled } : item))
    )
    markReload()
  }

  const onUninstall = (entry: ExtensionCatalogEntry) => {
    if (entry.builtin) return
    void (async () => {
      const ok = await confirm({
        title: t('extensions.uninstallConfirmTitle'),
        description: t('extensions.uninstallConfirmDescription', { name: entry.displayName }),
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

  const filters: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: t('extensions.filterAll'), count: counts.all },
    { id: 'enabled', label: t('extensions.filterEnabled'), count: counts.enabled },
    { id: 'disabled', label: t('extensions.filterDisabled'), count: counts.disabled },
  ]

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-background">
      <ConfirmDialog />
      <nav
        className="flex w-[min(22rem,40%)] min-w-0 shrink-0 flex-col border-border border-r bg-sidebar/50"
        aria-label={t('extensions.title')}
      >
        <div className="min-w-0 shrink-0 space-y-2 border-border border-b px-2 py-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('extensions.searchPlaceholder')}
              className="h-8 bg-background pl-8"
              aria-label={t('extensions.searchPlaceholder')}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <fieldset
              className="m-0 flex min-w-0 flex-1 rounded-md border border-border bg-background p-0.5"
              aria-label={t('extensions.filterGroup')}
            >
              <legend className="sr-only">{t('extensions.filterGroup')}</legend>
              {filters.map((filter) => (
                <Button
                  key={filter.id}
                  type="button"
                  size="xs"
                  variant="ghost"
                  className={cn(
                    'min-w-0 flex-1 gap-1 px-1.5',
                    statusFilter === filter.id && 'bg-muted text-foreground'
                  )}
                  aria-pressed={statusFilter === filter.id}
                  onClick={() => setStatusFilter(filter.id)}
                >
                  <span className="truncate">{filter.label}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {filter.count}
                  </span>
                </Button>
              ))}
            </fieldset>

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
              variant="outline"
              size="icon"
              className="size-8 shrink-0 bg-background"
              aria-label={t('extensions.installFromFile')}
              title={t('extensions.installFromFile')}
              onClick={() => fileInputRef.current?.click()}
            >
              <FolderOpen className="size-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0 bg-background"
              aria-label={t('extensions.loadUnpacked')}
              title={t('extensions.loadUnpacked')}
              disabled={installingUnpacked || !bridge}
              onClick={() => void onLoadUnpacked()}
            >
              <FolderCode className="size-3.5" aria-hidden />
            </Button>
          </div>

          {reloadNeeded ? (
            <Alert variant="warning" className="py-2">
              <RefreshCw aria-hidden />
              <AlertTitle className="text-xs">{t('extensions.reloadTitle')}</AlertTitle>
              <AlertDescription className="flex flex-col gap-1.5 text-xs">
                <span>{t('extensions.reloadRequired')}</span>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 w-fit"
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
            <Alert variant="destructive" className="min-w-0 py-2">
              <AlertTitle className="text-xs">{t('extensions.installFailed')}</AlertTitle>
              <AlertDescription className="min-w-0 overflow-hidden break-words text-xs [overflow-wrap:anywhere]">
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
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 shadow-sm">
                <Blocks className="size-5 text-muted-foreground" aria-hidden />
              </div>
              <h3 className="font-medium text-foreground text-sm">
                {t('extensions.selectHintTitle')}
              </h3>
              <p className="mt-1 text-muted-foreground text-xs leading-relaxed">
                {t('extensions.selectHintBody')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
