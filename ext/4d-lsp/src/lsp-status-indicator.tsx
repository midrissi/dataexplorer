import { useExtensionTranslation, useWorkbenchStore } from '@4d/ide-host'
import {
  Button,
  ClickToCopy,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Cable, FolderOpen, Loader2, Play, RefreshCw, Settings2 } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import {
  getLspStatus,
  type LspStatusSnapshot,
  lspStatusTone,
  subscribeLspStatus,
} from './lsp-status-store'

const OPEN_TOOL4D_SETTINGS = '4d.lsp.openTool4dSettings'
const START_TOOL4D_SESSION = '4d.lsp.startSession'
const PICK_TOOL4D_PATH = '4d.lsp.pickTool4dPath'

const TONE_DOT: Record<ReturnType<typeof lspStatusTone>, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  error: 'bg-destructive',
  idle: 'bg-muted-foreground/40',
}

const TONE_ACCENT: Record<ReturnType<typeof lspStatusTone>, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  error: 'bg-destructive',
  idle: 'bg-muted-foreground/35',
}

const TONE_PILL: Record<ReturnType<typeof lspStatusTone>, string> = {
  ok: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  warn: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  error: 'border-destructive/30 bg-destructive/10 text-destructive',
  idle: 'border-border/70 bg-muted/50 text-muted-foreground',
}

const CONNECTION_LABEL: Record<LspStatusSnapshot['connection'], string> = {
  idle: 'status.idle',
  disabled: 'status.disabled',
  connecting: 'status.connecting',
  connected: 'status.connected',
  recovering: 'status.recovering',
  unavailable: 'status.unavailable',
}

function pathLeaf(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const parts = normalized.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? path
}

function tool4dDisplay(
  status: LspStatusSnapshot,
  t: (key: string, params?: Record<string, string>) => string
): { primary: string; title: string; ok: boolean } {
  if (status.tool4dOk === false) {
    if (status.tool4dPath) {
      return {
        primary: pathLeaf(status.tool4dPath),
        title: t('status.invalidPath', { path: status.tool4dPath }),
        ok: false,
      }
    }
    return { primary: t('status.notFound'), title: t('status.notFound'), ok: false }
  }
  if (!status.tool4dPath) {
    return { primary: t('status.notConfigured'), title: t('status.notConfigured'), ok: false }
  }
  const leaf = pathLeaf(status.tool4dPath)
  const title = status.tool4dVersion
    ? `${status.tool4dPath} (${status.tool4dVersion})`
    : status.tool4dPath
  return { primary: leaf, title, ok: true }
}

function isRedundantDetail(status: LspStatusSnapshot): boolean {
  if (!status.detail) return true
  // Missing tool4d is already shown on the tool4d meta row.
  if (status.tool4dOk === false) return true
  return false
}

function MetaRow({
  label,
  value,
  title,
  copyValue,
  accentClassName,
  muted,
}: {
  label: string
  value: string
  title?: string
  copyValue?: string
  accentClassName?: string
  muted?: boolean
}) {
  return (
    <div
      className={cn(
        'relative flex min-h-6 items-center gap-2 border-border/50 border-b px-2 py-0.5 last:border-b-0',
        'hover:bg-muted/35'
      )}
      title={title ?? value}
    >
      {accentClassName ? (
        <span
          aria-hidden
          className={cn('absolute top-1 bottom-1 left-0 w-0.5 rounded-full', accentClassName)}
        />
      ) : null}
      <span className="inline-flex h-4 min-w-10 shrink-0 items-center justify-center rounded border border-border/60 bg-background/80 px-1 font-semibold text-[9px] text-muted-foreground uppercase leading-none tracking-wide">
        {label}
      </span>
      {copyValue ? (
        <ClickToCopy
          as="span"
          value={copyValue}
          tooltipLabel={copyValue}
          className={cn(
            'min-w-0 flex-1 cursor-pointer truncate font-mono text-[11px] leading-4 outline-none',
            muted ? 'text-muted-foreground' : 'text-foreground/90'
          )}
        >
          {value}
        </ClickToCopy>
      ) : (
        <span
          className={cn(
            'min-w-0 flex-1 truncate font-mono text-[11px] leading-4',
            muted ? 'text-muted-foreground' : 'text-foreground/90'
          )}
        >
          {value}
        </span>
      )}
    </div>
  )
}

