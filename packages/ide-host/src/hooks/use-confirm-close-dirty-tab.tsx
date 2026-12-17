import type { createUri } from '@4d/ide-extension-api'
import { useConfirm } from '@4d/ui'
import { createContext, type ReactNode, useCallback, useContext, useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { friendlyEditorTabLabel } from '../lib/friendly-editor-tab-label'
import { configurationStore } from '../services/configuration-store'
import type { EditorTab } from '../workbench/workbench-store'
import { useWorkbenchStore } from '../workbench/workbench-store'

type Uri = ReturnType<typeof createUri>

type GroupScope = { groupId?: string }

type GetDocument = (uri: Uri) => { isDirty: boolean } | undefined

export type ConfirmCloseDirtyTabApi = {
  requestCloseTab: (uri: Uri, options?: GroupScope & { force?: boolean }) => Promise<void>
  requestCloseOtherTabs: (uri: Uri, options?: GroupScope) => Promise<void>
  requestCloseTabsToLeft: (uri: Uri, options?: GroupScope) => Promise<void>
  requestCloseTabsToRight: (uri: Uri, options?: GroupScope) => Promise<void>
  requestCloseAllTabs: (options?: GroupScope) => Promise<void>
  ConfirmDialog: () => ReactNode
}

const ConfirmCloseDirtyTabContext = createContext<ConfirmCloseDirtyTabApi | null>(null)

const CONFIRM_CLOSE_DIRTY_KEY = '4d.preferences.confirmCloseDirtyTab'

function shouldPromptForDirty(): boolean {
  return configurationStore.get<boolean>(CONFIRM_CLOSE_DIRTY_KEY) !== false
}

function isDirtyTab(tab: EditorTab, getDocument?: GetDocument): boolean {
  return Boolean(getDocument?.(tab.uri)?.isDirty ?? tab.isDirty)
}

function resolveGroupTabs(groupId?: string): EditorTab[] {
  const state = useWorkbenchStore.getState()
  const id = groupId ?? state.activeGroupId
  return state.editorGroups.find((group) => group.id === id)?.tabs ?? []
}

export function ConfirmCloseDirtyTabProvider({
  getDocument,
  children,
}: {
  getDocument?: GetDocument
  children: ReactNode
}) {
  const { t } = useIdeTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const closeOtherTabs = useWorkbenchStore((s) => s.closeOtherTabs)
  const closeTabsToLeft = useWorkbenchStore((s) => s.closeTabsToLeft)
  const closeTabsToRight = useWorkbenchStore((s) => s.closeTabsToRight)
  const closeAllTabs = useWorkbenchStore((s) => s.closeAllTabs)

  const confirmDiscard = useCallback(
    async (dirtyTabs: EditorTab[]): Promise<boolean> => {
      if (dirtyTabs.length === 0 || !shouldPromptForDirty()) return true
      const only = dirtyTabs.length === 1 ? dirtyTabs[0] : undefined
      if (only) {
        const name = friendlyEditorTabLabel(only)
        const sentinel = '\uE000'
        const template = t('workbench.closeDirtyTabDescription', { name: sentinel })
        const [before = '', after = ''] = template.split(sentinel)
        return confirm({
          title: t('workbench.closeDirtyTabTitle'),
          description: (
            <p className="text-left [overflow-wrap:anywhere]">
              {before}
              <span className="text-foreground font-medium">{name}</span>
              {after}
            </p>
          ),
          confirmText: t('workbench.closeDirtyTabConfirm'),
          cancelText: t('workbench.cancel'),
          variant: 'destructive',
        })
      }
      return confirm({
        title: t('workbench.closeDirtyTabsTitle'),
        description: t('workbench.closeDirtyTabsDescription', {
          count: String(dirtyTabs.length),
        }),
        confirmText: t('workbench.closeDirtyTabConfirm'),
        cancelText: t('workbench.cancel'),
        variant: 'destructive',
      })
    },
    [confirm, t]
  )

  const requestCloseTab = useCallback(
    async (uri: Uri, options?: GroupScope & { force?: boolean }) => {
      const tabs = resolveGroupTabs(options?.groupId)
      const tab = tabs.find((entry) => entry.uri.path === uri.path)
      if (!tab) return
      if (tab.isPinned && !options?.force) return
      if (!options?.force && isDirtyTab(tab, getDocument)) {
        const ok = await confirmDiscard([tab])
        if (!ok) return
      }
      closeTab(uri, options)
    },
    [closeTab, confirmDiscard, getDocument]
  )

  const requestCloseOtherTabs = useCallback(
    async (uri: Uri, options?: GroupScope) => {
      const tabs = resolveGroupTabs(options?.groupId)
      const closing = tabs.filter((tab) => tab.uri.path !== uri.path && !tab.isPinned)
      const dirty = closing.filter((tab) => isDirtyTab(tab, getDocument))
      const ok = await confirmDiscard(dirty)
      if (!ok) return
      closeOtherTabs(uri, options)
    },
    [closeOtherTabs, confirmDiscard, getDocument]
  )

  const requestCloseTabsToLeft = useCallback(
    async (uri: Uri, options?: GroupScope) => {
      const tabs = resolveGroupTabs(options?.groupId)
      const index = tabs.findIndex((tab) => tab.uri.path === uri.path)
      if (index < 0) return
      const closing = tabs.filter((tab, i) => i < index && !tab.isPinned)
      const dirty = closing.filter((tab) => isDirtyTab(tab, getDocument))
      const ok = await confirmDiscard(dirty)
      if (!ok) return
      closeTabsToLeft(uri, options)
    },
    [closeTabsToLeft, confirmDiscard, getDocument]
  )

  const requestCloseTabsToRight = useCallback(
    async (uri: Uri, options?: GroupScope) => {
      const tabs = resolveGroupTabs(options?.groupId)
      const index = tabs.findIndex((tab) => tab.uri.path === uri.path)
      if (index < 0) return
      const closing = tabs.filter((tab, i) => i > index && !tab.isPinned)
      const dirty = closing.filter((tab) => isDirtyTab(tab, getDocument))
      const ok = await confirmDiscard(dirty)
      if (!ok) return
      closeTabsToRight(uri, options)
    },
    [closeTabsToRight, confirmDiscard, getDocument]
  )

  const requestCloseAllTabs = useCallback(
    async (options?: GroupScope) => {
      const tabs = resolveGroupTabs(options?.groupId)
      const closing = tabs.filter((tab) => !tab.isPinned)
      const dirty = closing.filter((tab) => isDirtyTab(tab, getDocument))
      const ok = await confirmDiscard(dirty)
      if (!ok) return
      closeAllTabs(options)
    },
    [closeAllTabs, confirmDiscard, getDocument]
  )

  const value = useMemo<ConfirmCloseDirtyTabApi>(
    () => ({
      requestCloseTab,
      requestCloseOtherTabs,
      requestCloseTabsToLeft,
      requestCloseTabsToRight,
      requestCloseAllTabs,
      ConfirmDialog,
    }),
    [
      requestCloseTab,
      requestCloseOtherTabs,
      requestCloseTabsToLeft,
      requestCloseTabsToRight,
      requestCloseAllTabs,
      ConfirmDialog,
    ]
  )

  return (
    <ConfirmCloseDirtyTabContext.Provider value={value}>
      {children}
      <ConfirmDialog />
    </ConfirmCloseDirtyTabContext.Provider>
  )
}

export function useConfirmCloseDirtyTab(): ConfirmCloseDirtyTabApi {
  const ctx = useContext(ConfirmCloseDirtyTabContext)
  if (!ctx) {
    throw new Error('useConfirmCloseDirtyTab requires ConfirmCloseDirtyTabProvider')
  }
  return ctx
}

/** Safe for TabBar when rendered outside the provider (falls back to store close). */
export function useConfirmCloseDirtyTabOptional(): ConfirmCloseDirtyTabApi | null {
  return useContext(ConfirmCloseDirtyTabContext)
}
