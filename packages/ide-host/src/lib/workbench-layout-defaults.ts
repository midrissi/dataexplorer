export interface WorkbenchLayoutPrefs {
  sidebarWidth: number
  panelHeight: number
  settingsNavWidth: number
}

export const DEFAULT_WORKBENCH_LAYOUT: WorkbenchLayoutPrefs = {
  sidebarWidth: 256,
  panelHeight: 224,
  settingsNavWidth: 224,
}

export const WORKBENCH_LAYOUT_LIMITS = {
  sidebarWidth: { min: 180, max: 520 },
  panelHeight: { min: 100, max: 640 },
  settingsNavWidth: { min: 160, max: 420 },
} as const
