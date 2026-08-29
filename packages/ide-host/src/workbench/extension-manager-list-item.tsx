import { Button, cn, Switch, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { Trash2 } from 'lucide-react'
import { useLocalizedExtension } from '../hooks/use-extension-translation'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { extensionInitials } from './extension-contribute-summary'
import { unsupportedHostLabel } from './extension-environment-label'
import { resolveManifestIcon } from './extension-manager-icons'

function SourceBadge({
  builtin,
  unpacked,
  nativeLabel,
  devLabel,
  localLabel,
}: {
  builtin: boolean
  unpacked: boolean
  nativeLabel: string
  devLabel: string
  localLabel: string
}) {
  if (builtin) {
    return (
      <span className="inline-flex h-4 shrink-0 items-center rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase leading-none tracking-wide">
        {nativeLabel}
      </span>
    )
  }
  if (unpacked) {
    return (
      <span className="inline-flex h-4 shrink-0 items-center rounded border border-sky-500/35 bg-sky-500/10 px-1 font-semibold text-[9px] text-sky-700 uppercase leading-none tracking-wide dark:text-sky-300">
        {devLabel}
      </span>
    )
  }
  return (
    <span className="inline-flex h-4 shrink-0 items-center rounded border border-primary/25 bg-primary/10 px-1 font-semibold text-[9px] text-primary uppercase leading-none tracking-wide">
      {localLabel}
    </span>
  )
}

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
  const { displayName } = useLocalizedExtension(entry)
  const Icon = resolveManifestIcon(entry.icon)
  const dimmed = !entry.enabled && !entry.required
  const hasLucideIcon =
    Boolean(entry.icon) && !entry.icon?.startsWith('data:') && !entry.icon?.includes('/')

  return (
    <li
      className={cn(
        'group relative flex items-center gap-2 border-border/50 border-b px-2 py-1.5 last:border-b-0',
        selected ? 'bg-muted/60' : 'hover:bg-muted/35',
        dimmed && !selected && 'opacity-70'
      )}
    >
      <span
        className={cn(
          'h-8 w-0.5 shrink-0 self-center rounded-full',
          selected
            ? 'bg-primary'
            : entry.enabled || entry.required
              ? 'bg-transparent'
              : 'bg-muted-foreground/25'
        )}
        aria-hidden
      />

      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background'
        )}
        onClick={onSelect}
      >
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-sm border',
            selected
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'border-border/70 bg-muted/50 text-muted-foreground'
          )}
          aria-hidden
        >
          {hasLucideIcon ? (
            <Icon className="size-3.5" />
          ) : (
            <span className="font-semibold text-[9px] tracking-wide">
              {extensionInitials(displayName)}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium text-[11px] leading-4">{displayName}</span>
            {entry.version ? (
              <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
                v{entry.version}
              </span>
            ) : null}
            <SourceBadge
              builtin={entry.builtin}
              unpacked={Boolean(entry.unpackedPath)}
              nativeLabel={t('extensions.native')}
              devLabel={t('extensions.dev')}
              localLabel={t('extensions.local')}
            />
          </span>
          <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground/80 leading-3">
            {entry.id}
          </span>
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-1">
        {!entry.hostSupported ? (
          <span className="inline-flex h-4 max-w-[6.5rem] items-center truncate rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase tracking-wide">
            {unsupportedHostLabel(entry, t)}
          </span>
        ) : !entry.required ? (
          <Switch
            checked={entry.enabled}
            onCheckedChange={onToggle}
            aria-label={entry.enabled ? t('extensions.disable') : t('extensions.enable')}
          />
        ) : (
          <span className="inline-flex h-4 items-center rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase tracking-wide">
            {t('extensions.required')}
          </span>
        )}
        <div className="flex size-6 shrink-0 items-center justify-center">
          {!entry.builtin ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="iconXs"
                  className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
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
    </li>
  )
}
