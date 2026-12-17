import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Binary, Braces, ChevronsDownUp, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '~/i18n'
import { ALL_CONSOLE_FILTERS, entryMatchesConsoleFilters } from '~/lib/console-filter'
import { isMobileShell } from '~/lib/platform'
import { useConsoleStore } from '~/store/console'
import { useSettingsStore } from '~/store/settings'
import { ConsoleEmptyState } from './ConsoleEmptyState'
import { ConsoleFilterMenu } from './ConsoleFilterMenu'
import { ConsoleLogSourcesMenu } from './ConsoleLogSourcesMenu'
import { LogEntry } from './LogEntry'

export function ConsolePanel({
  /** When true, omit title/close chrome (used inside the bottom dock tab strip). */
  hideChrome = false,
}: {
  hideChrome?: boolean
} = {}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const entries = useConsoleStore((state) => state.entries)
  const filters = useConsoleStore((state) => state.filters)
  const setFilters = useConsoleStore((state) => state.setFilters)
  const showDecodedUrls = useConsoleStore((state) => state.showDecodedUrls)
  const setShowDecodedUrls = useConsoleStore((state) => state.setShowDecodedUrls)
  const clear = useConsoleStore((state) => state.clear)
  const setConsoleOpen = useSettingsStore((state) => state.setConsoleOpen)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const [viewEpoch, setViewEpoch] = useState(0)

  const filteredEntries = entries.filter((entry) =>
    entryMatchesConsoleFilters(entry.level, filters)
  )
  const lastEntryId = filteredEntries[filteredEntries.length - 1]?.id
  const hasEntries = filteredEntries.length > 0
  const estimatedRowSize = mobile ? 48 : 24

  const rowVirtualizer = useVirtualizer({
    count: filteredEntries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimatedRowSize,
    overscan: 4,
    getItemKey: (index) => `${filteredEntries[index]?.id ?? index}:${viewEpoch}`,
  })

  const virtualRows = rowVirtualizer.getVirtualItems()
  const totalSize = rowVirtualizer.getTotalSize()

  const decodeToggleLabel = showDecodedUrls
    ? t('console.showEncodedUrl')
    : t('console.showDecodedUrl')

  const collapseAll = () => {
    setViewEpoch((epoch) => epoch + 1)
  }

  useEffect(() => {
    if (!lastEntryId || !stickToBottomRef.current || filteredEntries.length === 0) return
    rowVirtualizer.scrollToIndex(filteredEntries.length - 1, { align: 'end' })
  }, [filteredEntries.length, lastEntryId, rowVirtualizer])

  return (
    <section
      className="bg-background flex h-full min-h-0 flex-1 flex-col"
      aria-label={t('console.title')}
    >
      <div
        className={cn(
          'bg-muted/20 flex shrink-0 items-center justify-between gap-2 border-b px-2',
          mobile ? 'h-11 px-3' : 'h-8'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {mobile && !hideChrome ? (
            <Button
              type="button"
              variant="ghost"
              className="h-9 shrink-0 gap-1.5 px-2.5 text-sm"
              onClick={() => setConsoleOpen(false)}
              aria-label={t('console.close')}
            >
              <X className="h-4 w-4" aria-hidden />
              {t('console.done')}
            </Button>
          ) : null}
          {!hideChrome && !mobile ? (
            <span className="text-xs font-medium">{t('console.title')}</span>
          ) : null}
          <span className="bg-muted text-muted-foreground rounded px-1.5 py-px text-[10px] tabular-nums">
            {entries.length}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <ConsoleFilterMenu />

          <ConsoleLogSourcesMenu />

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn(
                    mobile ? 'h-9 w-9' : 'h-6 w-6',
                    showDecodedUrls && 'bg-accent text-accent-foreground'
                  )}
                  onClick={() => setShowDecodedUrls(!showDecodedUrls)}
                  aria-label={decodeToggleLabel}
                  aria-pressed={showDecodedUrls}
                >
                  {showDecodedUrls ? (
                    <Braces className="h-3.5 w-3.5" />
                  ) : (
                    <Binary className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{decodeToggleLabel}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={mobile ? 'h-9 w-9' : 'h-6 w-6'}
                  onClick={collapseAll}
                  disabled={!hasEntries}
                  aria-label={t('console.collapseAll')}
                >
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t('console.collapseAll')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={mobile ? 'h-9 w-9' : 'h-6 w-6'}
                  onClick={clear}
                  disabled={entries.length === 0}
                  aria-label={t('console.clear')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t('console.clear')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {!mobile && !hideChrome ? (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setConsoleOpen(false)}
                    aria-label={t('console.close')}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">{t('console.close')}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}
        </div>
      </div>

      <div
        ref={scrollRef}
        data-console-scroll=""
        className="bg-background min-h-0 flex-1 overflow-auto"
        onScroll={(event) => {
          const element = event.currentTarget
          stickToBottomRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 48
        }}
        aria-live="polite"
      >
        {filteredEntries.length > 0 ? (
          <div className="relative w-full" style={{ height: totalSize }}>
            {virtualRows.map((virtualRow) => {
              const entry = filteredEntries[virtualRow.index]
              if (!entry) return null
              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  className="absolute top-0 left-0 w-full"
                  style={{ transform: `translateY(${virtualRow.start}px)` }}
                >
                  <LogEntry
                    entry={entry}
                    isLast={virtualRow.index === filteredEntries.length - 1}
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <ConsoleEmptyState
            hasEntries={entries.length > 0}
            filters={filters}
            onClearFilter={() => setFilters(ALL_CONSOLE_FILTERS)}
          />
        )}
      </div>
    </section>
  )
}
