import { Badge, Button, cn, Switch, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { Trash2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { extensionInitials } from './extension-contribute-summary'
import { resolveManifestIcon } from './extension-manager-icons'

export function ExtensionManagerListItem({
  entry,
  selected,
  onSelect,
  onToggle,
  onUninstall,
}: {
  entry: ExtensionCatalogEntry
  selected: boolean
  onSelect: () => void
  onToggle: (enabled: boolean) => void
  onUninstall: () => void
}) {
  const { t } = useIdeTranslation()
  const Icon = resolveManifestIcon(entry.icon)
  const dimmed = !entry.enabled && !entry.required

  return (
    <li>
      <div
        className={cn(
          'group relative flex items-center gap-2 rounded-md border border-transparent py-1 pr-1.5 pl-2 transition-colors duration-fast',
          selected
            ? 'border-border/80 bg-sidebar-accent text-sidebar-accent-foreground shadow-xs'
            : 'hover:bg-muted/70',
          dimmed && !selected && 'opacity-70'
        )}
      >
        {selected ? (
          <span
            className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-primary"
            aria-hidden
          />
        ) : null}

        <button
          type="button"
          aria-current={selected ? 'true' : undefined}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2.5 py-0.5 text-left',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background'
          )}
          onClick={onSelect}
        >
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-md border',
              selected
                ? 'border-primary/25 bg-background text-primary'
                : 'border-border bg-muted/80 text-muted-foreground'
            )}
            aria-hidden
          >
            {entry.icon && !entry.icon.startsWith('data:') && !entry.icon.includes('/') ? (
              <Icon className="size-3.5" />
            ) : (
              <span className="font-semibold text-[10px] tracking-wide">
                {extensionInitials(entry.displayName)}
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-medium text-[13px] leading-4">
                {entry.displayName}
              </span>
              {entry.builtin ? (
                <Badge
                  variant="outline"
                  className="hidden shrink-0 border-border/80 px-1 py-0 font-normal text-[9px] text-muted-foreground leading-tight sm:inline-flex"
                >
                  {t('extensions.native')}
                </Badge>
              ) : entry.unpackedPath ? (
                <Badge
                  variant="outline"
                  className="shrink-0 border-sky-500/40 px-1 py-0 text-[9px] text-sky-700 leading-tight dark:text-sky-300"
                >
                  {t('extensions.dev')}
                </Badge>
              ) : (
                <Badge variant="secondary" className="shrink-0 px-1 py-0 text-[9px] leading-tight">
                  {t('extensions.local')}
                </Badge>
              )}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground leading-3">
              {entry.id}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {!entry.required ? (
            <Switch
              checked={entry.enabled}
              onCheckedChange={onToggle}
              aria-label={entry.enabled ? t('extensions.disable') : t('extensions.enable')}
            />
          ) : (
            <Badge variant="secondary" className="px-1.5 py-0 text-[9px] leading-tight">
              {t('extensions.required')}
            </Badge>
          )}
          {/* Fixed slot so enable toggles stay column-aligned with/without uninstall. */}
          <div className="flex size-7 shrink-0 items-center justify-center">
            {!entry.builtin ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconXs"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={t('extensions.uninstall')}
                    onClick={(event) => {
                      event.stopPropagation()
                      onUninstall()
                    }}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">{t('extensions.uninstall')}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  )
}
