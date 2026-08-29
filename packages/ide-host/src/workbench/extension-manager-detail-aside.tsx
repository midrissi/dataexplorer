import type { ReactNode } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { type ContributeChip, contributeChipLabel } from './extension-contribute-summary'
import { unsupportedHostLabel } from './extension-environment-label'

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-border/40 border-b px-2 py-1.5 last:border-b-0">
      <dt className="shrink-0 font-medium text-[9px] text-muted-foreground uppercase tracking-wider">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-[11px] leading-snug [overflow-wrap:anywhere]">
        {children}
      </dd>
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
      className="flex w-full shrink-0 flex-col gap-3 md:w-60 lg:w-64"
      aria-label={t('extensions.details')}
    >
      <div className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <p className="min-w-0 flex-1 font-medium text-xs">{t('extensions.installation')}</p>
        </div>
        <dl className="bg-background/40">
          <MetaRow label={t('extensions.identifier')}>
            <span className="font-mono text-[10px]">{entry.id}</span>
          </MetaRow>
          <MetaRow label={t('extensions.version')}>
            <span className="font-mono tabular-nums">{entry.version ?? '—'}</span>
          </MetaRow>
          <MetaRow label={t('extensions.publisher')}>{publisher}</MetaRow>
          <MetaRow label={t('extensions.status')}>
            {entry.required
              ? t('extensions.required')
              : !entry.hostSupported
                ? unsupportedHostLabel(entry, t)
                : entry.enabled
                  ? t('extensions.enabled')
                  : t('extensions.disabled')}
          </MetaRow>
          <MetaRow label={t('extensions.environments')}>
            <span className="font-mono text-[10px]">{entry.environments.join(', ')}</span>
          </MetaRow>
          {entry.extensionDependencies && entry.extensionDependencies.length > 0 ? (
            <MetaRow label={t('extensions.dependsOn')}>
              <span className="font-mono text-[10px]">
                {entry.extensionDependencies.join(', ')}
              </span>
            </MetaRow>
          ) : null}
          <MetaRow label={t('extensions.source')}>
            {entry.builtin
              ? t('extensions.native')
              : entry.unpackedPath
                ? t('extensions.dev')
                : t('extensions.local')}
          </MetaRow>
          {entry.unpackedPath ? (
            <MetaRow label={t('extensions.unpackedFolder')}>
              <span className="font-mono text-[10px]" title={entry.unpackedPath}>
                {entry.unpackedPath}
              </span>
            </MetaRow>
          ) : null}
          {entry.icon ? (
            <MetaRow label={t('extensions.icon')}>
              <span className="font-mono text-[10px]">{entry.icon}</span>
            </MetaRow>
          ) : null}
        </dl>
        {entry.unpackedPath ? (
          <p className="border-border/50 border-t bg-muted/15 px-2 py-1.5 text-[10px] text-muted-foreground leading-snug">
            {t('extensions.unpackedHint')}
          </p>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <p className="min-w-0 flex-1 font-medium text-xs">{t('extensions.contributions')}</p>
          {chips.length > 0 ? (
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground tabular-nums">
              {chips.length}
            </span>
          ) : null}
        </div>
        <div className="bg-background/40 px-2 py-1.5">
          {chips.length > 0 ? (
            <ul className="flex flex-wrap gap-1">
              {chips.map((chip) => (
                <li key={chip.key}>
                  <span className="inline-flex h-4 items-center rounded border border-border/70 bg-muted/50 px-1.5 font-medium text-[9px] text-muted-foreground uppercase tracking-wide">
                    {contributeChipLabel(t, chip)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[10px] text-muted-foreground">{t('extensions.noContributions')}</p>
          )}
        </div>
      </div>

      {fileKeys.length > 0 ? (
        <div className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
          <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
            <p className="min-w-0 flex-1 font-medium text-xs">{t('extensions.files')}</p>
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground tabular-nums">
              {fileKeys.length}
            </span>
          </div>
          <ul className="bg-background/40">
            {fileKeys.map((path) => (
              <li
                key={path}
                className="truncate border-border/40 border-b px-2 py-1 font-mono text-[10px] text-muted-foreground last:border-b-0"
              >
                {path}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  )
}
