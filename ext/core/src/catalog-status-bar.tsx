import { Button, cn } from '@4d/ui'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import type { CatalogCacheSnapshot } from './catalog-cache'
import type { CatalogErrorCode } from './project-catalog'

type Props = {
  snapshot: CatalogCacheSnapshot
  onReload: () => void
  t: (key: string, params?: Record<string, string>) => string
  className?: string
}

function errorMessage(
  t: Props['t'],
  code: CatalogErrorCode | null,
  detail: string | null
): string {
  switch (code) {
    case 'no-project':
      return t('catalog.error.noProject')
    case 'lsp-unavailable':
      return t('catalog.error.lspUnavailable')
    case 'method-not-found':
      return t('catalog.error.methodNotFound')
    case 'request-failed':
      return detail
        ? t('catalog.error.requestFailedDetail', { detail })
        : t('catalog.error.requestFailed')
    default:
      return t('catalog.error.requestFailed')
  }
}

export function CatalogStatusBar({ snapshot, onReload, t, className }: Props) {
  const loading = snapshot.status === 'loading'
  const showError = snapshot.status === 'error'

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 border-border/60 border-b px-2.5 py-1 text-[11px]',
        showError ? 'bg-destructive/5' : 'bg-muted/15',
        className
      )}
    >
      {loading ? (
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-muted-foreground">
          <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />
          <span className="truncate">{t('catalog.loading')}</span>
        </p>
      ) : showError ? (
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-destructive" role="alert">
          <AlertCircle className="size-3 shrink-0" aria-hidden />
          <span className="truncate">
            {errorMessage(t, snapshot.errorCode, snapshot.errorDetail)}
          </span>
        </p>
      ) : (
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-muted-foreground">
          <CheckCircle2
            className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden
          />
          <span className="truncate">{t('catalog.ready')}</span>
        </p>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 shrink-0 gap-1 px-1.5 text-[11px] text-muted-foreground"
        onClick={onReload}
        disabled={loading}
        aria-label={t('catalog.reload')}
      >
        <RefreshCw className={cn('size-3', loading && 'animate-spin')} aria-hidden />
        {t('catalog.reload')}
      </Button>
    </div>
  )
}
