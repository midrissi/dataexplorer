import { Button } from '@4d/ui'
import { Blocks, FilterX, FolderOpen, SearchX } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export type ExtensionListEmptyReason = 'search' | 'filter' | 'catalog'

export function ExtensionManagerListEmpty({
  reason,
  query,
  filterLabel,
  onClearSearch,
  onClearFilter,
  onInstall,
}: {
  reason: ExtensionListEmptyReason
  query?: string
  filterLabel?: string
  onClearSearch?: () => void
  onClearFilter?: () => void
  onInstall?: () => void
}) {
  const { t } = useIdeTranslation()

  const title =
    reason === 'search'
      ? t('extensions.emptySearchTitle')
      : reason === 'filter'
        ? t('extensions.emptyFilterTitle')
        : t('extensions.emptyCatalogTitle')

  const description =
    reason === 'search'
      ? t('extensions.emptySearch', { query: query?.trim() || '…' })
      : reason === 'filter'
        ? t('extensions.emptyFilter', { filter: filterLabel ?? '' })
        : t('extensions.emptyCatalog')

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-8">
      <div className="fade-in-0 zoom-in-95 relative flex max-w-[16rem] animate-in flex-col items-center text-center duration-200">
        <div className="relative mb-3">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 shadow-sm">
            {reason === 'search' ? (
              <SearchX className="size-5 text-muted-foreground" aria-hidden />
            ) : reason === 'filter' ? (
              <FilterX className="size-5 text-muted-foreground" aria-hidden />
            ) : (
              <Blocks className="size-5 text-muted-foreground" aria-hidden />
            )}
          </div>
        </div>

        <h3 className="font-medium text-foreground text-sm">{title}</h3>
        <p className="mt-1 text-muted-foreground text-xs leading-relaxed">{description}</p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {reason === 'search' && onClearSearch ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7"
              onClick={onClearSearch}
            >
              {t('extensions.clearSearch')}
            </Button>
          ) : null}
          {reason === 'filter' && onClearFilter ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7"
              onClick={onClearFilter}
            >
              {t('extensions.clearFilter')}
            </Button>
          ) : null}
          {reason === 'catalog' && onInstall ? (
            <Button type="button" size="sm" className="h-7 gap-1.5" onClick={onInstall}>
              <FolderOpen className="size-3.5" aria-hidden />
              {t('extensions.installFromFile')}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
