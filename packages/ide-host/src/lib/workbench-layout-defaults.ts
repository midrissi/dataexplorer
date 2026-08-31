export interface WorkbenchLayoutPrefs {
  sidebarWidth: number
  panelHeight: number
  settingsNavWidth: number
  terminalSessionListWidth: number
}

export const DEFAULT_WORKBENCH_LAYOUT: WorkbenchLayoutPrefs = {
  sidebarWidth: 256,
  panelHeight: 224,
  settingsNavWidth: 224,
  terminalSessionListWidth: 192,
}

export const WORKBENCH_LAYOUT_LIMITS = {
  sidebarWidth: { min: 180, max: 520 },
  panelHeight: { min: 100, max: 640 },
  settingsNavWidth: { min: 160, max: 420 },
  /** Min fits a terminal icon; below `COMPACT_MAX` labels hide. */
  terminalSessionListWidth: { min: 32, max: 280 },
} as const

/** Session list shows icons only at or below this width. */
export const TERMINAL_SESSION_LIST_COMPACT_MAX = 48

export function isTerminalSessionListCompact(width: number): boolean {
  return width <= TERMINAL_SESSION_LIST_COMPACT_MAX
}
