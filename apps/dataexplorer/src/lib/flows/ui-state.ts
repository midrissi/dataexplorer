/** Persisted Flows editor UI preferences (per database). */

export type FlowsDockTab = 'library' | 'nodes' | 'inspector' | 'log' | 'ai'

export type FlowWatchExpression = {
  id: string
  expression: string
}

export type FlowsUiState = {
  selectedFlowId: string | null
  /** Last selected block id per flow document. */
  selectedNodeByFlowId: Record<string, string>
  /** Debug watch expressions per flow document. */
  watchesByFlowId: Record<string, FlowWatchExpression[]>
  dockTab: FlowsDockTab
  dockHeight: number
  libraryWidth: number
  paletteWidth: number
  dockCollapsed: boolean
  /** Pan/highlight the block currently executing during a run. */
  followCurrentStep: boolean
  /** Clear the run log when starting a new run. */
  clearLogsBeforeRun: boolean
}

export const FLOWS_LIBRARY_MIN = 200
export const FLOWS_LIBRARY_MAX = 420
export const FLOWS_LIBRARY_DEFAULT = 240

export const FLOWS_PALETTE_MIN = 220
export const FLOWS_PALETTE_MAX = 420
export const FLOWS_PALETTE_DEFAULT = 240

export const FLOWS_DOCK_MIN = 160
export const FLOWS_DOCK_MAX = 520
export const FLOWS_DOCK_DEFAULT = 260
export const FLOWS_DOCK_HEADER_HEIGHT = 36

const DOCK_TABS: readonly FlowsDockTab[] = ['library', 'nodes', 'inspector', 'log', 'ai']

export const DEFAULT_FLOWS_UI: FlowsUiState = {
  selectedFlowId: null,
  selectedNodeByFlowId: {},
  watchesByFlowId: {},
  dockTab: 'inspector',
  dockHeight: FLOWS_DOCK_DEFAULT,
  libraryWidth: FLOWS_LIBRARY_DEFAULT,
  paletteWidth: FLOWS_PALETTE_DEFAULT,
  dockCollapsed: false,
  followCurrentStep: true,
  clearLogsBeforeRun: false,
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export function clampFlowsLibraryWidth(width: number): number {
  return clamp(width, FLOWS_LIBRARY_MIN, FLOWS_LIBRARY_MAX)
}

export function clampFlowsPaletteWidth(width: number): number {
  return clamp(width, FLOWS_PALETTE_MIN, FLOWS_PALETTE_MAX)
}

export function clampFlowsDockHeight(height: number): number {
  return clamp(height, FLOWS_DOCK_MIN, FLOWS_DOCK_MAX)
}

export function asFlowsDockTab(raw: unknown): FlowsDockTab {
  return DOCK_TABS.includes(raw as FlowsDockTab) ? (raw as FlowsDockTab) : DEFAULT_FLOWS_UI.dockTab
}

function normalizeWatchesByFlowId(raw: unknown): Record<string, FlowWatchExpression[]> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, FlowWatchExpression[]> = {}
  for (const [flowId, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!flowId || !Array.isArray(list)) continue
    const watches: FlowWatchExpression[] = []
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const record = item as Record<string, unknown>
      const id = asString(record.id)
      const expression = typeof record.expression === 'string' ? record.expression : ''
      if (!id) continue
      watches.push({ id, expression })
    }
    out[flowId] = watches
  }
  return out
}

export function normalizeFlowsUi(raw: unknown): FlowsUiState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FLOWS_UI }
  const record = raw as Record<string, unknown>
  const selectedNodeByFlowId: Record<string, string> = {}
  if (record.selectedNodeByFlowId && typeof record.selectedNodeByFlowId === 'object') {
    for (const [flowId, nodeId] of Object.entries(
      record.selectedNodeByFlowId as Record<string, unknown>
    )) {
      if (!flowId || typeof nodeId !== 'string' || !nodeId) continue
      selectedNodeByFlowId[flowId] = nodeId
    }
  }
  return {
    selectedFlowId: asString(record.selectedFlowId),
    selectedNodeByFlowId,
    watchesByFlowId: normalizeWatchesByFlowId(record.watchesByFlowId),
    dockTab: asFlowsDockTab(record.dockTab),
    dockHeight: clampFlowsDockHeight(Number(record.dockHeight)),
    libraryWidth: clampFlowsLibraryWidth(Number(record.libraryWidth)),
    paletteWidth: clampFlowsPaletteWidth(Number(record.paletteWidth)),
    dockCollapsed: record.dockCollapsed === true,
    followCurrentStep: record.followCurrentStep !== false,
    clearLogsBeforeRun: record.clearLogsBeforeRun === true,
  }
}