export function LspStatusIndicator() {
  const t = useExtensionTranslation('4d.lsp')
  const status = useSyncExternalStore(subscribeLspStatus, getLspStatus, getLspStatus)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const project = useWorkbenchStore((s) => s.project)
  const [starting, setStarting] = useState(false)
  const [picking, setPicking] = useState(false)
  const tone = lspStatusTone(status)
  const busy =
    starting || picking || status.connection === 'connecting' || status.connection === 'recovering'
  const connected = status.connection === 'connected'
  const summary = busy
    ? picking
      ? t('status.choosing')
      : status.connection === 'recovering'
        ? t(CONNECTION_LABEL.recovering)
        : t(CONNECTION_LABEL.connecting)
    : t(CONNECTION_LABEL[status.connection])
  const tool4dMissing = status.tool4dOk === false
  const canStart = Boolean(project) && !busy && status.tool4dOk !== false
  const tool4d = tool4dDisplay(status, t)

  async function startSession() {
    setStarting(true)
    try {
      await executeCommand(START_TOOL4D_SESSION)
    } finally {
      setStarting(false)
    }
  }

  async function chooseTool4d() {
    setPicking(true)
    try {
      await executeCommand(PICK_TOOL4D_PATH)
    } finally {
      setPicking(false)
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-6 items-center gap-1.5 rounded px-1.5',
            'text-[11px] text-muted-foreground transition-colors',
            'hover:bg-muted hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
          aria-label={t('status.aria', { summary })}
          title={t('status.aria', { summary })}
        >
          {busy ? (
            <Loader2 className="size-3 shrink-0 animate-spin text-amber-500" aria-hidden />
          ) : (
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full transition-colors',
                TONE_DOT[tone],
                tone === 'ok' && 'shadow-[0_0_5px_0_rgba(16,185,129,0.75)]'
              )}
              aria-hidden
            />
          )}
          <span className="hidden font-medium tracking-wide sm:inline">LSP</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="top"
        className="w-[19.5rem] overflow-hidden rounded-md border-border/70 bg-muted/10 p-0 shadow-xs"
      >
        {/* Favourites-style chrome header */}
        <div className="flex h-7 items-center gap-1.5 border-border/60 border-b bg-muted/25 px-2">
          <Cable className="size-3 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 truncate font-medium text-[11px]">{t('status.title')}</p>
          <span
            className={cn(
              'inline-flex max-w-[42%] items-center gap-1 truncate rounded border px-1 py-px font-medium text-[9px] tabular-nums',
              busy ? TONE_PILL.warn : TONE_PILL[tone]
            )}
          >
            {busy && !picking ? (
              <Loader2 className="size-2.5 shrink-0 animate-spin" aria-hidden />
            ) : (
              <span
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  busy ? TONE_DOT.warn : TONE_DOT[tone]
                )}
                aria-hidden
              />
            )}
            <span className="truncate">{summary}</span>
          </span>
        </div>

        {/* Dense meta list */}
        <div className="border-border/50 border-b bg-background/40">
          {!isRedundantDetail(status) && status.detail ? (
            <MetaRow
              label={t('status.detail')}
              value={status.detail}
              accentClassName={TONE_ACCENT.error}
              muted
            />
          ) : null}
          <MetaRow
            label="tool4d"
            value={tool4d.primary}
            title={tool4d.title}
            copyValue={status.tool4dPath ?? undefined}
            accentClassName={tool4d.ok ? TONE_ACCENT.ok : TONE_ACCENT.error}
            muted={!tool4d.ok}
          />
          {status.sessionId ? (
            <MetaRow
              label={t('status.session')}
              value={status.sessionId.slice(0, 8)}
              title={status.sessionId}
              copyValue={status.sessionId}
              accentClassName={TONE_ACCENT.idle}
            />
          ) : null}
          {status.port != null ? (
            <MetaRow
              label={t('status.port')}
              value={String(status.port)}
              copyValue={String(status.port)}
              accentClassName={TONE_ACCENT.idle}
            />
          ) : null}
        </div>

        {/* Icon action strip */}
        <div className="flex items-center justify-end gap-0.5 bg-muted/15 px-1.5 py-1">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="iconXs"
                  variant={connected && !busy ? 'outline' : 'default'}
                  className="size-6"
                  disabled={!canStart}
                  aria-label={
                    busy && !picking
                      ? t('status.starting')
                      : !project
                        ? t('status.openProjectFirst')
                        : tool4dMissing
                          ? t('status.fixTool4dPath')
                          : connected
                            ? t('status.restart')
                            : t('status.start')
                  }
                  onClick={() => void startSession()}
                >
                  {busy && !picking ? (
                    <Loader2 className="size-3 animate-spin" aria-hidden />
                  ) : connected ? (
                    <RefreshCw className="size-3" aria-hidden />
                  ) : (
                    <Play className="size-3" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {!project
                  ? t('status.openProjectFirst')
                  : tool4dMissing
                    ? t('status.fixTool4dPath')
                    : busy && !picking
                      ? t('status.starting')
                      : connected
                        ? t('status.restart')
                        : t('status.start')}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="iconXs"
                  variant={tool4dMissing ? 'default' : 'ghost'}
                  className={cn(
                    'size-6',
                    !tool4dMissing && 'text-muted-foreground hover:text-foreground'
                  )}
                  disabled={picking || starting}
                  aria-label={picking ? t('status.choosing') : t('status.chooseTool4d')}
                  onClick={() => void chooseTool4d()}
                >
                  {picking ? (
                    <Loader2 className="size-3 animate-spin" aria-hidden />
                  ) : (
                    <FolderOpen className="size-3" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {picking ? t('status.choosing') : t('status.chooseTool4d')}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="iconXs"
                  variant="ghost"
                  className="size-6 text-muted-foreground hover:text-foreground"
                  aria-label={t('status.openSettings')}
                  onClick={() => {
                    void executeCommand(OPEN_TOOL4D_SETTINGS)
                  }}
                >
                  <Settings2 className="size-3" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t('status.openSettings')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </PopoverContent>
    </Popover>
  )
}
