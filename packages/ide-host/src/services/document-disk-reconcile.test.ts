import { describe, expect, it } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from '@4d/ide-project'
import { reconcileOpenDocumentsWithDisk } from './document-disk-reconcile'

function memoryFs(files: Map<string, string>) {
  return {
    readTextFile: async (path: string) => {
      const content = files.get(path)
      if (content === undefined) throw new Error(`missing ${path}`)
      return content
    },
    writeTextFile: async (path: string, content: string) => {
      files.set(path, content)
    },
    exists: async (path: string) => files.has(path),
    mkdir: async () => {},
    remove: async () => {},
    rename: async () => {},
    copy: async () => {},
    watch: () => ({ dispose: () => {} }),
    listDir: async () => [],
  }
}

describe('reconcileOpenDocumentsWithDisk', () => {
  it('marks missing open files deleted', async () => {
    const files = new Map([['/a.txt', 'x']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/a.txt')
    await manager.open(uri)
    files.delete('/a.txt')

    const events: Array<{ deletedFromDisk?: boolean }> = []
    await reconcileOpenDocumentsWithDisk({
      documentManager: manager,
      exists: async (path) => files.has(path),
      onChange: (event) => events.push(event),
    })

    expect(manager.get(uri)?.deletedFromDisk).toBe(true)
    expect(events[0]?.deletedFromDisk).toBe(true)
  })
})
