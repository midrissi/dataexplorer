import type { DocumentChangeEvent, EditorDocument } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'

/**
 * Sync open buffers with disk existence (VS Code-style deleted tabs).
 * Missing files are marked deleted; files that reappear clear the flag.
 */
export async function reconcileOpenDocumentsWithDisk(options: {
  documentManager: DocumentManager
  exists: (path: string) => Promise<boolean>
  onChange: (event: DocumentChangeEvent) => void
}): Promise<EditorDocument[]> {
  const changed: EditorDocument[] = []
  for (const doc of options.documentManager.listOpen()) {
    if (doc.virtual) continue
    const onDisk = await options.exists(doc.uri.path)
    if (!onDisk && !doc.deletedFromDisk) {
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
    } else if (onDisk && doc.deletedFromDisk) {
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
  }
  return changed
}
