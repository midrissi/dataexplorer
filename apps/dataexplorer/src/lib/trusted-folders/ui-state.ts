import {
  DEFAULT_LIST_COLUMNS,
  normalizeListColumns,
  type TrustedFolderListColumn,
} from './list-columns'

export type TrustedFoldersViewMode = 'tree' | 'icons'

export type TrustedFolderExplorerState = {
  expandedPaths: string[]
  selectedPath: string | null
  selectedKind: 'file' | 'directory' | null
  currentDir: string | null
}

export type TrustedFoldersUiState = {
  sidebarWidth: number
  previewWidth: number
  viewMode: TrustedFoldersViewMode
  selectedFolderId: string | null
  listColumns: TrustedFolderListColumn[]
  explorers: Record<string, TrustedFolderExplorerState>
  /** Last size of the file picker without a preview pane. Null = use default. */
  filePickerSize: { width: number; height: number } | null
  /** Last size of the file picker with a preview pane. Null = use default. */
  filePickerSizePreview: { width: number; height: number } | null
}

export const DEFAULT_TRUSTED_FOLDERS_UI: TrustedFoldersUiState = {
  sidebarWidth: 256,
  previewWidth: 224,
  viewMode: 'tree',
  selectedFolderId: null,
  listColumns: [...DEFAULT_LIST_COLUMNS],
  explorers: {},
  filePickerSize: null,
  filePickerSizePreview: null,
}

const MIN_SIDEBAR = 160
const MAX_SIDEBAR = 420
const MIN_PREVIEW = 160
const MAX_PREVIEW = 420
const MAX_EXPANDED = 200

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function parseDialogSize(raw: unknown): { width: number; height: number } | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const width = Number(record.width)
  const height = Number(record.height)
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null
  return { width: Math.round(width), height: Math.round(height) }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export function emptyExplorerState(): TrustedFolderExplorerState {
  return {
    expandedPaths: [],
    selectedPath: null,
    selectedKind: null,
    currentDir: null,
  }
}

export function normalizeExplorerState(raw: unknown): TrustedFolderExplorerState {
  const base = emptyExplorerState()
  if (!raw || typeof raw !== 'object') return base
  const record = raw as Record<string, unknown>
  const expanded = Array.isArray(record.expandedPaths)
    ? record.expandedPaths.filter(
        (item): item is string => typeof item === 'string' && item.length > 0
      )
    : []
  const kind = record.selectedKind
  return {
    expandedPaths: [...new Set(expanded)].slice(0, MAX_EXPANDED),
    selectedPath: asString(record.selectedPath),
    selectedKind: kind === 'file' || kind === 'directory' ? kind : null,
    currentDir: asString(record.currentDir),
  }
}

export function normalizeTrustedFoldersUi(raw: unknown): TrustedFoldersUiState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TRUSTED_FOLDERS_UI }
  const record = raw as Record<string, unknown>
  const viewMode = record.viewMode === 'icons' ? 'icons' : 'tree'
  const explorers: Record<string, TrustedFolderExplorerState> = {}
  if (record.explorers && typeof record.explorers === 'object') {
    for (const [id, value] of Object.entries(record.explorers as Record<string, unknown>)) {
      if (!id) continue
      explorers[id] = normalizeExplorerState(value)
    }
  }
  return {
    sidebarWidth: clamp(Number(record.sidebarWidth), MIN_SIDEBAR, MAX_SIDEBAR),
    previewWidth: clamp(Number(record.previewWidth), MIN_PREVIEW, MAX_PREVIEW),
    viewMode,
    selectedFolderId: asString(record.selectedFolderId),
    listColumns: normalizeListColumns(record.listColumns),
    explorers,
    filePickerSize: parseDialogSize(record.filePickerSize),
    filePickerSizePreview: parseDialogSize(record.filePickerSizePreview),
  }
}

export function clampSidebarWidth(width: number): number {
  return clamp(width, MIN_SIDEBAR, MAX_SIDEBAR)
}

export function clampPreviewWidth(width: number): number {
  return clamp(width, MIN_PREVIEW, MAX_PREVIEW)
}
