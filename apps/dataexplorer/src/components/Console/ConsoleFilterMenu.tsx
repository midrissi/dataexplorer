import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from '~/i18n'
import {
  CONSOLE_LOG_LEVELS,
  consoleFiltersCheckState,
  isAllConsoleFilters,
  nextAllConsoleFilters,
  toggleConsoleFilter,
} from '~/lib/console-filter'
import { isMobileShell } from '~/lib/platform'
import type { ConsoleLogLevel } from '~/store/console'
import { useConsoleStore } from '~/store/console'

function filterLevelLabel(t: (key: string) => string, level: ConsoleLogLevel): string {
  return t(`console.filter${level[0].toUpperCase()}${level.slice(1)}`)
}

export function consoleFilterTriggerLabel(
  t: (key: string, params?: Record<string, string | number>) => string,
  filters: readonly ConsoleLogLevel[]
): string {
  if (isAllConsoleFilters(filters)) return t('console.filterAll')
  if (filters.length === 0) return t('console.filterNone')
  if (filters.length === 1) {
    const level = filters[0]
    return level ? filterLevelLabel(t, level) : t('console.filterNone')
  }
  return t('console.filterSome', { count: filters.length })
}

export function ConsoleFilterMenu() {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const filters = useConsoleStore((state) => state.filters)
  const setFilters = useConsoleStore((state) => state.setFilters)
  const allState = consoleFiltersCheckState(filters)
  const triggerLabel = consoleFilterTriggerLabel(t, filters)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            'min-w-28 justify-between gap-1 border-none bg-transparent px-2 shadow-none',
            mobile ? 'h-9 text-xs' : 'h-6 text-[11px]',
            allState !== true && 'bg-accent text-accent-foreground'
          )}
          aria-label={t('console.filter')}
        >
          <span className="min-w-0 truncate">{triggerLabel}</span>
          <ChevronDown className="size-3 shrink-0 opacity-60" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 p-1">
        <DropdownMenuCheckboxItem
          className="font-medium"
          checked={allState}
          onCheckedChange={() => setFilters(nextAllConsoleFilters(filters))}
        >
          {t('console.filterAll')}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {CONSOLE_LOG_LEVELS.map((level) => (
          <DropdownMenuCheckboxItem
            key={level}
            checked={filters.includes(level)}
            onCheckedChange={(value) =>
              setFilters(toggleConsoleFilter(filters, level, value === true))
            }
          >
            {filterLevelLabel(t, level)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
