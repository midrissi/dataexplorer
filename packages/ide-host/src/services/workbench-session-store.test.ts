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
})
