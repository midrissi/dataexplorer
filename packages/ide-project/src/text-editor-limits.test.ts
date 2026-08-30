import { describe, expect, test } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from './project-manager'
import { MAX_TEXT_EDITOR_BYTES } from './text-editor-limits'

function memoryFs(files: Map<string, string>, sizes?: Map<string, number>) {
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
    getFileSize: async (path: string) => {
      const sized = sizes?.get(path)
      if (sized !== undefined) return sized
      const content = files.get(path)
      if (content === undefined) throw new Error(`missing ${path}`)
      return content.length
    },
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

describe('DocumentManager large files', () => {
  test('skips loading content when file exceeds text editor limit', async () => {
    const path = '/proj/huge.json'
    const files = new Map([[path, 'should-not-load']])
    const sizes = new Map([[path, MAX_TEXT_EDITOR_BYTES + 1]])
    const manager = new DocumentManager(memoryFs(files, sizes))
    const doc = await manager.open(createUri(path))
    expect(doc.tooLargeForText).toBe(true)
    expect(doc.content).toBe('')
    expect(doc.byteSize).toBe(MAX_TEXT_EDITOR_BYTES + 1)
  })

  test('loads normal-sized text files', async () => {
    const path = '/proj/small.json'
    const files = new Map([[path, '{"ok":true}']])
    const manager = new DocumentManager(memoryFs(files))
    const doc = await manager.open(createUri(path))
    expect(doc.tooLargeForText).toBeFalsy()
    expect(doc.content).toBe('{"ok":true}')
  })

  test('marks oversized binary paths as too large for text', async () => {
    const path = '/proj/video.mp4'
    const files = new Map([[path, '']])
    const sizes = new Map([[path, MAX_TEXT_EDITOR_BYTES + 1]])
    const manager = new DocumentManager(memoryFs(files, sizes))
    const doc = await manager.open(createUri(path))
    expect(doc.tooLargeForText).toBe(true)
    expect(doc.content).toBe('')
    expect(doc.byteSize).toBe(MAX_TEXT_EDITOR_BYTES + 1)
  })
})
