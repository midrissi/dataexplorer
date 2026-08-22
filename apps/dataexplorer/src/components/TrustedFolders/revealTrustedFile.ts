import { explorerStateForTrustedFile } from '~/lib/trusted-folders/reveal-file'
import { useTabsStore } from '~/store/tabs'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

/** Open the Files tab and select this path in the explorer. */
export function revealTrustedFile(alias: string, relativePath: string): void {
  const folders = useTrustedFoldersStore.getState().getFolders()
  const target = explorerStateForTrustedFile(folders, alias, relativePath)
  useTabsStore.getState().openTrustedFoldersTab()
  const store = useTrustedFoldersStore.getState()
  store.setSelectedFolderId(target.folderId)
  const current = store.getExplorer(target.folderId)
  store.patchExplorer(target.folderId, {
    selectedPath: target.selectedPath,
    selectedKind: target.selectedKind,
    expandedPaths: [...new Set([...current.expandedPaths, ...target.expandedPaths])],
    currentDir: target.currentDir,
  })
}
