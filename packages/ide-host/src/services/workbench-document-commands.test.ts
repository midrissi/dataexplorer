import { describe, expect, it } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import { SETTINGS_TAB_PATH } from '../workbench/settings-tab'
import type { WorkbenchStore } from '../workbench/workbench-store'
import { switchTabEditor } from './workbench-document-commands'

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
