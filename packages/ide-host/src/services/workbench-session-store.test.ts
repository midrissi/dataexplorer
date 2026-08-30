import { describe, expect, test } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import type { WorkbenchStore } from '../workbench/workbench-store'
import {
  captureProjectSession,
  type ProjectSessionSnapshot,
  restoreProjectSession,
} from './workbench-session-store'

function createMockStore(state: {
  projectFilePath: string
  tabs: Array<{ path: string; languageId: string; label: string; isDirty?: boolean }>
  activeTabPath: string | null
  explorerExpandedPaths?: string[]
}): WorkbenchStore {
  const store = {
    getState: () => ({
      project: {
        projectFilePath: state.projectFilePath,
        projectDir: '/proj/Project',
        rootPath: '/proj',
        name: 'Demo',
        sourcesPath: '/proj/Project/Sources',
      },
      tabs: state.tabs.map((tab) => ({
        uri: createUri(tab.path),
        languageId: tab.languageId,
        label: tab.label,
        isDirty: tab.isDirty,
      })),
      activeTabUri: state.activeTabPath,
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: null,
      panelVisible: false,
      panelViewState: {},
      editorViewStates: {},
      explorerExpandedPaths: state.explorerExpandedPaths ?? [],
    }),
  }
  return store as unknown as WorkbenchStore
}

describe('captureProjectSession', () => {
  test('persists dirty document buffers and explorer expansion', () => {
    const store = createMockStore({
      projectFilePath: '/proj/Project/Demo.4DProject',
      tabs: [
        {
          path: '/proj/Project/Sources/Agency.4dm',
          languageId: '4d',
          label: 'Agency.4dm',
          isDirty: true,
        },
      ],
      activeTabPath: '/proj/Project/Sources/Agency.4dm',
      explorerExpandedPaths: ['Sources', 'Sources/Classes'],
    })

    const documentManager = {
      get: (uri: { path: string }) =>
        uri.path === '/proj/Project/Sources/Agency.4dm'
          ? {
              uri: createUri(uri.path),
              languageId: '4d',
              content: 'var $x : Integer',
              isDirty: true,
              version: 4,
            }
          : undefined,
    } as unknown as DocumentManager

    const snapshot = captureProjectSession(store, documentManager)
    expect(snapshot?.documents?.['/proj/Project/Sources/Agency.4dm']).toEqual({
      content: 'var $x : Integer',
      isDirty: true,
      version: 4,
    })
    expect(snapshot?.explorerExpandedPaths).toEqual(['Sources', 'Sources/Classes'])
  })

  test('persists virtual editor buffers even when not dirty', () => {
    const diffPath = '/repo/.git/4d-ide-diffs/working-a__ts.json'
    const store = createMockStore({
      projectFilePath: '/proj/Project/Demo.4DProject',
      tabs: [{ path: diffPath, languageId: 'json', label: 'a.ts (working tree)' }],
      activeTabPath: diffPath,
    })
    const payload = JSON.stringify({ path: 'a.ts', original: 'a', modified: 'b' })
    const documentManager = {
      get: (uri: { path: string }) =>
        uri.path === diffPath
          ? {
              uri: createUri(uri.path),
              languageId: 'json',
              content: payload,
              isDirty: false,
              version: 1,
              virtual: true,
            }
          : undefined,
    } as unknown as DocumentManager

    const snapshot = captureProjectSession(store, documentManager)
    expect(snapshot?.documents?.[diffPath]).toEqual({
      content: payload,
      isDirty: false,
      version: 1,
      virtual: true,
    })
  })
})

