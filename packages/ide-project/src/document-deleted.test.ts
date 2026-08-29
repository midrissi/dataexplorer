import { describe, expect, it } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from './project-manager'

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
    remove: async (path: string) => {
      files.delete(path)
    },
    rename: async () => {},
    copy: async () => {},
    watch: () => ({ dispose: () => {} }),
    listDir: async () => [],
  }
}

describe('DocumentManager deletedFromDisk', () => {
  it('marks deleted and recreates on save', async () => {
    const files = new Map([['/proj/a.4dm', 'hello']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/proj/a.4dm')
    const doc = await manager.open(uri)
    expect(doc.deletedFromDisk).toBeFalsy()

    files.delete('/proj/a.4dm')
    manager.markDeletedFromDisk(uri)
    expect(manager.get(uri)?.deletedFromDisk).toBe(true)
    expect(manager.get(uri)?.isDirty).toBe(true)

    await manager.save(uri)
    expect(files.get('/proj/a.4dm')).toBe('hello')
    expect(manager.get(uri)?.deletedFromDisk).toBe(false)
    expect(manager.get(uri)?.isDirty).toBe(false)
  })

  it('marks directory children deleted', async () => {
    const files = new Map([
      ['/proj/Notes/a.4dnotes', '{}'],
      ['/proj/Notes/b.4dnotes', '{}'],
    ])
    const manager = new DocumentManager(memoryFs(files))
    await manager.open(createUri('/proj/Notes/a.4dnotes'))
    await manager.open(createUri('/proj/Notes/b.4dnotes'))
    const affected = manager.markDeletedMatchingPath('/proj/Notes')
    expect(affected).toHaveLength(2)
    expect(manager.get(createUri('/proj/Notes/a.4dnotes'))?.deletedFromDisk).toBe(true)
  })
})
