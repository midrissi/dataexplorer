import type { DocumentChangeEvent, EditorDocument, Uri } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { documentHistoryManager } from '../lib/document-history'
import {
  isSettingsJsonPath,
  VIRTUAL_PROJECT_SETTINGS_PATH,
  VIRTUAL_USER_SETTINGS_PATH,
} from './configuration-builtins'

export function collectSettingsJsonPaths(options: {
  userFilePath?: string | null
  projectFilePath?: string | null
}): string[] {
  const paths = [VIRTUAL_USER_SETTINGS_PATH, VIRTUAL_PROJECT_SETTINGS_PATH]
  if (options.userFilePath) paths.push(options.userFilePath)
  if (options.projectFilePath) paths.push(options.projectFilePath)
  return paths
}

/**
 * Re-read a clean settings.json buffer from disk.
 * Skips dirty editors so unsaved JSON edits are not overwritten.
 */
export async function reloadCleanSettingsJsonDocument(
  documentManager: DocumentManager,
  uri: Uri
): Promise<EditorDocument | undefined> {
  if (!isSettingsJsonPath(uri.path)) return undefined
  const reloaded = await documentManager.reloadFromDisk(uri)
  if (reloaded) documentHistoryManager.clear(uri.path)
  return reloaded
}

export async function reloadOpenSettingsJsonDocuments(options: {
  documentManager: DocumentManager
  onChange: (event: DocumentChangeEvent) => void
  paths: readonly string[]
}): Promise<EditorDocument[]> {
  const changed: EditorDocument[] = []
  const seen = new Set<string>()
  for (const path of options.paths) {
    const normalized = path.replace(/\\/g, '/')
    if (seen.has(normalized)) continue
    seen.add(normalized)
    const uri = createUri(normalized)
    const reloaded = await reloadCleanSettingsJsonDocument(options.documentManager, uri)
    if (!reloaded) continue
    changed.push(reloaded)
    options.onChange({
      uri: reloaded.uri,
      content: reloaded.content,
      isDirty: reloaded.isDirty,
      deletedFromDisk: false,
    })
  }
  return changed
}
