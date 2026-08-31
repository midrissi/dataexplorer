import { configurationStore } from '../services/configuration-store'
import {
  DEFAULT_WORKBENCH_LAYOUT,
  WORKBENCH_LAYOUT_LIMITS,
  type WorkbenchLayoutPrefs,
} from './workbench-layout-defaults'

export type { WorkbenchLayoutPrefs }
export { DEFAULT_WORKBENCH_LAYOUT, WORKBENCH_LAYOUT_LIMITS }

export function normalizeWorkbenchLayout(raw: unknown): WorkbenchLayoutPrefs {
  const parsed =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<WorkbenchLayoutPrefs>)
      : {}
  return {
    sidebarWidth: clampLayout(
      parsed.sidebarWidth,
      WORKBENCH_LAYOUT_LIMITS.sidebarWidth,
      DEFAULT_WORKBENCH_LAYOUT.sidebarWidth
    ),
    panelHeight: clampLayout(
      parsed.panelHeight,
      WORKBENCH_LAYOUT_LIMITS.panelHeight,
      DEFAULT_WORKBENCH_LAYOUT.panelHeight
    ),
    settingsNavWidth: clampLayout(
      parsed.settingsNavWidth,
      WORKBENCH_LAYOUT_LIMITS.settingsNavWidth,
      DEFAULT_WORKBENCH_LAYOUT.settingsNavWidth
    ),
    terminalSessionListWidth: clampLayout(
      parsed.terminalSessionListWidth,
      WORKBENCH_LAYOUT_LIMITS.terminalSessionListWidth,
      DEFAULT_WORKBENCH_LAYOUT.terminalSessionListWidth
    ),
  }
}

export function loadWorkbenchLayout(): WorkbenchLayoutPrefs {
  return normalizeWorkbenchLayout(configurationStore.get('workbench.layout'))
}

export function saveWorkbenchLayout(layout: WorkbenchLayoutPrefs): void {
  void configurationStore.update('workbench.layout', normalizeWorkbenchLayout(layout), 'user')
}

function clampLayout(
  value: unknown,
  limits: { min: number; max: number },
  fallback: number
): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(limits.max, Math.max(limits.min, Math.round(value)))
}