describe('restoreProjectSession', () => {
  test('restores dirty buffers and expanded explorer folders', async () => {
    const snapshot: ProjectSessionSnapshot = {
      version: 2,
      tabs: [
        {
          path: '/proj/Project/Sources/Agency.4dm',
          languageId: '4d',
          label: 'Agency.4dm',
        },
      ],
      activeTabPath: '/proj/Project/Sources/Agency.4dm',
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: null,
      panelVisible: false,
      editorViewStates: {},
      documents: {
        '/proj/Project/Sources/Agency.4dm': {
          content: 'var $edited : Text',
          isDirty: true,
          version: 7,
        },
      },
      explorerExpandedPaths: ['Sources'],
    }

    const applied: unknown[] = []
    const documentManager = {
      open: async () => ({
        uri: createUri('/proj/Project/Sources/Agency.4dm'),
        languageId: '4d',
        content: 'from disk',
        isDirty: false,
        version: 1,
      }),
      applySessionSnapshot: (_uri: unknown, snap: unknown) => {
        applied.push(snap)
        return {
          uri: createUri('/proj/Project/Sources/Agency.4dm'),
          languageId: '4d',
          content: (snap as { content: string }).content,
          isDirty: true,
          version: 7,
        }
      },
    } as unknown as DocumentManager

    const storeState: Record<string, unknown> = {
      manifests: [],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    const store = {
      getState: () => storeState,
    } as unknown as WorkbenchStore

    await restoreProjectSession(snapshot, {
      store,
      documentManager,
      bridge: { exists: async () => true },
    })

    expect(applied).toEqual([{ content: 'var $edited : Text', isDirty: true, version: 7 }])
    expect(
      (storeState.restored as { explorerExpandedPaths: string[] }).explorerExpandedPaths
    ).toEqual(['Sources'])
    expect((storeState.restored as { tabs: Array<{ isDirty?: boolean }> }).tabs[0]?.isDirty).toBe(
      true
    )
  })

  test('passes nested editorLayout through to applyRestoredSession', async () => {
    const editorLayout = {
      type: 'branch' as const,
      id: 'split-1',
      direction: 'horizontal' as const,
      sizes: [0.4, 0.6],
      children: [
        { type: 'leaf' as const, groupId: 'eg-a' },
        {
          type: 'branch' as const,
          id: 'split-2',
          direction: 'vertical' as const,
          sizes: [0.5, 0.5],
          children: [
            { type: 'leaf' as const, groupId: 'eg-b' },
            { type: 'leaf' as const, groupId: 'eg-c' },
          ],
        },
      ],
    }

    const snapshot: ProjectSessionSnapshot = {
      version: 4,
      tabs: [
        { path: '/a.4dm', languageId: '4d', label: 'a.4dm' },
        { path: '/b.4dm', languageId: '4d', label: 'b.4dm' },
        { path: '/c.4dm', languageId: '4d', label: 'c.4dm' },
      ],
      activeTabPath: '/a.4dm',
      editorGroups: [
        {
          id: 'eg-a',
          tabs: [{ path: '/a.4dm', languageId: '4d', label: 'a.4dm' }],
          activeTabPath: '/a.4dm',
        },
        {
          id: 'eg-b',
          tabs: [{ path: '/b.4dm', languageId: '4d', label: 'b.4dm' }],
          activeTabPath: '/b.4dm',
        },
        {
          id: 'eg-c',
          tabs: [{ path: '/c.4dm', languageId: '4d', label: 'c.4dm' }],
          activeTabPath: '/c.4dm',
        },
      ],
      activeGroupId: 'eg-a',
      editorLayout,
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: null,
      panelVisible: false,
      editorViewStates: {},
    }

    const storeState: Record<string, unknown> = {
      manifests: [],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    await restoreProjectSession(snapshot, {
      store: { getState: () => storeState } as unknown as WorkbenchStore,
      documentManager: {
        open: async () => undefined,
        applySessionSnapshot: () => undefined,
      } as unknown as DocumentManager,
      bridge: { exists: async () => true },
    })

    expect((storeState.restored as { editorLayout: unknown }).editorLayout).toEqual(editorLayout)
  })

  test('restores virtual diff tabs without requiring a file on disk', async () => {
    const diffPath = '/repo/.git/4d-ide-diffs/working-bun__lockb.json'
    const payload = JSON.stringify({
      path: 'bun.lockb',
      title: 'bun.lockb (working tree)',
      languageId: 'plaintext',
      original: 'index',
      modified: 'wt',
      originalLabel: 'Index',
      modifiedLabel: 'Working Tree',
    })
    const snapshot: ProjectSessionSnapshot = {
      version: 4,
      tabs: [
        {
          path: diffPath,
          languageId: 'json',
          label: 'bun.lockb (working tree)',
          editorId: '4d.git.diff',
        },
      ],
      activeTabPath: diffPath,
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: null,
      panelVisible: false,
      editorViewStates: {},
      documents: {
        [diffPath]: {
          content: payload,
          isDirty: false,
          version: 1,
          virtual: true,
        },
      },
    }

    const opened: Array<{ path: string; content?: string }> = []
    const storeState: Record<string, unknown> = {
      manifests: [],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    await restoreProjectSession(snapshot, {
      store: { getState: () => storeState } as unknown as WorkbenchStore,
      documentManager: {
        open: async (uri: { path: string }, options?: { content?: string }) => {
          opened.push({ path: uri.path, content: options?.content })
          return {
            uri: createUri(uri.path),
            languageId: 'json',
            content: options?.content ?? '',
            isDirty: false,
            version: 1,
            virtual: true,
          }
        },
        applySessionSnapshot: () => ({
          uri: createUri(diffPath),
          languageId: 'json',
          content: payload,
          isDirty: false,
          version: 1,
          virtual: true,
        }),
      } as unknown as DocumentManager,
      bridge: {
        exists: async () => {
          throw new Error('virtual tabs must not require exists()')
        },
      },
    })

    expect(opened).toEqual([{ path: diffPath, content: payload }])
    const restored = storeState.restored as {
      tabs: Array<{ uri: { path: string }; editorId?: string | null }>
    }
    expect(restored.tabs).toHaveLength(1)
    expect(restored.tabs[0]?.uri.path).toBe(diffPath)
    expect(restored.tabs[0]?.editorId).toBe('4d.git.diff')
  })

  test('restores workbench-hosted sidebar views from manifests', async () => {
    const snapshot: ProjectSessionSnapshot = {
      version: 4,
      tabs: [],
      activeTabPath: null,
      activeSidebarView: '4d.preferences',
      activeSettingsSection: '4d.lsp.tool4d',
      activePanel: null,
      panelVisible: false,
      editorViewStates: {},
    }

    const storeState: Record<string, unknown> = {
      manifests: [
        {
          id: '4d.preferences',
          contributes: {
            views: { sidebar: [{ id: '4d.preferences', title: 'Settings' }] },
            settings: [{ id: '4d.preferences.general', title: 'General' }],
          },
        },
        {
          id: '4d.lsp',
          contributes: {
            settings: [{ id: '4d.lsp.tool4d', title: 'tool4d' }],
          },
        },
      ],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    await restoreProjectSession(snapshot, {
      store: { getState: () => storeState } as unknown as WorkbenchStore,
      documentManager: {
        open: async () => undefined,
        applySessionSnapshot: () => undefined,
      } as unknown as DocumentManager,
      bridge: { exists: async () => true },
    })

    const restored = storeState.restored as {
      activeSidebarView: string | null
      activeSettingsSection: string | null
    }
    expect(restored.activeSidebarView).toBe('4d.explorer')
    expect(restored.activeSettingsSection).toBe('4d.lsp.tool4d')
  })

  test('restores closed panel with Output tab and panel view state', async () => {
    const snapshot: ProjectSessionSnapshot = {
      version: 5,
      tabs: [],
      activeTabPath: null,
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: 'workbench.output',
      panelVisible: false,
      panelViewState: {
        '4d.git.history': { subTab: 'file' },
      },
      editorViewStates: {},
    }

    const storeState: Record<string, unknown> = {
      manifests: [
        {
          contributes: {
            views: { panel: [{ id: '4d.git.history' }], sidebar: [{ id: '4d.explorer' }] },
          },
        },
      ],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      panelViewTitles: new Map([['workbench.output', 'Output']]),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    await restoreProjectSession(snapshot, {
      store: { getState: () => storeState } as unknown as WorkbenchStore,
      documentManager: {
        open: async () => undefined,
        applySessionSnapshot: () => undefined,
      } as unknown as DocumentManager,
      bridge: { exists: async () => true },
    })

    const restored = storeState.restored as {
      activePanel: string | null
      panelVisible: boolean
      panelViewState: Record<string, Record<string, unknown>>
    }
    expect(restored.activePanel).toBe('workbench.output')
    expect(restored.panelVisible).toBe(false)
    expect(restored.panelViewState['4d.git.history']).toEqual({ subTab: 'file' })
  })

  test('restores open Git History panel from contributed id', async () => {
    const snapshot: ProjectSessionSnapshot = {
      version: 5,
      tabs: [],
      activeTabPath: null,
      activeSidebarView: '4d.explorer',
      activeSettingsSection: null,
      activePanel: '4d.git.history',
      panelVisible: true,
      editorViewStates: {},
    }

    const storeState: Record<string, unknown> = {
      manifests: [
        {
          contributes: {
            views: { panel: [{ id: '4d.git.history' }], sidebar: [{ id: '4d.explorer' }] },
          },
        },
      ],
      sidebarViews: new Map([['4d.explorer', () => null]]),
      settingsSections: new Map(),
      panelViews: new Map(),
      panelViewTitles: new Map(),
      applyRestoredSession: (session: unknown) => {
        Object.assign(storeState, { restored: session })
      },
    }

    await restoreProjectSession(snapshot, {
      store: { getState: () => storeState } as unknown as WorkbenchStore,
      documentManager: {
        open: async () => undefined,
        applySessionSnapshot: () => undefined,
      } as unknown as DocumentManager,
      bridge: { exists: async () => true },
    })

    const restored = storeState.restored as {
      activePanel: string | null
      panelVisible: boolean
    }
    expect(restored.activePanel).toBe('4d.git.history')
    expect(restored.panelVisible).toBe(true)
  })
})
