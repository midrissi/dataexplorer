import { useExtensionTranslation, useWorkbenchStore } from '@4d/ide-host'
import { Button, cn, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { Loader2, Play, Settings } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import {
  getLspStatus,
  type LspStatusSnapshot,
  lspStatusTone,
  subscribeLspStatus,
} from './lsp-status-store'

const OPEN_TOOL4D_SETTINGS = '4d.lsp.openTool4dSettings'
const START_TOOL4D_SESSION = '4d.lsp.startSession'

const TONE_DOT: Record<ReturnType<typeof lspStatusTone>, string> = {
  ok: 'bg-emerald-500 shadow-[0_0_6px_1px_rgba(16,185,129,0.85)]',
  warn: 'bg-amber-500 shadow-[0_0_6px_1px_rgba(245,158,11,0.7)]',
  error: 'bg-destructive shadow-[0_0_6px_1px_rgba(239,68,68,0.55)]',
  idle: 'bg-muted-foreground/40 shadow-none',
}

const CONNECTION_LABEL: Record<LspStatusSnapshot['connection'], string> = {
  idle: 'status.idle',
  disabled: 'status.disabled',
  connecting: 'status.connecting',
  connected: 'status.connected',
  recovering: 'status.recovering',
  unavailable: 'status.unavailable',
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-all text-foreground">{value}</span>
    </div>
  )
}

function tool4dLabel(
  status: LspStatusSnapshot,
  t: (key: string, params?: Record<string, string>) => string
): string {
  if (status.tool4dOk === false) {
    return status.tool4dPath
      ? t('status.invalidPath', { path: status.tool4dPath })
      : t('status.notFound')
  }
  if (!status.tool4dPath) return t('status.notConfigured')
  return status.tool4dVersion ? `${status.tool4dPath} (${status.tool4dVersion})` : status.tool4dPath
}

export function LspStatusIndicator() {
  const t = useExtensionTranslation('4d.lsp')
  const status = useSyncExternalStore(subscribeLspStatus, getLspStatus, getLspStatus)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const project = useWorkbenchStore((s) => s.project)
  const [starting, setStarting] = useState(false)
  const tone = lspStatusTone(status)
  const busy = starting || status.connection === 'connecting' || status.connection === 'recovering'
  const summary = busy
    ? status.connection === 'recovering'
      ? t(CONNECTION_LABEL.recovering)
      : t(CONNECTION_LABEL.connecting)
    : t(CONNECTION_LABEL[status.connection])
  const canStart =
    Boolean(project) && !busy && status.connection !== 'connected' && status.tool4dOk !== false
  const showStart = status.connection !== 'connected' || busy

  async function startSession() {
    setStarting(true)
    try {
      await executeCommand(START_TOOL4D_SESSION)
    } finally {
      setStarting(false)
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
              className={cn('size-2 shrink-0 rounded-full transition-shadow', TONE_DOT[tone])}
              aria-hidden
            />
          )}
          <span className="hidden sm:inline">LSP</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-80 space-y-3 p-3">
        <p className="font-medium text-foreground text-xs">{t('status.title')}</p>
        <div className="space-y-1.5">
          <DetailRow label={t('status.status')} value={summary} />
          {status.detail ? <DetailRow label={t('status.detail')} value={status.detail} /> : null}
          <DetailRow label="tool4d" value={tool4dLabel(status, t)} />
          {status.sessionId ? (
            <DetailRow label={t('status.session')} value={status.sessionId.slice(0, 8)} />
          ) : null}
          {status.port != null ? (
            <DetailRow label={t('status.port')} value={String(status.port)} />
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          {showStart ? (
            <Button
              type="button"
              size="sm"
              className="h-7 w-full gap-1.5 text-[11px]"
              disabled={!canStart}
              title={
                !project
                  ? t('status.openProjectFirst')
                  : status.tool4dOk === false
                    ? t('status.fixTool4dPath')
                    : undefined
              }
              onClick={() => void startSession()}
            >
              {busy ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
              {busy ? t('status.starting') : t('status.start')}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 w-full gap-1.5 text-[11px]"
            onClick={() => {
              void executeCommand(OPEN_TOOL4D_SETTINGS)
            }}
          >
            <Settings className="size-3" />
            {t('status.openSettings')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
