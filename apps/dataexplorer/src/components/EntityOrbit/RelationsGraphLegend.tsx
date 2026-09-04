import { cn } from '@4d/ui'
import { Link2, Unlink } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function RelationsGraphLegend({ className }: { className?: string }) {
  const { t } = useTranslation()

  return (
    <aside
      className={cn(
        'pointer-events-none absolute bottom-3 left-3 z-10',
        'rounded-lg border border-border/70 bg-background/85 px-2.5 py-2 shadow-sm backdrop-blur-sm',
        className
      )}
      aria-label={t('entityOrbit.legendTitle')}
    >
      <p className="mb-1.5 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
        {t('entityOrbit.legendTitle')}
      </p>
      <ul className="space-y-1.5 text-[11px] text-foreground/90">
        <li className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_0_3px] shadow-primary/20"
            aria-hidden
          />
          <span className="inline-flex items-center gap-1">
            <Link2 className="h-3 w-3 text-primary" aria-hidden />
            {t('entityOrbit.legendLinkedShort')}
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full bg-muted-foreground/70 ring-1 ring-border ring-dashed"
            aria-hidden
          />
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Unlink className="h-3 w-3" aria-hidden />
            {t('entityOrbit.legendEmptyShort')}
          </span>
        </li>
      </ul>
    </aside>
  )
}
