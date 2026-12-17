import { useIdeTranslation } from '@4d/ide-host'
import { Button, cn, Popover, PopoverContent, PopoverTrigger, ScrollArea } from '@4d/ui'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Star,
} from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import {
  IDE_RELEASES_INDEX_URL,
  type IdeReleaseRef,
  listIdeReleases,
  normalizeIdeVersion,
} from '../lib/ide-releases'
import { type IdeUpdaterPhase, useIdeUpdaterStore } from '../store/ide-updater'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

function formatCheckedAt(timestamp: number | null, fallback: string): string {
  if (!timestamp) return fallback
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    return fallback
  }
}

function formatPublishedAt(iso: string | null): string | null {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return null
  }
}

/** Geometrically centered ring; Lucide Loader2’s arc wobbles when spun. */
function BusySpinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current',
        className
      )}
      aria-hidden
    />
  )
}

function TriggerIcon({ phase }: { phase: IdeUpdaterPhase }) {
  const className = 'h-3 w-3'
  if (phase === 'checking' || phase === 'downloading') {
    return <BusySpinner />
  }
  if (phase === 'ready') return <RefreshCw className={className} />
  if (phase === 'available') return <Download className={className} />
  if (phase === 'up-to-date') return <CheckCircle2 className={className} />
  if (phase === 'skipped') return <SkipForward className={className} />
  if (phase === 'error') return <AlertTriangle className={className} />
  return <Sparkles className={className} />
}

function triggerChrome(phase: IdeUpdaterPhase): {
  variant: 'default' | 'ghost' | 'secondary'
  className: string
} {
  switch (phase) {
    case 'ready':
      return {
        variant: 'default',
        className: 'font-medium shadow-sm',
      }
    case 'available':
    case 'downloading':
    case 'checking':
      return {
        variant: 'secondary',
        className: 'text-foreground',
      }
    case 'error':
      return {
        variant: 'secondary',
        className: 'text-destructive',
      }
    default:
      return {
        variant: 'ghost',
        className: 'text-muted-foreground',
      }
  }
}

/**
 * Status-bar control for IDE desktop auto-updates — mirrors Data Explorer’s
 * footer updater (version cards, catalog, last-checked).
 */
