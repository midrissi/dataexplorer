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
      <header className="border-border/60 bg-muted/25 shrink-0 border-b px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="border-primary/25 bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-sm border"
            aria-hidden
          >
            {hasLucideIcon ? (
              <Icon className="size-4" />
            ) : (
              <span className="text-[11px] font-semibold tracking-wide">
                {extensionInitials(localized.displayName)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <h2 className="truncate text-sm font-semibold tracking-tight">
                {localized.displayName}
              </h2>
              {entry.version ? (
                <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  v{entry.version}
                </span>
              ) : null}
              {entry.builtin ? (
                <span className="border-border/70 bg-muted/60 text-muted-foreground inline-flex h-4 items-center rounded border px-1 text-[9px] font-semibold tracking-wide uppercase">
                  {t('extensions.native')}
                </span>
              ) : entry.unpackedPath ? (
                <span className="inline-flex h-4 items-center rounded border border-sky-500/35 bg-sky-500/10 px-1 text-[9px] font-semibold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                  {t('extensions.dev')}
                </span>
              ) : (
                <span className="border-primary/25 bg-primary/10 text-primary inline-flex h-4 items-center rounded border px-1 text-[9px] font-semibold tracking-wide uppercase">
                  {t('extensions.local')}
                </span>
              )}
              {entry.required ? (
                <span className="border-border/70 bg-muted/60 text-muted-foreground inline-flex h-4 items-center rounded border px-1 text-[9px] font-semibold tracking-wide uppercase">
                  {t('extensions.required')}
                </span>
              ) : null}
              {!entry.hostSupported ? (
                <span className="border-border/70 bg-muted/60 text-muted-foreground inline-flex h-4 items-center rounded border px-1 text-[9px] font-semibold tracking-wide uppercase">
                  {unsupportedHostLabel(entry, t)}
                </span>
              ) : null}
            </div>
            {localized.description ? (
              <p className="text-muted-foreground mt-0.5 line-clamp-2 text-[11px] leading-snug">
                {localized.description}
              </p>
            ) : (
              <p className="text-muted-foreground/80 mt-0.5 truncate font-mono text-[10px]">
                {entry.id}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="border-border/70 bg-background/80 flex items-center gap-1.5 rounded-sm border px-2 py-1">
              <Switch
                checked={entry.enabled}
                disabled={entry.required || !entry.hostSupported}
                onCheckedChange={onToggle}
                aria-label={t('extensions.enable')}
              />
              <span className="text-muted-foreground text-[11px]">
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
                className="text-destructive hover:text-destructive h-7 text-[11px]"
                onClick={onUninstall}
              >
                {t('extensions.uninstall')}
              </Button>
            ) : null}
          </div>
        </div>
        {!entry.hostSupported ? (
          <p className="text-muted-foreground mt-2 text-[11px] leading-snug">
            {t('extensions.unsupportedHostHint')}
          </p>
        ) : null}
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-h-full flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-start">
          <div className="border-border/70 bg-muted/10 min-w-0 flex-1 overflow-hidden rounded-md border shadow-xs">
            <div className="border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1.5">
              {hasReadme ? (
                <BookOpen className="text-muted-foreground h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <FileText className="text-muted-foreground h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
              <p className="min-w-0 flex-1 text-xs font-medium">{t('extensions.readme')}</p>
            </div>
            <article className="bg-background/40 px-3 py-3 sm:px-4">
              {hasReadme ? (
                <Markdown className="max-w-none text-sm md:max-w-3xl xl:max-w-4xl">
                  {localized.readme ?? ''}
                </Markdown>
              ) : (
                <p className="text-muted-foreground text-[11px]">{t('extensions.noReadme')}</p>
              )}
            </article>
          </div>

          <ExtensionManagerDetailAside entry={entry} publisher={publisher} chips={chips} />
        </div>
      </ScrollArea>
    </div>
  )
}
