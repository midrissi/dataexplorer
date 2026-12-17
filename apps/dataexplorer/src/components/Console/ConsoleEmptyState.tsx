import { Button } from '@4d/ui'
import { Filter, FolderOpen, Globe2, ListTree, Radio, Terminal } from 'lucide-react'
import { consoleFilterTriggerLabel } from '~/components/Console/ConsoleFilterMenu'
import { useTranslation } from '~/i18n'
import { isAllConsoleFilters } from '~/lib/console-filter'
import type { ConsoleLogLevel } from '~/store/console'

export function ConsoleEmptyState({
  hasEntries,
  filters,
  onClearFilter,
}: {
  hasEntries: boolean
  filters: readonly ConsoleLogLevel[]
  onClearFilter: () => void
}) {
  const { t } = useTranslation()
  const filtered = hasEntries && !isAllConsoleFilters(filters)

  return (
    <div className="relative flex h-full min-h-32 items-center justify-center overflow-hidden px-4">
      <div className="relative flex max-w-sm flex-col items-center text-center">
        <div className="relative mb-3">
          <div className="border-border/60 bg-muted/40 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-sm">
            {filtered ? (
              <Filter className="text-muted-foreground h-5 w-5" />
            ) : (
              <Terminal className="text-muted-foreground h-5 w-5" />
            )}
          </div>
          <span className="border-background bg-background absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border shadow-sm">
            {filtered ? (
              <ListTree className="h-3 w-3 text-amber-500" />
            ) : (
              <Radio className="h-3 w-3 text-cyan-500" />
            )}
          </span>
        </div>

        <p className="text-sm font-medium">
          {filtered ? t('console.noMatchesTitle') : t('console.emptyTitle')}
        </p>
        <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
          {filtered
            ? t('console.noMatches', { filter: consoleFilterTriggerLabel(t, filters) })
            : t('console.empty')}
        </p>

        {filtered ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 h-7 gap-1.5 text-xs"
            onClick={onClearFilter}
          >
            <Filter className="h-3 w-3" />
            {t('console.clearFilter')}
          </Button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            <span className="border-border/70 bg-background/70 text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]">
              <Globe2 className="h-3 w-3 text-cyan-600" />
              {t('console.hintNetwork')}
            </span>
            <span className="border-border/70 bg-background/70 text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]">
              <FolderOpen className="h-3 w-3 text-teal-600" />
              {t('console.hintFile')}
            </span>
            <span className="border-border/70 bg-background/70 text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]">
              <ListTree className="h-3 w-3 text-sky-500" />
              {t('console.hintObjects')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
