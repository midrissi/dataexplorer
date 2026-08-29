import { Button, Markdown, ScrollArea, Switch } from '@4d/ui'
import { BookOpen, FileText } from 'lucide-react'
import { useLocalizedExtension } from '../hooks/use-extension-translation'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { contributeChips, extensionInitials } from './extension-contribute-summary'
import { unsupportedHostLabel } from './extension-environment-label'
import { ExtensionManagerDetailAside } from './extension-manager-detail-aside'
import { resolveManifestIcon } from './extension-manager-icons'

export function ExtensionManagerDetail({
  entry,
  onToggle,
  onUninstall,
}: {
  entry: ExtensionCatalogEntry
  onToggle: (enabled: boolean) => void
  onUninstall: () => void
}) {
  const { t } = useIdeTranslation()
  const localized = useLocalizedExtension(entry)
  const chips = contributeChips(entry)
  const publisher = entry.publisher ?? (entry.builtin ? '4D' : t('extensions.local'))
  const Icon = resolveManifestIcon(entry.icon)
  const hasReadme = Boolean(localized.readme?.trim())
  const hasLucideIcon =
    Boolean(entry.icon) && !entry.icon?.startsWith('data:') && !entry.icon?.includes('/')

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-border/60 border-b bg-muted/25 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary"
            aria-hidden
          >
            {hasLucideIcon ? (
              <Icon className="size-4" />
            ) : (
              <span className="font-semibold text-[11px] tracking-wide">
                {extensionInitials(localized.displayName)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <h2 className="truncate font-semibold text-sm tracking-tight">
                {localized.displayName}
              </h2>
              {entry.version ? (
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  v{entry.version}
                </span>
              ) : null}
              {entry.builtin ? (
                <span className="inline-flex h-4 items-center rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase tracking-wide">
                  {t('extensions.native')}
                </span>
              ) : entry.unpackedPath ? (
                <span className="inline-flex h-4 items-center rounded border border-sky-500/35 bg-sky-500/10 px-1 font-semibold text-[9px] text-sky-700 uppercase tracking-wide dark:text-sky-300">
                  {t('extensions.dev')}
                </span>
              ) : (
                <span className="inline-flex h-4 items-center rounded border border-primary/25 bg-primary/10 px-1 font-semibold text-[9px] text-primary uppercase tracking-wide">
                  {t('extensions.local')}
                </span>
              )}
              {entry.required ? (
                <span className="inline-flex h-4 items-center rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase tracking-wide">
                  {t('extensions.required')}
                </span>
              ) : null}
              {!entry.hostSupported ? (
                <span className="inline-flex h-4 items-center rounded border border-border/70 bg-muted/60 px-1 font-semibold text-[9px] text-muted-foreground uppercase tracking-wide">
                  {unsupportedHostLabel(entry, t)}
                </span>
              ) : null}
            </div>
            {localized.description ? (
              <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground leading-snug">
                {localized.description}
              </p>
            ) : (
              <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground/80">
                {entry.id}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1.5 rounded-sm border border-border/70 bg-background/80 px-2 py-1">
              <Switch
                checked={entry.enabled}
                disabled={entry.required || !entry.hostSupported}
                onCheckedChange={onToggle}
                aria-label={t('extensions.enable')}
              />
              <span className="text-[11px] text-muted-foreground">
                {entry.required
                  ? t('extensions.required')
                  : !entry.hostSupported
                    ? unsupportedHostLabel(entry, t)
                    : entry.enabled
                      ? t('extensions.enabled')
                      : t('extensions.disabled')}
              </span>
            </div>
            {!entry.builtin ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] text-destructive hover:text-destructive"
                onClick={onUninstall}
              >
                {t('extensions.uninstall')}
              </Button>
            ) : null}
          </div>
        </div>
        {!entry.hostSupported ? (
          <p className="mt-2 text-[11px] text-muted-foreground leading-snug">
            {t('extensions.unsupportedHostHint')}
          </p>
        ) : null}
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-h-full flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-start">
          <div className="min-w-0 flex-1 overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
            <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
              {hasReadme ? (
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <p className="min-w-0 flex-1 font-medium text-xs">{t('extensions.readme')}</p>
            </div>
            <article className="bg-background/40 px-3 py-3 sm:px-4">
              {hasReadme ? (
                <Markdown className="max-w-none text-sm md:max-w-3xl xl:max-w-4xl">
                  {localized.readme ?? ''}
                </Markdown>
              ) : (
                <p className="text-[11px] text-muted-foreground">{t('extensions.noReadme')}</p>
              )}
            </article>
          </div>

          <ExtensionManagerDetailAside entry={entry} publisher={publisher} chips={chips} />
        </div>
      </ScrollArea>
    </div>
  )
}
