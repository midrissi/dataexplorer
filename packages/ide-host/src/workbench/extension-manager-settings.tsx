import { Alert, AlertDescription, AlertTitle, Button, cn, Input } from '@4d/ui'
import { Blocks, FolderOpen, RefreshCw, Search } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import {
  type ExtensionCatalogEntry,
  getExtensionCatalog,
  setExtensionCatalog,
  toCatalogEntry,
} from '../services/extension-catalog'
import {
  installUserExtension,
  parseUserExtensionPackageBytes,
  setExtensionEnabled,
  uninstallUserExtension,
} from '../services/extension-state-store'
import { ExtensionManagerDetail } from './extension-manager-detail'
import { ExtensionManagerList } from './extension-manager-list'
import { useExtensionCatalog } from './use-extension-catalog'
import { useWorkbenchStore } from './workbench-store'

type StatusFilter = 'all' | 'enabled' | 'disabled'

export function ExtensionManagerSettings() {
  const { t } = useIdeTranslation()
  const catalog = useExtensionCatalog()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [installError, setInstallError] = useState<string | null>(null)
  const [reloadNeeded, setReloadNeeded] = useState(false)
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
    uninstallUserExtension(entry.id)
    setExtensionCatalog(getExtensionCatalog().filter((item) => item.id !== entry.id))
    if (selectedId === entry.id) setSelectedId(null)
    markReload()
  }

  const onInstallFile = async (file: File) => {
    setInstallError(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const pkg = await parseUserExtensionPackageBytes(bytes)
      if (getExtensionCatalog().some((entry) => entry.id === pkg.id && entry.builtin)) {
        throw new Error(t('extensions.cannotOverwriteBuiltin'))
      }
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

  const filters: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: t('extensions.filterAll'), count: counts.all },
    { id: 'enabled', label: t('extensions.filterEnabled'), count: counts.enabled },
    { id: 'disabled', label: t('extensions.filterDisabled'), count: counts.disabled },
  ]

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <header className="shrink-0 space-y-3 border-border border-b bg-muted/20 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-md border border-border bg-background text-primary shadow-xs">
            <Blocks className="size-4" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="font-semibold text-lg tracking-tight">{t('extensions.title')}</h1>
              <span className="text-muted-foreground text-xs tabular-nums">
                {t('extensions.count', { count: String(filtered.length) })}
              </span>
            </div>
            <p className="mt-0.5 max-w-2xl text-muted-foreground text-xs leading-relaxed">
              {t('extensions.description')}
            </p>
          </div>
        </div>

        {reloadNeeded ? (
          <Alert variant="warning">
            <RefreshCw aria-hidden />
            <AlertTitle>{t('extensions.reloadTitle')}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{t('extensions.reloadRequired')}</span>
              <Button
                type="button"
                size="sm"
                onClick={() => void useWorkbenchStore.getState().executeCommand('workbench.reload')}
              >
                {t('extensions.reloadNow')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {installError ? (
          <Alert variant="destructive">
            <AlertTitle>{t('extensions.installFailed')}</AlertTitle>
            <AlertDescription>{installError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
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
          <fieldset
            className="m-0 flex rounded-md border border-border bg-background p-0.5"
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
                  'gap-1 px-2',
                  statusFilter === filter.id && 'bg-muted text-foreground'
                )}
                aria-pressed={statusFilter === filter.id}
                onClick={() => setStatusFilter(filter.id)}
              >
                {filter.label}
                <span className="text-muted-foreground tabular-nums">{filter.count}</span>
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
            size="sm"
            className="h-8 gap-1.5 bg-background"
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderOpen className="size-3.5" aria-hidden />
            {t('extensions.installFromFile')}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <nav
          className="flex w-[min(22rem,40%)] shrink-0 flex-col border-border border-r bg-sidebar/50"
          aria-label={t('extensions.title')}
        >
          <ExtensionManagerList
            entries={filtered}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            onToggle={onToggle}
            onUninstall={onUninstall}
            emptyLabel={t('extensions.empty')}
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
            <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
              <Blocks className="size-8 text-muted-foreground/40" aria-hidden />
              <p className="text-muted-foreground text-sm">{t('extensions.selectHint')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
