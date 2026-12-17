import { Alert, AlertDescription, Button, cn } from '@4d/ui'
import { ArrowRight, Database, Info, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { AppBrandIcon } from '~/components/AppBrandIcon'
import { AppearanceControls } from '~/components/AppearanceControls'
import { PullToRefresh } from '~/components/PullToRefresh'
import { useTranslation } from '~/i18n'
import { resolveLucideIcon } from '~/lib/lucide-icon'
import { COLOR_PRESETS, type ColorPreset } from '~/store/settings'
import type { ConnectionConfig } from '~desktop/lib/connection-store'

type MobileConnectionHomeProps = {
  connections: ConnectionConfig[]
  loading: boolean
  submitting: boolean
  onNew: () => void
  onConnect: (connection: ConnectionConfig) => void
  onEdit: (connection: ConnectionConfig) => void
  onDelete: (id: string) => void
  onRefresh: () => void | Promise<void>
}

export function MobileConnectionHome({
  connections,
  loading,
  submitting,
  onNew,
  onConnect,
  onEdit,
  onDelete,
  onRefresh,
}: MobileConnectionHomeProps) {
  const { t } = useTranslation()
  const empty = !loading && connections.length === 0

  return (
    <div className="bg-background flex h-full min-h-0 flex-col">
      <header className="relative z-20 shrink-0 px-5 pt-[max(1.25rem,var(--app-safe-top))] pb-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 shrink-0 shadow-xs" aria-hidden>
            <AppBrandIcon className="h-full w-full" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight">{t('app.title')}</h1>
              <span className="bg-warning/15 text-warning rounded-sm px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase">
                {t('mobile.betaBadge')}
              </span>
            </div>
            <p className="text-muted-foreground text-sm">{t('mobile.subtitle')}</p>
          </div>
        </div>
      </header>

      <PullToRefresh
        disabled={loading || submitting}
        label={t('entity.pullToRefresh')}
        onRefresh={onRefresh}
        className="relative z-0 px-5 pb-3"
      >
        {loading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16">
            <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" aria-hidden />
            <p className="text-muted-foreground text-sm">{t('mobile.loading')}</p>
          </div>
        ) : empty ? (
          <div className="flex flex-1 flex-col items-center justify-center px-2 py-8 text-center">
            <div className="mb-5 h-16 w-16" aria-hidden>
              <AppBrandIcon className="h-full w-full" />
            </div>
            <h2 className="text-foreground max-w-[18rem] text-xl font-semibold tracking-tight">
              {t('connectionScreen.emptyTitle')}
            </h2>
            <p className="text-muted-foreground mt-2 max-w-[20rem] text-sm leading-relaxed">
              {t('connectionScreen.emptyDescription')}
            </p>
            <Button
              type="button"
              className="mt-6 h-12 w-full max-w-sm gap-2 text-base"
              onClick={onNew}
            >
              <Plus className="h-5 w-5" aria-hidden />
              {t('connectionScreen.newConnection')}
            </Button>
            <Alert className="border-border/80 bg-muted/40 mt-6 w-full max-w-sm text-left">
              <Info className="text-muted-foreground h-4 w-4" aria-hidden />
              <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
                {t('mobile.lanHint')}
              </AlertDescription>
            </Alert>
            <p className="text-muted-foreground mt-4 max-w-[20rem] text-[11px] leading-relaxed">
              {t('mobile.betaDisclaimer')}
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-3 pt-1">
            <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('connectionScreen.sidebarTitle')}
            </h2>
            <ul className="space-y-2.5">
              {connections.map((connection, index) => {
                const colorPreset =
                  connection.color && connection.color in COLOR_PRESETS
                    ? COLOR_PRESETS[connection.color as ColorPreset]
                    : COLOR_PRESETS.default
                const Icon = resolveLucideIcon(connection.icon ?? 'Database') ?? Database
                return (
                  <li key={connection.id}>
                    <div
                      className={cn(
                        'border-border bg-card flex items-stretch overflow-hidden rounded-xl border transition-colors',
                        index === 0 && 'border-primary/40 ring-primary/20 ring-1'
                      )}
                    >
                      <button
                        type="button"
                        className="hover:bg-accent/40 focus-visible:ring-ring flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3.5 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        disabled={submitting}
                        onClick={() => onConnect(connection)}
                      >
                        <div
                          className={cn(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white',
                            colorPreset.bg
                          )}
                          aria-hidden
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{connection.name}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {connection.baseUrl}
                          </p>
                        </div>
                        <ArrowRight
                          className="text-muted-foreground h-4 w-4 shrink-0"
                          aria-hidden
                        />
                      </button>
                      <div className="border-border flex shrink-0 items-center border-l">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground h-14 w-11 rounded-none"
                          onClick={() => onEdit(connection)}
                          aria-label={t('layout.editConnection')}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive h-14 w-11 rounded-none"
                          onClick={() => onDelete(connection.id)}
                          aria-label={t('mobile.deleteConnection')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            <Alert className="border-border/80 bg-muted/30 mt-2">
              <Info className="text-muted-foreground h-4 w-4" aria-hidden />
              <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
                {t('mobile.lanHint')}
              </AlertDescription>
            </Alert>
          </div>
        )}
      </PullToRefresh>

      <footer className="border-border bg-background relative z-20 shrink-0 space-y-3 border-t px-4 pt-3 pb-[var(--app-safe-bottom)]">
        {!empty ? (
          <>
            <Button type="button" className="h-12 w-full gap-2 text-base" onClick={onNew}>
              <Plus className="h-5 w-5" aria-hidden />
              {t('connectionScreen.newConnection')}
            </Button>
            <p className="text-muted-foreground px-1 text-center text-[11px] leading-relaxed">
              {t('mobile.betaDisclaimer')}
            </p>
          </>
        ) : null}
        <AppearanceControls variant="toolbar" side="top" />
      </footer>
    </div>
  )
}
