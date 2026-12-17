import { cn } from '@4d/ui'
import { Link2, Unlink } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function RelationsGraphLegend({ className }: { className?: string }) {
  const { t } = useTranslation()

  return (
    <aside
      className={cn(
        'pointer-events-none absolute bottom-3 left-3 z-10',
        'border-border/70 bg-background/85 rounded-lg border px-2.5 py-2 shadow-sm backdrop-blur-sm',
        className
      )}
      aria-label={t('entityOrbit.legendTitle')}
    >
      <p className="text-muted-foreground mb-1.5 text-[10px] font-medium tracking-wide uppercase">
        {t('entityOrbit.legendTitle')}
      </p>
      <ul className="text-foreground/90 space-y-1.5 text-[11px]">
        <li className="flex items-center gap-2">
          <span
            className="bg-primary shadow-primary/20 h-2.5 w-2.5 rounded-full shadow-[0_0_0_3px]"
            aria-hidden
          />
          <span className="inline-flex items-center gap-1">
            <Link2 className="text-primary h-3 w-3" aria-hidden />
            {t('entityOrbit.legendLinkedShort')}
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span
            className="bg-muted-foreground/70 ring-border ring-dashed h-2.5 w-2.5 rounded-full ring-1"
            aria-hidden
          />
          <span className="text-muted-foreground inline-flex items-center gap-1">
            <Unlink className="h-3 w-3" aria-hidden />
            {t('entityOrbit.legendEmptyShort')}
          </span>
        </li>
      </ul>
    </aside>
  )
}
