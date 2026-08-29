import { Badge } from '@4d/ui'
import type { ReactNode } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import type { ContributeChip } from './extension-contribute-summary'

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5 py-2">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-sm leading-snug [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

export function ExtensionManagerDetailAside({
  entry,
  publisher,
  chips,
}: {
  entry: ExtensionCatalogEntry
  publisher: string
  chips: ContributeChip[]
}) {
  const { t } = useIdeTranslation()
  const fileKeys = entry.files ? Object.keys(entry.files).sort((a, b) => a.localeCompare(b)) : []

  return (
    <aside
      className="w-full shrink-0 border-border border-t bg-muted/10 px-5 py-5 md:w-64 md:border-t-0 md:border-l lg:w-72"
      aria-label={t('extensions.details')}
    >
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="mb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide">
            {t('extensions.installation')}
          </h3>
          <dl>
            <MetaRow label={t('extensions.identifier')}>
              <span className="font-mono text-xs">{entry.id}</span>
            </MetaRow>
            <MetaRow label={t('extensions.version')}>{entry.version ?? '—'}</MetaRow>
            <MetaRow label={t('extensions.publisher')}>{publisher}</MetaRow>
            <MetaRow label={t('extensions.status')}>
              {entry.required
                ? t('extensions.required')
                : entry.enabled
                  ? t('extensions.enabled')
                  : t('extensions.disabled')}
            </MetaRow>
            <MetaRow label={t('extensions.source')}>
              {entry.builtin
                ? t('extensions.native')
                : entry.unpackedPath
                  ? t('extensions.dev')
                  : t('extensions.local')}
            </MetaRow>
            {entry.unpackedPath ? (
              <MetaRow label={t('extensions.unpackedFolder')}>
                <span className="font-mono text-xs" title={entry.unpackedPath}>
                  {entry.unpackedPath}
                </span>
                <p className="mt-1 text-muted-foreground text-xs leading-snug">
                  {t('extensions.unpackedHint')}
                </p>
              </MetaRow>
            ) : null}
            {entry.icon ? <MetaRow label={t('extensions.icon')}>{entry.icon}</MetaRow> : null}
          </dl>
        </section>

        <section>
          <h3 className="mb-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">
            {t('extensions.contributions')}
          </h3>
          {chips.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <li key={chip.key}>
                  <Badge variant="secondary" className="font-normal">
                    {chip.label}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">{t('extensions.noContributions')}</p>
          )}
        </section>

        {fileKeys.length > 0 ? (
          <section>
            <h3 className="mb-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">
              {t('extensions.files')}
            </h3>
            <ul className="space-y-1">
              {fileKeys.map((path) => (
                <li key={path} className="truncate font-mono text-muted-foreground text-xs">
                  {path}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </aside>
  )
}
