import { ScrollArea, TooltipProvider } from '@4d/ui'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import { ExtensionManagerListItem } from './extension-manager-list-item'

function ListSection({
  title,
  entries,
  selectedId,
  onSelect,
  onToggle,
  onUninstall,
}: {
  title: string
  entries: ExtensionCatalogEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (entry: ExtensionCatalogEntry, enabled: boolean) => void
  onUninstall: (entry: ExtensionCatalogEntry) => void
}) {
  if (entries.length === 0) return null

  return (
    <section className="mb-3">
      <h2 className="sticky top-0 z-10 bg-sidebar/95 px-2 py-1.5 font-medium text-[10px] text-muted-foreground uppercase tracking-wider backdrop-blur-sm">
        {title}
        <span className="ml-1.5 text-muted-foreground/70 tabular-nums">{entries.length}</span>
      </h2>
      <ul className="space-y-0.5 px-1.5">
        {entries.map((entry) => (
          <ExtensionManagerListItem
            key={entry.id}
            entry={entry}
            selected={selectedId === entry.id}
            onSelect={() => onSelect(entry.id)}
            onToggle={(enabled) => onToggle(entry, enabled)}
            onUninstall={() => onUninstall(entry)}
          />
        ))}
      </ul>
    </section>
  )
}

export function ExtensionManagerList({
  entries,
  selectedId,
  onSelect,
  onToggle,
  onUninstall,
  emptyLabel,
}: {
  entries: ExtensionCatalogEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (entry: ExtensionCatalogEntry, enabled: boolean) => void
  onUninstall: (entry: ExtensionCatalogEntry) => void
  emptyLabel: string
}) {
  const { t } = useIdeTranslation()

  const required = entries.filter((entry) => entry.required)
  const optional = entries.filter((entry) => !entry.required)

  if (entries.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-12 text-center">
        <p className="text-muted-foreground text-sm">{emptyLabel}</p>
      </div>
    )
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <TooltipProvider delayDuration={400}>
        <div className="py-1.5">
          <ListSection
            title={t('extensions.sectionRequired')}
            entries={required}
            selectedId={selectedId}
            onSelect={onSelect}
            onToggle={onToggle}
            onUninstall={onUninstall}
          />
          <ListSection
            title={t('extensions.sectionInstalled')}
            entries={optional}
            selectedId={selectedId}
            onSelect={onSelect}
            onToggle={onToggle}
            onUninstall={onUninstall}
          />
        </div>
      </TooltipProvider>
    </ScrollArea>
  )
}
