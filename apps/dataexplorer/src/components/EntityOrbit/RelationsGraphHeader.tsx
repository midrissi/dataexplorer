import { Badge, Button, cn } from '@4d/ui'
import { CircleDot, GitBranch, Link2, RefreshCw, Unlink } from 'lucide-react'
import { useTranslation } from '~/i18n'

type RelationsGraphHeaderProps = {
  dataclassName: string
  entityKey: string
  linkedCount: number
  emptyCount: number
  loading: boolean
  onReload: () => void
}

export function RelationsGraphHeader({
  dataclassName,
  entityKey,
  linkedCount,
  emptyCount,
  loading,
  onReload,
}: RelationsGraphHeaderProps) {
  const { t } = useTranslation()

  return (
    <header className="relative flex shrink-0 items-center gap-3 overflow-hidden border-b px-3 py-2.5">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_oklch,var(--primary)_10%,transparent),transparent_42%)]"
      />
      <div
        className={cn(
          'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          'bg-primary/10 text-primary ring-1 ring-primary/20'
        )}
        aria-hidden
      >
        <GitBranch className="h-4 w-4" />
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="truncate font-semibold text-sm tracking-tight">
            {dataclassName}
            <span className="mx-1.5 text-muted-foreground/70">·</span>
            <span className="font-mono text-[13px] text-foreground/90">{entityKey}</span>
          </h1>
          <Badge variant="secondary" className="h-5 px-1.5 font-normal text-[10px]">
            {t('tabs.entityOrbit')}
          </Badge>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
            <Link2 className="h-3 w-3" aria-hidden />
            {t('entityOrbit.legendLinked', { count: linkedCount })}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            <Unlink className="h-3 w-3" aria-hidden />
            {t('entityOrbit.legendEmpty', { count: emptyCount })}
          </span>
          <span className="hidden items-center gap-1 text-[10px] text-muted-foreground sm:inline-flex">
            <CircleDot className="h-3 w-3" aria-hidden />
            {t('entityOrbit.canvasHint')}
          </span>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="relative h-8 gap-1.5 px-2.5 text-xs"
        onClick={onReload}
        disabled={loading}
      >
        <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden />
        {t('entityOrbit.reload')}
      </Button>
    </header>
  )
}
