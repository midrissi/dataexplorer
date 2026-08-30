const RECENT_COMMANDS_KEY = '4d-ide:recent-commands'
const MAX_RECENT_COMMANDS = 12

/** Commands that should never appear in the palette MRU. */
const EXCLUDED_RECENT_COMMAND_IDS = new Set(['workbench.showCommandPalette', 'workbench.goToFile'])

export function isRecentCommandEligible(commandId: string): boolean {
  if (!commandId || EXCLUDED_RECENT_COMMAND_IDS.has(commandId)) return false
  // Synthetic recent-project rows live in their own palette group.
  if (commandId.startsWith('workbench.openRecent.')) return false
  return true
}

export function getRecentCommandIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_COMMANDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (id): id is string => typeof id === 'string' && isRecentCommandEligible(id)
    )
  } catch {
    return []
  }
}

export function addRecentCommand(commandId: string): void {
  if (!isRecentCommandEligible(commandId)) return
  const next = [commandId, ...getRecentCommandIds().filter((id) => id !== commandId)].slice(
    0,
    MAX_RECENT_COMMANDS
  )
  try {
    localStorage.setItem(RECENT_COMMANDS_KEY, JSON.stringify(next))
  } catch {
    /* private browsing / quota */
  }
  window.dispatchEvent(new CustomEvent(RECENT_COMMANDS_CHANGED_EVENT))
}

export const RECENT_COMMANDS_CHANGED_EVENT = 'ide-recent-commands-changed'
