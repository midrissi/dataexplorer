import { useWorkbenchStore } from '@4d/ide-host'
import { Button, cn, Popover, PopoverContent, PopoverTrigger } from '@4d/ui'
import { Lightbulb, Settings } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import {
  getLspStatus,
  type LspStatusSnapshot,
  lspStatusTone,
  subscribeLspStatus,
} from './lsp-status-store'

const OPEN_TOOL4D_SETTINGS = '4d.lsp.openTool4dSettings'

const TONE_ICON: Record<ReturnType<typeof lspStatusTone>, string> = {
  ok: 'text-emerald-500 fill-emerald-500',
  warn: 'text-amber-500 fill-amber-500/70',
  error: 'text-destructive fill-destructive/60',
  idle: 'text-muted-foreground fill-none',
}

const CONNECTION_LABEL: Record<LspStatusSnapshot['connection'], string> = {
  idle: 'Idle',
  disabled: 'Disabled',
  connecting: 'Connecting…',
  connected: 'Connected',
  recovering: 'Recovering…',
  unavailable: 'Unavailable',
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-all text-foreground">{value}</span>
    </div>
  )
}

function tool4dLabel(status: LspStatusSnapshot): string {
  if (status.tool4dOk === false) {
    return status.tool4dPath ? `Invalid — ${status.tool4dPath}` : 'Not found'
  }
  if (!status.tool4dPath) return 'Not configured'
  return status.tool4dVersion ? `${status.tool4dPath} (${status.tool4dVersion})` : status.tool4dPath
}

export function LspStatusIndicator() {
  const status = useSyncExternalStore(subscribeLspStatus, getLspStatus, getLspStatus)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const tone = lspStatusTone(status)
  const summary = CONNECTION_LABEL[status.connection]
  const lit = tone === 'ok' || tone === 'warn'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-6 items-center gap-1 rounded px-1.5',
            'text-[11px] text-muted-foreground transition-colors',
            'hover:bg-muted hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
          aria-label={`Language server: ${summary}`}
          title={`Language server: ${summary}`}
        >
          <Lightbulb
            className={cn(
              'size-3.5 shrink-0 transition-[filter,color]',
              TONE_ICON[tone],
              lit && 'drop-shadow-[0_0_4px_currentColor]'
            )}
            aria-hidden
          />
          <span className="hidden sm:inline">LSP</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-80 space-y-3 p-3">
        <p className="font-medium text-foreground text-xs">4D Language Server</p>
        <div className="space-y-1.5">
          <DetailRow label="Status" value={summary} />
          {status.detail ? <DetailRow label="Detail" value={status.detail} /> : null}
          <DetailRow label="tool4d" value={tool4dLabel(status)} />
          {status.sessionId ? (
            <DetailRow label="Session" value={status.sessionId.slice(0, 8)} />
          ) : null}
          {status.port != null ? <DetailRow label="Port" value={String(status.port)} /> : null}
        </div>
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
          Open tool4d settings
        </Button>
      </PopoverContent>
    </Popover>
  )
}
