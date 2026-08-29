import { ScrollArea, TooltipProvider } from '@4d/ui'
import { useIdeTranslation } from '../i18n/provider'
import type { ExtensionCatalogEntry } from '../services/extension-catalog'
import {
  type ExtensionListEmptyReason,
  ExtensionManagerListEmpty,
} from './extension-manager-list-empty'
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
    <section>
      <div className="sticky top-0 z-10 flex items-center gap-1.5 border-border/50 border-b bg-muted/25 px-2 py-1 backdrop-blur-sm">
        <h2 className="min-w-0 flex-1 font-medium text-[10px] text-muted-foreground uppercase tracking-wider">
          {title}
        </h2>
        <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground tabular-nums">
          {entries.length}
        </span>
      </div>
      <ul className="bg-background/40">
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
  emptyReason,
  emptyQuery,
  emptyFilterLabel,
  onClearSearch,
  onClearFilter,
  onInstall,
}: {
  entries: ExtensionCatalogEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (entry: ExtensionCatalogEntry, enabled: boolean) => void
  onUninstall: (entry: ExtensionCatalogEntry) => void
  emptyReason: ExtensionListEmptyReason
  emptyQuery?: string
  emptyFilterLabel?: string
  onClearSearch?: () => void
  onClearFilter?: () => void
  onInstall?: () => void
}) {
  const { t } = useIdeTranslation()

  const required = entries.filter((entry) => entry.required)
  const optional = entries.filter((entry) => !entry.required)

  if (entries.length === 0) {
    return (
      <ExtensionManagerListEmpty
        reason={emptyReason}
        query={emptyQuery}
        filterLabel={emptyFilterLabel}
        onClearSearch={onClearSearch}
        onClearFilter={onClearFilter}
        onInstall={onInstall}
      />
    )
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <TooltipProvider delayDuration={400}>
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
      </TooltipProvider>
    </ScrollArea>
  )
}
