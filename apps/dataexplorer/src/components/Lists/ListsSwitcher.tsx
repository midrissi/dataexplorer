import {
  Button,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { List, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '~/i18n'
import { useListsStore } from '~/store/lists'
import { useTabsStore } from '~/store/tabs'
import { ListsSwitcherEntryList } from './ListsSwitcherEntryList'
import { buildSwitcherEntries, type ListsSwitcherScopeId } from './lists-switcher-entries'

/** Status-bar trigger button + tooltip + popover for the merged $lists. */
export function ListsSwitcher({
  side = 'top',
  align = 'start',
  size = 'sm',
}: {
  side?: 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
  size?: 'sm' | 'default'
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const revision = useListsStore((s) => s.revision)
  const getScopedLists = useListsStore((s) => s.getScopedLists)
  void revision

  const openListsTab = useTabsStore((s) => s.openListsTab)

  const scopeLabel: Record<ListsSwitcherScopeId, string> = {
    globals: t('lists.switcherScopeGlobals'),
    profile: t('lists.switcherScopeProfile'),
    base: t('lists.switcherScopeBase'),
  }

  const entries = buildSwitcherEntries(getScopedLists())

  const count = entries.length
  const countLabel =
    count === 1 ? t('lists.switcherCountOne') : t('lists.switcherCount', { count: String(count) })
  const triggerLabel = count > 0 ? countLabel : t('lists.switcherEmpty')

  const openManage = () => {
    setOpen(false)
    openListsTab()
  }

  const entryList = (
    <ListsSwitcherEntryList
      entries={entries}
      scopeLabel={scopeLabel}
      typeDataclassLabel={t('lists.typeDataclass')}
      typeHardcodedLabel={t('lists.typeHardcoded')}
    />
  )
  const compactEntryList = (
    <ListsSwitcherEntryList
      entries={entries}
      scopeLabel={scopeLabel}
      typeDataclassLabel={t('lists.typeDataclass')}
      typeHardcodedLabel={t('lists.typeHardcoded')}
      compact
    />
  )

  const tooltipContent = (
    <div className="overflow-hidden">
      <div className="border-border/60 bg-muted/40 flex items-center gap-1.5 border-b px-2.5 py-2">
        <span
          className="border-border/70 bg-background text-muted-foreground flex size-5 shrink-0 items-center justify-center rounded-md border shadow-xs"
          aria-hidden
        >
          <List className="size-3" />
        </span>
        <span className="text-foreground text-[11px] font-medium">{t('lists.switcherLabel')}</span>
        {count > 0 ? (
          <span className="border-border/70 bg-background/80 text-muted-foreground rounded-full border px-1.5 py-px font-mono text-[10px] tabular-nums">
            {count}
          </span>
        ) : null}
      </div>
      {count === 0 ? (
        <div className="flex flex-col items-center gap-1.5 px-3 py-4 text-center">
          <span
            className="border-border/70 bg-muted/30 text-muted-foreground flex size-8 items-center justify-center rounded-lg border border-dashed"
            aria-hidden
          >
            <List className="size-3.5" />
          </span>
          <p className="text-muted-foreground text-[11px]">{t('lists.switcherEmpty')}</p>
        </div>
      ) : (
        compactEntryList
      )}
    </div>
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <TooltipProvider delayDuration={250}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size={size === 'sm' ? 'sm' : 'default'}
                className={cn(
                  'h-6 gap-1 px-1.5 text-[11px] transition-colors duration-150',
                  count > 0
                    ? 'text-foreground hover:bg-muted'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  open && 'bg-muted text-foreground'
                )}
                aria-label={`${t('lists.switcherLabel')}: ${triggerLabel}`}
              >
                <List className="size-3 shrink-0" aria-hidden />
                <span className="font-mono tabular-nums">{count > 0 ? count : null}</span>
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          {!open ? (
            <TooltipContent side={side} className="max-w-72 overflow-hidden p-0">
              {tooltipContent}
            </TooltipContent>
          ) : null}
        </Tooltip>
      </TooltipProvider>

      <PopoverContent
        side={side}
        align={align}
        className="border-border bg-background text-foreground z-100 w-72 overflow-hidden p-0 shadow-md"
        style={{ backgroundColor: 'var(--background)' }}
      >
        <div className="border-border/60 bg-muted/60 border-b px-2.5 py-2">
          <div className="flex items-center gap-1.5">
            <span
              className="border-border/70 bg-background text-muted-foreground flex size-5 shrink-0 items-center justify-center rounded-md border shadow-xs"
              aria-hidden
            >
              <List className="size-3" />
            </span>
            <p className="text-foreground min-w-0 flex-1 text-[11px] leading-none font-medium">
              {t('lists.switcherLabel')}
            </p>
            {count > 0 ? (
              <span className="border-border/70 bg-background text-muted-foreground rounded-full border px-1.5 py-px font-mono text-[10px] tabular-nums">
                {countLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div className="bg-background">
          {count === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-3 py-5 text-center">
              <span
                className="border-border/70 bg-muted/30 text-muted-foreground flex size-8 items-center justify-center rounded-lg border border-dashed"
                aria-hidden
              >
                <List className="size-3.5" />
              </span>
              <p className="text-muted-foreground text-[11px]">{t('lists.switcherEmpty')}</p>
            </div>
          ) : (
            entryList
          )}
        </div>

        <div className="border-border/60 bg-muted/60 flex items-center justify-end border-t px-1.5 py-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground hover:text-foreground h-6 gap-1 px-2 text-[11px]"
            onClick={openManage}
          >
            <Settings2 className="size-3 shrink-0" aria-hidden />
            {t('lists.switcherManage')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
