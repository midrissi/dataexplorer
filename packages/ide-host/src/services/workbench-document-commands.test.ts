import { describe, expect, it } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { DocumentManager } from '@4d/ide-project'
import { SETTINGS_TAB_PATH } from '../workbench/settings-tab'
import type { WorkbenchStore } from '../workbench/workbench-store'
import { reloadCleanDocumentForTextEditor, switchTabEditor } from './workbench-document-commands'

function mockStore(options?: { scope?: string }) {
  const calls: Array<{ editorId: string | null } | { command: string; args: unknown[] }> = []
  const state = {
    activeGroupId: 'g1',
    editorViewStates: options?.scope ? { 'g1::/4d-ide/Settings': { scope: options.scope } } : {},
    setTabEditor: (_uri: unknown, editorId: string | null) => {
      calls.push({ editorId })
    },
    executeCommand: (command: string, ...args: unknown[]) => {
      calls.push({ command, args })
    },
  }
  return {
    store: { getState: () => state } as unknown as WorkbenchStore,
    calls,
  }
}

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

describe('switchTabEditor', () => {
  it('sets the hex editor on the tab without executeCommand', () => {
    const { store, calls } = mockStore()
    switchTabEditor(store, createUri('/proj/photo.png'), 'workbench.hex')
    expect(calls).toEqual([{ editorId: 'workbench.hex' }])
  })

  it('opens project settings JSON instead of the empty Settings virtual file', () => {
    const { store, calls } = mockStore({ scope: 'project' })
    switchTabEditor(store, createUri(SETTINGS_TAB_PATH), 'workbench.text')
    expect(calls).toEqual([{ command: '4d.preferences.openProjectSettingsJson', args: [] }])
  })
})

describe('reloadCleanDocumentForTextEditor', () => {
  it('reloads a stale clean buffer from disk when switching to text', async () => {
    const path = '/proj/.4dcode/settings.json'
    const files = new Map([[path, '{\n}\n']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri(path)
    await manager.open(uri)
    files.set(path, '{\n  "workbench.themeMode": "light",\n  "workbench.colorTheme": "slate"\n}\n')

    const reloaded = await reloadCleanDocumentForTextEditor(manager, uri)
    expect(reloaded?.content).toContain('workbench.themeMode')
    expect(manager.get(uri)?.content).toContain('slate')
  })

  it('does not overwrite dirty buffers', async () => {
    const path = '/proj/catalog.4DCatalog'
    const files = new Map([[path, '<base/>']])
    const manager = new DocumentManager(memoryFs(files))
    const uri = createUri(path)
    await manager.open(uri)
    manager.update(uri, '<base edited="1"/>')
    files.set(path, '<base fromDisk="1"/>')

    expect(await reloadCleanDocumentForTextEditor(manager, uri)).toBeUndefined()
    expect(manager.get(uri)?.content).toBe('<base edited="1"/>')
  })
})
