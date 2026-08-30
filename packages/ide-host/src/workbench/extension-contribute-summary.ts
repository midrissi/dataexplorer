import type { ExtensionCatalogEntry } from '../services/extension-catalog'

export type ContributeChip = { key: string; count: number }

/** Build short contribution chips for list/detail badges. */
export function contributeChips(entry: ExtensionCatalogEntry): ContributeChip[] {
  const chips: ContributeChip[] = []
  const c = entry.contributes
  const sidebar = c.views?.sidebar?.length ?? 0
  const panel = c.views?.panel?.length ?? 0
  const titleBar = c.titleBar?.length ?? 0
  const editors = c.editors?.length ?? 0
  const commands = c.commands?.length ?? 0
  const languages = c.languages?.length ?? 0
  const lsp = c.languageServers?.length ?? 0
  const settings = c.settings?.length ?? 0

  if (sidebar) chips.push({ key: 'sidebar', count: sidebar })
  if (panel) chips.push({ key: 'panel', count: panel })
  if (titleBar) chips.push({ key: 'titleBar', count: titleBar })
  if (editors) chips.push({ key: 'editors', count: editors })
  if (commands) chips.push({ key: 'commands', count: commands })
  if (languages) chips.push({ key: 'languages', count: languages })
  if (lsp) chips.push({ key: 'lsp', count: lsp })
  if (settings) chips.push({ key: 'settings', count: settings })
  return chips
}

export function contributeChipLabel(
  t: (key: string, params?: Record<string, string>) => string,
  chip: ContributeChip
): string {
  return t(`extensions.chip.${chip.key}`, { count: String(chip.count) })
}

export function extensionInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]
  const second = parts[1]
  if (!first) return '?'
  if (!second) return first.slice(0, 2).toUpperCase()
  return `${first[0] ?? ''}${second[0] ?? ''}`.toUpperCase()
}
