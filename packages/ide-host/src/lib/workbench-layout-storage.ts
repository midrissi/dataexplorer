const LAYOUT_KEY = '4d-ide:workbench-layout'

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

export function loadWorkbenchLayout(): WorkbenchLayoutPrefs {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY)
    if (!raw) return { ...DEFAULT_WORKBENCH_LAYOUT }
    const parsed = JSON.parse(raw) as Partial<WorkbenchLayoutPrefs>
    return {
      sidebarWidth: clampLayout(
        parsed.sidebarWidth,
        WORKBENCH_LAYOUT_LIMITS.sidebarWidth,
        DEFAULT_WORKBENCH_LAYOUT.sidebarWidth,
      ),
      panelHeight: clampLayout(
        parsed.panelHeight,
        WORKBENCH_LAYOUT_LIMITS.panelHeight,
        DEFAULT_WORKBENCH_LAYOUT.panelHeight,
      ),
      settingsNavWidth: clampLayout(
        parsed.settingsNavWidth,
        WORKBENCH_LAYOUT_LIMITS.settingsNavWidth,
        DEFAULT_WORKBENCH_LAYOUT.settingsNavWidth,
      ),
    }
  } catch {
    return { ...DEFAULT_WORKBENCH_LAYOUT }
  }
}

export function saveWorkbenchLayout(layout: WorkbenchLayoutPrefs): void {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
  } catch {
    /* ignore */
  }
}

function clampLayout(
  value: unknown,
  limits: { min: number; max: number },
  fallback: number,
): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(limits.max, Math.max(limits.min, value))
}
