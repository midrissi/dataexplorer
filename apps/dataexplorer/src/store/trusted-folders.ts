import { create } from 'zustand'
import {
  getTrustedFolders,
  getTrustedFoldersUi,
  saveTrustedFolders,
  saveTrustedFoldersUi,
} from '~/lib/storage'
import {
  createTrustedFolder,
  isValidTrustedFolderAlias,
  nextUniqueAlias,
  normalizeTrustedFolders,
  type TrustedFolder,
} from '~/lib/trusted-folders'
import type { TrustedFolderListColumn } from '~/lib/trusted-folders/list-columns'
import { normalizeListColumns } from '~/lib/trusted-folders/list-columns'
import {
  clampPreviewWidth,
  clampSidebarWidth,
  emptyExplorerState,
  normalizeExplorerState,
  type TrustedFolderExplorerState,
  type TrustedFoldersViewMode,
} from '~/lib/trusted-folders/ui-state'

type TrustedFoldersState = {
  revision: number
  touch: () => void
  getFolders: () => TrustedFolder[]
  getAliases: () => string[]
  setFolders: (folders: readonly TrustedFolder[]) => void
  addFolder: (input: { path: string; alias?: string; recursive?: boolean }) => TrustedFolder
  updateFolder: (
    id: string,
    patch: Partial<Pick<TrustedFolder, 'alias' | 'recursive'>>
  ) => { ok: true } | { ok: false; reason: 'missing' | 'invalid' | 'duplicate' }
  removeFolder: (id: string) => void
  getUi: () => ReturnType<typeof getTrustedFoldersUi>
  setSelectedFolderId: (id: string | null) => void
  setViewMode: (viewMode: TrustedFoldersViewMode) => void
  setListColumns: (listColumns: readonly TrustedFolderListColumn[]) => void
  setSidebarWidth: (width: number) => void
  setPreviewWidth: (width: number) => void
  setFilePickerSize: (showPreview: boolean, size: { width: number; height: number } | null) => void
  getExplorer: (folderId: string) => TrustedFolderExplorerState
  patchExplorer: (folderId: string, patch: Partial<TrustedFolderExplorerState>) => void
}

export const useTrustedFoldersStore = create<TrustedFoldersState>()((set, get) => ({
  revision: 0,
  touch: () => set((state) => ({ revision: state.revision + 1 })),

  getFolders: () => getTrustedFolders(),

  getAliases: () =>
    getTrustedFolders()
      .map((folder) => folder.alias.trim())
      .filter(Boolean),

  setFolders: (folders) => {
    saveTrustedFolders(normalizeTrustedFolders(folders))
    get().touch()
  },

  addFolder: (input) => {
    const existing = getTrustedFolders()
    const alias = nextUniqueAlias(input.alias?.trim() || input.path, existing)
    const folder = createTrustedFolder({
      path: input.path,
      alias,
      recursive: input.recursive,
    })
    saveTrustedFolders([...existing, folder])
    const ui = getTrustedFoldersUi()
    saveTrustedFoldersUi({ ...ui, selectedFolderId: folder.id })
    get().touch()
    return folder
  },

  updateFolder: (id, patch) => {
    const existing = getTrustedFolders()
    const current = existing.find((folder) => folder.id === id)
    if (!current) return { ok: false, reason: 'missing' }

    let nextAlias = current.alias
    if (patch.alias !== undefined) {
      const trimmed = patch.alias.trim()
      if (!isValidTrustedFolderAlias(trimmed)) return { ok: false, reason: 'invalid' }
      if (existing.some((folder) => folder.id !== id && folder.alias.trim() === trimmed)) {
        return { ok: false, reason: 'duplicate' }
      }
      nextAlias = trimmed
    }

    const next = existing.map((folder) =>
      folder.id === id
        ? {
            ...folder,
            alias: nextAlias,
            recursive: patch.recursive !== undefined ? patch.recursive : folder.recursive,
          }
        : folder
    )
    saveTrustedFolders(next)
    get().touch()
    return { ok: true }
  },

  removeFolder: (id) => {
    saveTrustedFolders(getTrustedFolders().filter((folder) => folder.id !== id))
    const ui = getTrustedFoldersUi()
    const { [id]: _removed, ...explorers } = ui.explorers
    saveTrustedFoldersUi({
      ...ui,
      selectedFolderId: ui.selectedFolderId === id ? null : ui.selectedFolderId,
      explorers,
    })
    get().touch()
  },

  getUi: () => getTrustedFoldersUi(),

  setSelectedFolderId: (id) => {
    const ui = getTrustedFoldersUi()
    if (ui.selectedFolderId === id) return
    saveTrustedFoldersUi({ ...ui, selectedFolderId: id })
    get().touch()
  },

  setViewMode: (viewMode) => {
    const ui = getTrustedFoldersUi()
    if (ui.viewMode === viewMode) return
    saveTrustedFoldersUi({ ...ui, viewMode })
    get().touch()
  },

  setListColumns: (listColumns) => {
    const ui = getTrustedFoldersUi()
    const next = [...listColumns]
    if (
      next.length === ui.listColumns.length &&
      next.every((id, index) => id === ui.listColumns[index])
    ) {
      return
    }
    saveTrustedFoldersUi({ ...ui, listColumns: normalizeListColumns(next) })
    get().touch()
  },

  setSidebarWidth: (width) => {
    const ui = getTrustedFoldersUi()
    const sidebarWidth = clampSidebarWidth(width)
    if (ui.sidebarWidth === sidebarWidth) return
    saveTrustedFoldersUi({ ...ui, sidebarWidth })
    get().touch()
  },

  setPreviewWidth: (width) => {
    const ui = getTrustedFoldersUi()
    const previewWidth = clampPreviewWidth(width)
    if (ui.previewWidth === previewWidth) return
    saveTrustedFoldersUi({ ...ui, previewWidth })
    get().touch()
  },

  setFilePickerSize: (showPreview, size) => {
    const ui = getTrustedFoldersUi()
    const key = showPreview ? 'filePickerSizePreview' : 'filePickerSize'
    const current = ui[key]
    if (size == null) {
      if (current == null) return
      saveTrustedFoldersUi({ ...ui, [key]: null })
      get().touch()
      return
    }
    const next = { width: Math.round(size.width), height: Math.round(size.height) }
    if (current && current.width === next.width && current.height === next.height) return
    saveTrustedFoldersUi({ ...ui, [key]: next })
    get().touch()
  },

  getExplorer: (folderId) =>
    normalizeExplorerState(getTrustedFoldersUi().explorers[folderId] ?? emptyExplorerState()),

  patchExplorer: (folderId, patch) => {
    const ui = getTrustedFoldersUi()
    const current = normalizeExplorerState(ui.explorers[folderId] ?? emptyExplorerState())
    const next = normalizeExplorerState({ ...current, ...patch })
    saveTrustedFoldersUi({
      ...ui,
      explorers: { ...ui.explorers, [folderId]: next },
    })
    get().touch()
  },
}))
