import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  SegmentedControl,
  useConfirm,
} from '@4d/ui'
import { Blocks, FolderCode, FolderOpen, Loader2, RefreshCw, Search } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
import { configurationStore } from '../services/configuration-store'
import {
  type ExtensionCatalogEntry,
  getExtensionCatalog,
  setExtensionCatalog,
  toCatalogEntry,
} from '../services/extension-catalog'
import { collectDependentsToDisable, collectDepsToEnable } from '../services/extension-dependencies'
import { resolveExtensionText } from '../services/extension-i18n'
import {
  type InstallRequirement,
  resolveInstallRequirements,
  resolveSetupInitialValues,
} from '../services/extension-install-requirements'
import {
  clearUnpackedExtension,
  installUserExtension,
  parsePreparedExtensionJson,
  parseUserExtensionPackageBytes,
  setExtensionEnabled,
  setUnpackedExtension,
  type UserExtensionPackage,
  uninstallUserExtension,
} from '../services/extension-state-store'
import { extractPackedExtensionInstallRoot } from '../services/extract-packed-extension'
import { ExtensionInstallReviewDialog } from './extension-install-review-dialog'
import { ExtensionManagerDetail } from './extension-manager-detail'
import { ExtensionManagerList } from './extension-manager-list'
import { useExtensionCatalog } from './use-extension-catalog'
import { useWorkbenchStore } from './workbench-store'

type StatusFilter = 'all' | 'enabled' | 'disabled'

