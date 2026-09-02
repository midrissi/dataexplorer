import { Skeleton } from '@4d/ui'
import { useTranslation } from '~/i18n'

export function EntityOrbitLoading() {
  const { t } = useTranslation()

  return (
    <div
      className="relative flex h-full min-h-0 items-center justify-center"
      role="status"
      aria-live="polite"
      aria-label={t('entityOrbit.loading')}
    >
      <span className="sr-only">{t('entityOrbit.loading')}</span>
      <div className="relative h-[min(420px,80%)] w-[min(420px,80%)]">
        <div className="absolute inset-[18%] rounded-full border border-border/70 border-dashed" />
        <div className="absolute inset-[8%] rounded-full border border-border/50 border-dashed" />
        <Skeleton className="absolute top-1/2 left-1/2 h-14 w-28 -translate-x-1/2 -translate-y-1/2 rounded-2xl" />
        <Skeleton className="absolute top-[12%] left-1/2 h-7 w-24 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute top-1/2 right-[4%] h-7 w-20 -translate-y-1/2 rounded-full" />
        <Skeleton className="absolute bottom-[12%] left-1/2 h-7 w-24 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute top-1/2 left-[4%] h-7 w-20 -translate-y-1/2 rounded-full" />
      </div>
    </div>
  )
}
