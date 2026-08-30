import type { DocumentChangeEvent, EditorDocument } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { documentHistoryManager } from '../lib/document-history'

/**
 * Sync open buffers with disk (VS Code-style):
 * - Missing files → mark deleted (or close when `closeWhenFileRemoved`)
 * - Files that reappear / change on disk → reload clean (non-dirty) buffers
 */
export async function reconcileOpenDocumentsWithDisk(options: {
  documentManager: DocumentManager
  exists: (path: string) => Promise<boolean>
  readTextFile?: (path: string) => Promise<string>
  onChange: (event: DocumentChangeEvent) => void
  /** When set, only reconcile documents at/under these paths. */
  paths?: readonly string[]
  /**
   * When true, close missing files instead of marking them deleted/dirty.
   * Use `onCloseRemoved` to close workbench tabs (buffer is closed here).
   */
  closeWhenFileRemoved?: boolean
  /** Close editor tab(s) for a path that disappeared from disk. */
  onCloseRemoved?: (path: string) => void
}): Promise<EditorDocument[]> {
  const changed: EditorDocument[] = []
  const pathFilter = options.paths?.map((path) => path.replace(/\\/g, '/'))
  const closeWhenRemoved = options.closeWhenFileRemoved === true

  for (const doc of options.documentManager.listOpen()) {
    if (doc.virtual) continue
    if (pathFilter && !pathMatchesAny(doc.uri.path, pathFilter)) continue

    const onDisk = await options.exists(doc.uri.path)
    if (!onDisk) {
      if (closeWhenRemoved) {
        const path = doc.uri.path
        options.onCloseRemoved?.(path)
        options.documentManager.closeMatchingPath(path)
        documentHistoryManager.clearMatchingPath(path)
        continue
      }
      if (!doc.deletedFromDisk) {
        const updated = options.documentManager.markDeletedFromDisk(doc.uri)
        if (updated) {
          changed.push(updated)
          options.onChange({
            uri: updated.uri,
            content: updated.content,
            isDirty: updated.isDirty,
            deletedFromDisk: true,
          })
        }
      }
      continue
    }

    if (doc.isDirty) {
      if (doc.deletedFromDisk) {
        const updated = options.documentManager.clearDeletedFromDisk(doc.uri)
        if (updated) {
          changed.push(updated)
          options.onChange({
            uri: updated.uri,
            content: updated.content,
            isDirty: updated.isDirty,
            deletedFromDisk: false,
          })
        }
      }
      continue
    }

    const reloaded = await options.documentManager.reloadFromDisk(doc.uri)
    if (reloaded) {
      // External disk change — reset undo baseline for this path.
      documentHistoryManager.clear(doc.uri.path)
      changed.push(reloaded)
      options.onChange({
        uri: reloaded.uri,
        content: reloaded.content,
        isDirty: reloaded.isDirty,
        deletedFromDisk: false,
      })
    }
  }
  return changed
}

function pathMatchesAny(docPath: string, filters: readonly string[]): boolean {
  const normalized = docPath.replace(/\\/g, '/')
  for (const filter of filters) {
    if (
      normalized === filter ||
      normalized.startsWith(`${filter}/`) ||
      filter.startsWith(`${normalized}/`)
    ) {
      return true
    }
  }
  return false
}
