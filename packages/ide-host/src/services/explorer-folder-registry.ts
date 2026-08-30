import type { ExplorerFolderContribution, ExtensionManifest } from '@4d/ide-extension-api'
import type { ContributedVirtualFolder } from '@4d/ide-project'
import { isExtensionEnabled } from './extension-state-store'

/** Map enabled extensions' `explorerFolders` into virtual-tree contributions. */
export function listContributedExplorerFolders(
  manifests: readonly ExtensionManifest[]
): ContributedVirtualFolder[] {
  const folders: ContributedVirtualFolder[] = []
  const seen = new Set<string>()

  for (const manifest of manifests) {
    if (!isExtensionEnabled(manifest.id)) continue
    for (const entry of manifest.contributes.explorerFolders ?? []) {
      const folder = toContributedFolder(entry)
      const key = `${folder.base}:${folder.path}`
      if (seen.has(key)) continue
      seen.add(key)
      folders.push(folder)
    }
  }

  return folders
}

function toContributedFolder(entry: ExplorerFolderContribution): ContributedVirtualFolder {
  return {
    kind: 'directory',
    name: entry.name,
    path: entry.path,
    base: entry.base ?? 'package',
    labelKey: entry.labelKey,
    after: entry.after,
  }
}
