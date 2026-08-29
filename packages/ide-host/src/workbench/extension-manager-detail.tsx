import { Badge, Button, Markdown, ScrollArea, Switch } from '@4d/ui'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { contributeChips, extensionInitials } from './extension-contribute-summary'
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
  const chips = contributeChips(entry)
  const publisher = entry.publisher ?? (entry.builtin ? '4D' : t('extensions.local'))
  const Icon = resolveManifestIcon(entry.icon)
  const hasReadme = Boolean(entry.readme?.trim())
  const hasLucideIcon =
    Boolean(entry.icon) && !entry.icon?.startsWith('data:') && !entry.icon?.includes('/')

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-border border-b px-6 py-4">
        <div className="flex flex-wrap items-start gap-4">
          <div
            className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 text-primary"
            aria-hidden
          >
            {hasLucideIcon ? (
              <Icon className="size-7" />
            ) : (
              <span className="font-semibold text-base tracking-wide">
                {extensionInitials(entry.displayName)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-xl tracking-tight">{entry.displayName}</h2>
              {entry.version ? (
                <Badge variant="outline" className="font-normal">
                  v{entry.version}
                </Badge>
              ) : null}
              {entry.builtin ? (
                <Badge variant="outline" className="font-normal text-muted-foreground">
                  {t('extensions.native')}
                </Badge>
              ) : entry.unpackedPath ? (
                <Badge
                  variant="outline"
                  className="border-sky-500/40 font-normal text-sky-700 dark:text-sky-300"
                >
                  {t('extensions.dev')}
                </Badge>
              ) : (
                <Badge variant="secondary">{t('extensions.local')}</Badge>
              )}
              {entry.required ? (
                <Badge variant="secondary">{t('extensions.required')}</Badge>
              ) : null}
            </div>
            <p className="text-muted-foreground text-sm">
              <span className="text-foreground/80">{publisher}</span>
              <span className="mx-1.5 text-border">·</span>
              <span className="font-mono text-xs">{entry.id}</span>
            </p>
            {entry.description ? (
              <p className="max-w-3xl text-muted-foreground text-sm leading-relaxed">
                {entry.description}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <div className="flex items-center gap-2.5 rounded-md border border-border bg-muted/30 px-3 py-1.5">
              <Switch
                checked={entry.enabled}
                disabled={entry.required}
                onCheckedChange={onToggle}
                aria-label={t('extensions.enable')}
              />
              <span className="min-w-[4.5rem] text-sm">
                {entry.required
                  ? t('extensions.required')
                  : entry.enabled
                    ? t('extensions.enabled')
                    : t('extensions.disabled')}
              </span>
            </div>
            {!entry.builtin ? (
              <Button type="button" variant="destructive" size="sm" onClick={onUninstall}>
                {t('extensions.uninstall')}
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-h-full flex-col md:flex-row">
          <article className="min-w-0 flex-1 px-6 py-5">
            {hasReadme ? (
              <Markdown className="max-w-none text-sm md:max-w-3xl xl:max-w-4xl">
                {entry.readme ?? ''}
              </Markdown>
            ) : (
              <p className="text-muted-foreground text-sm">{t('extensions.noReadme')}</p>
            )}
          </article>

          <ExtensionManagerDetailAside entry={entry} publisher={publisher} chips={chips} />
        </div>
      </ScrollArea>
    </div>
  )
}