type PendingInstall =
  | {
      kind: 'packed'
      pkg: UserExtensionPackage
      requirements: InstallRequirement[]
      initialSetupValues: Record<string, unknown>
    }
  | {
      kind: 'unpacked'
      pkg: UserExtensionPackage
      folderPath: string
      requirements: InstallRequirement[]
      initialSetupValues: Record<string, unknown>
    }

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
  const [installingPacked, setInstallingPacked] = useState(false)
  const [pendingInstall, setPendingInstall] = useState<PendingInstall | null>(null)
  const [installBusy, setInstallBusy] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const showInstallOverlay = installingUnpacked || installingPacked || installBusy
  const installOverlayLabel = installingUnpacked
    ? t('extensions.preparingUnpacked')
    : t('extensions.installing')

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
        getExtensionCatalog().map((item) => (flipSet.has(item.id) ? { ...item, enabled } : item))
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

  const finishInstall = useCallback(
    async (
      pkg: UserExtensionPackage,
      options: {
        unpackedPath?: string
        setupValues?: Record<string, unknown>
        skipSetup?: boolean
      } = {}
    ) => {
      if (getExtensionCatalog().some((entry) => entry.id === pkg.id && entry.builtin)) {
        throw new Error(t('extensions.cannotOverwriteBuiltin'))
      }

      const report = resolveInstallRequirements(pkg, getExtensionCatalog())
      if (report.blocked) {
        throw new Error(
          report.requirements
            .filter((item) => item.blocking)
            .map((item) =>
              item.kind === 'environment'
                ? t(item.title, item.descriptionParams)
                : item.descriptionKey
                  ? t(item.descriptionKey, item.descriptionParams)
                  : item.title
            )
            .join('; ')
        )
      }

      for (const item of report.requirements) {
        if (item.kind === 'dependency') {
          const depId = item.id.replace(/^dep:/, '')
          setExtensionEnabled(depId, true)
        }
      }

      if (!options.skipSetup && options.setupValues) {
        for (const [key, value] of Object.entries(options.setupValues)) {
          const fullKey = key.includes('.') ? key : `${pkg.id}.${key}`
          await configurationStore.update(fullKey, value, 'user')
        }
      }

      if (options.unpackedPath) {
        setUnpackedExtension({ id: pkg.id, folderPath: options.unpackedPath })
      } else {
        clearUnpackedExtension(pkg.id)
        if (bridge && (pkg.binaries || pkg.contributes.executables?.length)) {
          await extractPackedExtensionInstallRoot(bridge, pkg)
        }
      }

      // Unpacked installs resolve helpers from the folder; drop embedded binaries so
      // localStorage can store the package (sidecar binaries are tens of MB).
      const stored: UserExtensionPackage = options.unpackedPath
        ? { ...pkg, binaries: undefined }
        : pkg

      installUserExtension(stored)
      setExtensionEnabled(pkg.id, true)

      const next = [
        ...getExtensionCatalog().map((entry) => {
          if (
            report.requirements.some(
              (item) => item.kind === 'dependency' && item.id === `dep:${entry.id}`
            )
          ) {
            return { ...entry, enabled: true }
          }
          return entry
        }),
      ].filter((entry) => entry.id !== pkg.id)

      next.push(
        toCatalogEntry(pkg, {
          builtin: false,
          required: false,
          enabled: true,
          unpackedPath: options.unpackedPath,
        })
      )
      setExtensionCatalog(next)
      setSelectedId(pkg.id)
      markReload()
    },
    [bridge, markReload, t]
  )

  const onInstallFile = async (file: File) => {
    setInstallError(null)
    setReviewError(null)
    setInstallingPacked(true)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const pkg = await parseUserExtensionPackageBytes(bytes)
      const report = resolveInstallRequirements(pkg, getExtensionCatalog())
      if (!report.needsReview) {
        await finishInstall(pkg)
        return
      }
      setPendingInstall({
        kind: 'packed',
        pkg,
        requirements: report.requirements,
        initialSetupValues: resolveSetupInitialValues(pkg.id, report.requirements, pkg),
      })
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error))
    } finally {
      setInstallingPacked(false)
    }
  }

  const onLoadUnpacked = async () => {
    setInstallError(null)
    setReviewError(null)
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
      const folderPath = folder.replace(/\\/g, '/').replace(/\/+$/, '')
      const report = resolveInstallRequirements(pkg, getExtensionCatalog())
      if (!report.needsReview) {
        await finishInstall(pkg, { unpackedPath: folderPath })
        return
      }
      setPendingInstall({
        kind: 'unpacked',
        pkg,
        folderPath,
        requirements: report.requirements,
        initialSetupValues: resolveSetupInitialValues(pkg.id, report.requirements, pkg),
      })
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error))
    } finally {
      setInstallingUnpacked(false)
    }
  }

  return (
    <div className="bg-background relative flex h-full min-h-0 overflow-hidden">
      <ConfirmDialog />
      {showInstallOverlay ? (
        <div
          className="bg-background/80 absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 backdrop-blur-[1px]"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <Loader2 className="text-primary size-5 animate-spin" aria-hidden />
          <p className="text-foreground text-xs font-medium">{installOverlayLabel}</p>
          <p className="text-muted-foreground max-w-xs px-4 text-center text-[11px]">
            {t('extensions.installProgressHint')}
          </p>
        </div>
      ) : null}
      {pendingInstall ? (
        <ExtensionInstallReviewDialog
          key={pendingInstall.pkg.id}
          open
          pkg={pendingInstall.pkg}
          requirements={pendingInstall.requirements}
          initialSetupValues={pendingInstall.initialSetupValues}
          busy={installBusy}
          error={reviewError}
          onCancel={() => {
            if (installBusy) return
            setPendingInstall(null)
            setReviewError(null)
          }}
          onConfirm={(result) => {
            void (async () => {
              setInstallBusy(true)
              setReviewError(null)
              try {
                await finishInstall(pendingInstall.pkg, {
                  unpackedPath:
                    pendingInstall.kind === 'unpacked' ? pendingInstall.folderPath : undefined,
                  setupValues: result.setupValues,
                  skipSetup: result.skipSetup,
                })
                setPendingInstall(null)
              } catch (error) {
                setReviewError(error instanceof Error ? error.message : String(error))
              } finally {
                setInstallBusy(false)
              }
            })()
          }}
        />
      ) : null}
      <nav
        className="border-border/70 bg-muted/10 flex w-[min(22rem,40%)] min-w-0 shrink-0 flex-col border-r"
        aria-label={t('extensions.title')}
      >
        <div className="border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1.5">
          <Blocks className="text-muted-foreground h-3.5 w-3.5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1 text-xs font-medium">{t('extensions.title')}</p>
          {counts.all > 0 ? (
            <span className="bg-background/80 text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
              {counts.all}
            </span>
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            accept=".4de,.4dext,application/gzip"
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
            className="text-muted-foreground size-6 shrink-0"
            aria-label={t('extensions.installFromFile')}
            title={t('extensions.installFromFile')}
            disabled={showInstallOverlay}
            onClick={() => fileInputRef.current?.click()}
          >
            {installingPacked ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <FolderOpen className="size-3.5" aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-6 shrink-0"
            aria-label={t('extensions.loadUnpacked')}
            title={t('extensions.loadUnpacked')}
            disabled={showInstallOverlay || !bridge}
            onClick={() => void onLoadUnpacked()}
          >
            {installingUnpacked ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <FolderCode className="size-3.5" aria-hidden />
            )}
          </Button>
        </div>

        <div className="border-border/50 bg-muted/15 space-y-1.5 border-b px-2 py-1.5">
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-1.5 size-3 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('extensions.searchPlaceholder')}
              className="border-border/60 bg-background/80 h-6 pl-6 text-[11px]"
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
              <AlertDescription className="min-w-0 overflow-hidden text-[10px] [overflow-wrap:anywhere] break-words">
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

      <div className="bg-background min-w-0 flex-1">
        {selected ? (
          <ExtensionManagerDetail
            key={selected.id}
            entry={selected}
            onToggle={(enabled) => onToggle(selected, enabled)}
            onUninstall={() => onUninstall(selected)}
          />
        ) : (
          <div className="relative flex h-full items-center justify-center overflow-hidden px-6">
            <div className="fade-in-0 animate-in flex max-w-sm flex-col items-center text-center duration-200">
              <div className="border-border/60 bg-muted/25 mb-3 flex size-10 items-center justify-center rounded-md border shadow-xs">
                <Blocks className="text-muted-foreground size-4" aria-hidden />
              </div>
              <h3 className="text-foreground text-xs font-medium">
                {t('extensions.selectHintTitle')}
              </h3>
              <p className="text-muted-foreground mt-1 text-[11px] leading-relaxed">
                {t('extensions.selectHintBody')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
