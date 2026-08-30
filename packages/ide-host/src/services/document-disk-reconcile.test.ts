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

  it('closes missing open files when closeWhenFileRemoved is set', async () => {
    const files = new Map([['/a.txt', 'x']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/a.txt')
    await manager.open(uri)
    files.delete('/a.txt')

    const closed: string[] = []
    const events: unknown[] = []
    await reconcileOpenDocumentsWithDisk({
      documentManager: manager,
      exists: async (path) => files.has(path),
      closeWhenFileRemoved: true,
      onCloseRemoved: (path) => closed.push(path),
      onChange: (event) => events.push(event),
    })

    expect(manager.get(uri)).toBeUndefined()
    expect(closed).toEqual(['/a.txt'])
    expect(events).toHaveLength(0)
  })

  it('reloads clean buffers when disk content changes', async () => {
    const files = new Map([['/a.txt', 'old']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/a.txt')
    await manager.open(uri)
    files.set('/a.txt', 'new')

    const events: Array<{ content: string }> = []
    await reconcileOpenDocumentsWithDisk({
      documentManager: manager,
      exists: async (path) => files.has(path),
      onChange: (event) => events.push({ content: event.content }),
    })

    expect(manager.get(uri)?.content).toBe('new')
    expect(manager.get(uri)?.isDirty).toBe(false)
    expect(events[0]?.content).toBe('new')
  })

  it('does not overwrite dirty buffers', async () => {
    const files = new Map([['/a.txt', 'old']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/a.txt')
    await manager.open(uri)
    manager.update(uri, 'edited')
    files.set('/a.txt', 'from-disk')

    await reconcileOpenDocumentsWithDisk({
      documentManager: manager,
      exists: async (path) => files.has(path),
      onChange: () => {
        throw new Error('should not change dirty doc')
      },
    })

    expect(manager.get(uri)?.content).toBe('edited')
    expect(manager.get(uri)?.isDirty).toBe(true)
  })

  it('skips virtual documents', async () => {
    const manager = new DocumentManager(memoryFs(new Map()))
    const uri = createUri('/repo/.git/4d-ide-diffs/x.json')
    await manager.open(uri, { content: '{"path":"x"}' })
    expect(manager.get(uri)?.virtual).toBe(true)

    const events: unknown[] = []
    await reconcileOpenDocumentsWithDisk({
      documentManager: manager,
      exists: async () => false,
      onChange: (event) => events.push(event),
    })

    expect(manager.get(uri)?.deletedFromDisk).toBeUndefined()
    expect(events).toHaveLength(0)
  })
})
