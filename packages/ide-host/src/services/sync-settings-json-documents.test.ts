import { describe, expect, it } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from '@4d/ide-project'
import { VIRTUAL_PROJECT_SETTINGS_PATH } from './configuration-builtins'
import {
  collectSettingsJsonPaths,
  reloadCleanSettingsJsonDocument,
  reloadOpenSettingsJsonDocuments,
} from './sync-settings-json-documents'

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

describe('reloadCleanSettingsJsonDocument', () => {
  it('reloads a cached empty settings.json after disk is updated', async () => {
    const path = '/proj/.4dcode/settings.json'
    const files = new Map([[path, '{\n}\n']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri(path)

    const first = await manager.open(uri)
    expect(first.content).toBe('{\n}\n')

    files.set(path, '{\n  "4d.git.enabled": true\n}\n')
    const cached = await manager.open(uri)
    expect(cached.content).toBe('{\n}\n')

    const reloaded = await reloadCleanSettingsJsonDocument(manager, uri)
    expect(reloaded?.content).toBe('{\n  "4d.git.enabled": true\n}\n')
    expect(manager.get(uri)?.isDirty).toBe(false)
  })

  it('does not overwrite a dirty settings.json buffer', async () => {
    const path = '/proj/.4dcode/settings.json'
    const files = new Map([[path, '{\n}\n']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri(path)
    await manager.open(uri)
    manager.update(uri, '{ "edited": true }')
    files.set(path, '{\n  "fromUi": true\n}\n')

    expect(await reloadCleanSettingsJsonDocument(manager, uri)).toBeUndefined()
    expect(manager.get(uri)?.content).toBe('{ "edited": true }')
    expect(manager.get(uri)?.isDirty).toBe(true)
  })

  it('ignores non-settings documents', async () => {
    const files = new Map([['/proj/file.json', '{}\n']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri('/proj/file.json')
    await manager.open(uri)
    files.set('/proj/file.json', '{ "x": 1 }\n')
    expect(await reloadCleanSettingsJsonDocument(manager, uri)).toBeUndefined()
    expect(manager.get(uri)?.content).toBe('{}\n')
  })
})

describe('reloadOpenSettingsJsonDocuments', () => {
  it('notifies when an open settings.json buffer is synced', async () => {
    const path = '/proj/.4dcode/settings.json'
    const files = new Map([[path, '{\n}\n']])
    const manager = new DocumentManager(memoryFs(files))
    await manager.open(createUri(path))
    files.set(path, '{\n  "workbench.locale": "fr"\n}\n')

    const events: Array<{ content: string }> = []
    const changed = await reloadOpenSettingsJsonDocuments({
      documentManager: manager,
      paths: collectSettingsJsonPaths({
        projectFilePath: path,
        userFilePath: '/Users/me/.4dcode/settings.json',
      }),
      onChange: (event) => events.push({ content: event.content }),
    })

    expect(changed).toHaveLength(1)
    expect(events[0]?.content).toContain('workbench.locale')
  })

  it('skips virtual paths that are not open', async () => {
    const manager = new DocumentManager(memoryFs(new Map()))
    const changed = await reloadOpenSettingsJsonDocuments({
      documentManager: manager,
      paths: [VIRTUAL_PROJECT_SETTINGS_PATH],
      onChange: () => {
        throw new Error('should not notify')
      },
    })
    expect(changed).toHaveLength(0)
  })
})