export function IdeUpdateStatusControl() {
  const { t } = useIdeTranslation()
  const [open, setOpen] = useState(false)
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [releases, setReleases] = useState<IdeReleaseRef[] | null>(null)
  const [releasesError, setReleasesError] = useState<string | null>(null)
  const [releasesLoading, setReleasesLoading] = useState(false)
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  )

  const phase = useIdeUpdaterStore((s) => s.phase)
  const currentVersion = useIdeUpdaterStore((s) => s.currentVersion)
  const latestVersion = useIdeUpdaterStore((s) => s.latestVersion)
  const channelLatestVersion = useIdeUpdaterStore((s) => s.channelLatestVersion)
  const releaseNotes = useIdeUpdaterStore((s) => s.releaseNotes)
  const progress = useIdeUpdaterStore((s) => s.progress)
  const error = useIdeUpdaterStore((s) => s.error)
  const lastCheckedAt = useIdeUpdaterStore((s) => s.lastCheckedAt)
  const skippedVersion = useIdeUpdaterStore((s) => s.skippedVersion)
  const installingVersion = useIdeUpdaterStore((s) => s.installingVersion)
  const checkForUpdates = useIdeUpdaterStore((s) => s.checkForUpdates)
  const installUpdate = useIdeUpdaterStore((s) => s.installUpdate)
  const installVersion = useIdeUpdaterStore((s) => s.installVersion)
  const relaunch = useIdeUpdaterStore((s) => s.relaunchApp)
  const skipUpdate = useIdeUpdaterStore((s) => s.skipUpdate)
  const unskipUpdate = useIdeUpdaterStore((s) => s.unskipUpdate)

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const loadReleases = useEffectEvent(async () => {
    setReleasesLoading(true)
    setReleasesError(null)
    try {
      const list = await listIdeReleases()
      setReleases(list)
    } catch (err) {
      setReleasesError(err instanceof Error ? err.message : String(err))
    } finally {
      setReleasesLoading(false)
    }
  })

  useEffect(() => {
    if (!online || !catalogOpen || releases) return
    void loadReleases()
  }, [catalogOpen, online, releases])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      if (online) checkForUpdates()
    } else {
      setCatalogOpen(false)
      setQuery('')
    }
  }

  const chrome = triggerChrome(phase)
  const busy = phase === 'checking' || phase === 'downloading'
  const offline = !online
  const offlineHint = offline ? t('updater.requiresInternet') : undefined
  const displayCurrent = normalizeIdeVersion(currentVersion || '')
  const channelLatest = channelLatestVersion ?? latestVersion ?? null
  const onLatest =
    phase === 'up-to-date' ||
    (Boolean(channelLatest) &&
      normalizeIdeVersion(displayCurrent) === normalizeIdeVersion(channelLatest ?? ''))
  const showInstallLatest =
    Boolean(channelLatest) &&
    !onLatest &&
    phase !== 'ready' &&
    phase !== 'downloading' &&
    phase !== 'checking'
  const percent =
    progress?.contentLength != null && progress.contentLength > 0
      ? Math.min(100, Math.round((progress.downloaded / progress.contentLength) * 100))
      : null

  const triggerLabel =
    phase === 'ready'
      ? t('updater.toolbarRestart')
      : phase === 'downloading'
        ? t('updater.toolbarDownloading')
        : phase === 'available'
          ? t('updater.toolbarUpdate')
          : phase === 'skipped'
            ? t('updater.toolbarSkipped')
            : phase === 'up-to-date'
              ? t('updater.toolbarUpToDate')
              : phase === 'checking'
                ? t('updater.toolbarChecking')
                : phase === 'error'
                  ? t('updater.toolbarError')
                  : t('updater.toolbarIdle')

  const triggerAria =
    phase === 'available' && latestVersion
      ? t('updater.toolbarUpdateAria', { version: latestVersion })
      : phase === 'ready' && latestVersion
        ? t('updater.toolbarRestartAria', { version: latestVersion })
        : phase === 'downloading' && (installingVersion || latestVersion)
          ? t('updater.toolbarDownloadingAria', {
              version: installingVersion ?? latestVersion ?? '',
            })
          : phase === 'skipped' && (skippedVersion || latestVersion)
            ? t('updater.toolbarSkippedAria', {
                version: skippedVersion ?? latestVersion ?? '',
              })
            : t('updater.toolbarIdleAria')

  const statusTitle =
    phase === 'ready'
      ? t('updater.updateReadyTitle')
      : phase === 'checking'
        ? t('updater.checkingTitle')
        : phase === 'downloading'
          ? t('updater.downloadingTitle')
          : phase === 'up-to-date'
            ? t('updater.upToDateTitle')
            : phase === 'error'
              ? t('updater.updateFailedTitle')
              : phase === 'skipped'
                ? t('updater.skippedTitle', {
                    version: skippedVersion ?? latestVersion ?? '',
                  })
                : phase === 'available'
                  ? t('updater.versionAvailableTitle', {
                      version: latestVersion ?? '',
                    })
                  : t('updater.idleTitle')

  const statusDescription =
    phase === 'ready'
      ? t('updater.updateReadyDescription')
      : phase === 'checking'
        ? t('updater.checkingDescription')
        : phase === 'downloading'
          ? installingVersion
            ? t('updater.downloadingVersionDescription', {
                version: installingVersion,
              })
            : t('updater.downloadingDescription')
          : phase === 'up-to-date'
            ? t('updater.upToDatePickDescription')
            : phase === 'error'
              ? t('updater.updateFailedDescription')
              : phase === 'skipped'
                ? t('updater.skippedDescription')
                : phase === 'available'
                  ? t('updater.versionAvailableDescription', {
                      currentVersion: displayCurrent,
                    })
                  : t('updater.idlePickDescription')

  const progressLabel =
    phase === 'checking'
      ? t('updater.checkingStatus')
      : percent != null
        ? t('updater.downloadingPercent', { percent: String(percent) })
        : progress
          ? t('updater.downloadingBytes', {
              downloaded: formatBytes(progress.downloaded),
            })
          : t('updater.startingDownload')

  const checkedLabel = formatCheckedAt(lastCheckedAt, t('updater.neverChecked'))
  const q = query.trim().toLowerCase()
  const filteredReleases =
    releases?.filter((r) => {
      if (!q) return true
      return r.version.toLowerCase().includes(q) || r.tag.toLowerCase().includes(q)
    }) ?? []

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={chrome.variant}
          size="xs"
          className={cn('relative h-5 gap-1.5 px-1.5 text-[11px]', chrome.className)}
          aria-label={triggerAria}
          aria-expanded={open}
          title={t('updater.toolbarTooltip')}
        >
          <TriggerIcon phase={phase} />
          <span className="hidden sm:inline">{triggerLabel}</span>
          {phase === 'available' && latestVersion ? (
            <span className="text-primary font-mono tabular-nums">v{latestVersion}</span>
          ) : null}
          {phase === 'skipped' && (skippedVersion || latestVersion) ? (
            <span className="font-mono tabular-nums line-through opacity-70">
              v{skippedVersion ?? latestVersion}
            </span>
          ) : null}
          {phase === 'available' ? (
            <span
              className="bg-primary absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full"
              aria-hidden
            />
          ) : null}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="border-border/70 w-[22.5rem] overflow-hidden p-0 shadow-lg"
      >
        <div className="bg-primary/10 relative overflow-hidden px-4 pt-4 pb-3">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                'radial-gradient(ellipse at 12% 0%, color-mix(in oklab, var(--primary) 35%, transparent), transparent 55%)',
            }}
            aria-hidden
          />
          <div className="relative flex items-start gap-3">
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border shadow-sm',
                phase === 'error'
                  ? 'border-destructive/30 bg-destructive/10 text-destructive'
                  : phase === 'up-to-date' || phase === 'ready'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                    : 'border-primary/30 bg-primary/10 text-primary'
              )}
            >
              <TriggerIcon phase={phase} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm/snug font-medium tracking-tight">{statusTitle}</p>
              <p className="text-muted-foreground text-xs/relaxed">{statusDescription}</p>
            </div>
          </div>

          <div className="relative mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="border-border/60 bg-background/80 rounded-md border px-2.5 py-2">
              <p className="text-muted-foreground text-[10px] tracking-wide uppercase">
                {t('updater.currentLabel')}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums">
                {displayCurrent || '—'}
              </p>
            </div>
            <ArrowRight className="text-muted-foreground/70 h-3.5 w-3.5 shrink-0" aria-hidden />
            <div
              className={cn(
                'rounded-md border px-2.5 py-2',
                onLatest
                  ? 'border-emerald-500/25 bg-emerald-500/5'
                  : 'border-primary/25 bg-primary/5'
              )}
            >
              <p
                className={cn(
                  'text-[10px] tracking-wide uppercase',
                  onLatest ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary'
                )}
              >
                {t('updater.latestLabel')}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums">
                {channelLatest ?? '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 px-4 py-3">
          {phase === 'available' && releaseNotes ? (
            <div className="space-y-1">
              <p className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
                {t('updater.releaseNotes')}
              </p>
              <div className="border-border/60 bg-muted/25 text-muted-foreground max-h-16 overflow-y-auto rounded-md border px-2.5 py-2 text-[11px]/relaxed whitespace-pre-wrap">
                {releaseNotes}
              </div>
            </div>
          ) : null}

          {phase === 'downloading' || phase === 'checking' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="text-muted-foreground">{progressLabel}</span>
                {phase === 'downloading' && percent != null ? (
                  <span className="font-mono tabular-nums">{percent}%</span>
                ) : null}
              </div>
              <div className="bg-muted relative h-1.5 w-full overflow-hidden rounded-full">
                {phase === 'downloading' && percent != null ? (
                  <div
                    className="updater-progress-determinate h-full rounded-full transition-[width] duration-300 ease-out"
                    style={{ width: `${percent}%` }}
                  />
                ) : (
                  <div className="updater-progress-indeterminate bg-primary absolute inset-y-0 w-1/3 rounded-full" />
                )}
              </div>
            </div>
          ) : null}

          {phase === 'ready' ? (
            <p className="border-border/60 bg-muted/25 text-muted-foreground rounded-md border px-2.5 py-2 text-[11px]/relaxed">
              {t('updater.restartHint')}
            </p>
          ) : null}

          {phase === 'error' && error ? (
            <p className="border-destructive/35 bg-destructive/10 text-destructive rounded-md border px-2.5 py-2 text-[11px]/relaxed">
              {error}
            </p>
          ) : null}

          {showInstallLatest ? (
            <Button
              type="button"
              size="sm"
              className="h-8 w-full justify-between text-[11px]"
              title={offlineHint}
              onClick={() => {
                if (phase === 'skipped' && skippedVersion === channelLatest) {
                  installUpdate()
                } else if (latestVersion === channelLatest) {
                  installUpdate()
                } else if (channelLatest) {
                  installVersion(channelLatest)
                }
              }}
              disabled={busy || !online}
            >
              <span className="inline-flex items-center gap-1.5">
                <Star className="size-3.5 fill-current" />
                {t('updater.installLatest')}
              </span>
              <span className="font-mono tabular-nums opacity-90">v{channelLatest}</span>
            </Button>
          ) : null}

          {phase === 'ready' ? (
            <Button type="button" size="sm" className="h-8 w-full text-[11px]" onClick={relaunch}>
              <RefreshCw className="size-3" />
              {t('updater.restartNow')}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-full justify-between text-[11px]"
            title={offlineHint}
            onClick={() => setCatalogOpen((v) => !v)}
            disabled={(busy && phase === 'downloading') || !online}
            aria-expanded={catalogOpen}
          >
            <span className="inline-flex items-center gap-1.5">
              {catalogOpen ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
              {t('updater.browseVersions')}
            </span>
            {catalogOpen ? (
              <span className="text-muted-foreground">{t('updater.hideCatalog')}</span>
            ) : null}
          </Button>

          {catalogOpen ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
                  {t('updater.versionCatalog')}
                </p>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground text-[10px] underline-offset-2 hover:underline"
                  onClick={() => void loadReleases()}
                  disabled={releasesLoading || busy || !online}
                  title={offlineHint}
                >
                  {t('updater.refreshCatalog')}
                </button>
              </div>

              <div className="relative">
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('updater.searchVersions')}
                  className="border-border/70 bg-background ring-offset-background placeholder:text-muted-foreground/70 focus-visible:ring-ring h-7 w-full rounded-md border pr-2.5 pl-7 text-[11px] outline-none focus-visible:ring-2"
                  disabled={busy}
                />
              </div>

              <div className="border-border/70 overflow-hidden rounded-md border">
                {releasesLoading && !releases ? (
                  <div className="text-muted-foreground flex items-center gap-2 px-3 py-4 text-[11px]">
                    <BusySpinner className="size-3" />
                    {t('updater.loadingCatalog')}
                  </div>
                ) : releasesError ? (
                  <div className="space-y-2 px-3 py-3">
                    <p className="text-destructive text-[11px]">{releasesError}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px]"
                      onClick={() => void loadReleases()}
                      disabled={offline}
                      title={offlineHint}
                    >
                      <RotateCcw className="size-3" />
                      {t('updater.retry')}
                    </Button>
                  </div>
                ) : filteredReleases.length === 0 ? (
                  <p className="text-muted-foreground px-3 py-4 text-center text-[11px]">
                    {t('updater.noVersions')}
                  </p>
                ) : (
                  <ScrollArea className="h-40">
                    <ul className="divide-border/60 divide-y">
                      {filteredReleases.map((release) => {
                        const isCurrent =
                          normalizeIdeVersion(release.version) ===
                          normalizeIdeVersion(displayCurrent)
                        const isChannelLatest =
                          channelLatest != null &&
                          normalizeIdeVersion(release.version) ===
                            normalizeIdeVersion(channelLatest)
                        const published = formatPublishedAt(release.publishedAt)
                        const installingThis =
                          installingVersion != null &&
                          normalizeIdeVersion(installingVersion) ===
                            normalizeIdeVersion(release.version) &&
                          (phase === 'downloading' || phase === 'checking')

                        return (
                          <li key={release.tag}>
                            <div
                              className={cn(
                                'flex items-center gap-2 px-2.5 py-1.5 transition-colors',
                                isChannelLatest && 'bg-primary/5',
                                isCurrent && !isChannelLatest && 'bg-muted/30'
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[11px] tabular-nums">
                                    {release.version}
                                  </span>
                                  {isChannelLatest ? (
                                    <span className="bg-primary/15 text-primary rounded px-1 py-px text-[9px] font-medium tracking-wide uppercase">
                                      {t('updater.badgeLatest')}
                                    </span>
                                  ) : null}
                                  {isCurrent ? (
                                    <span className="bg-muted text-muted-foreground rounded px-1 py-px text-[9px] font-medium tracking-wide uppercase">
                                      {t('updater.badgeCurrent')}
                                    </span>
                                  ) : null}
                                </div>
                                {published ? (
                                  <p className="text-muted-foreground mt-0.5 text-[10px]">
                                    {published}
                                  </p>
                                ) : null}
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant={isChannelLatest && !isCurrent ? 'default' : 'outline'}
                                className="h-6 shrink-0 px-2 text-[10px]"
                                disabled={busy || offline}
                                title={offlineHint}
                                onClick={() => {
                                  if (isChannelLatest && latestVersion === release.version) {
                                    installUpdate()
                                  } else {
                                    installVersion(release.version)
                                  }
                                }}
                              >
                                {installingThis ? (
                                  <BusySpinner className="size-3" />
                                ) : (
                                  <Download className="size-3" />
                                )}
                                {isCurrent ? t('updater.reinstall') : t('updater.install')}
                              </Button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </ScrollArea>
                )}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            {phase === 'available' ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-7 text-[11px]"
                onClick={() => {
                  skipUpdate()
                }}
                disabled={busy}
              >
                <SkipForward className="size-3" />
                {t('updater.skipVersion')}
              </Button>
            ) : null}

            {phase === 'skipped' ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => {
                  unskipUpdate()
                }}
                disabled={busy}
              >
                {t('updater.unskip')}
              </Button>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ml-auto h-7 text-[11px]"
              onClick={checkForUpdates}
              disabled={busy || offline}
              title={offlineHint}
            >
              <RotateCcw className="size-3" />
              {phase === 'error' ? t('updater.retry') : t('updater.checkAgain')}
            </Button>
          </div>

          <div className="text-muted-foreground/80 flex items-center justify-between gap-2 text-[10px]">
            <span>{t('updater.lastChecked', { time: checkedLabel })}</span>
            <a
              href={IDE_RELEASES_INDEX_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground underline-offset-2 hover:underline"
            >
              {t('updater.viewOnGitHub')}
            </a>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
