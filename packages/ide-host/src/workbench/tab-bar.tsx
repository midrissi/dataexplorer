import type { createUri } from '@4d/ide-extension-api'
import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Check, Columns2, FolderTree, Pin, X } from 'lucide-react'
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useConfirmCloseDirtyTabOptional } from '../hooks/use-confirm-close-dirty-tab'
import { useIdeTranslation } from '../i18n/provider'
import { beginEditorDrag, peekEditorDrag, subscribeEditorDragSession } from '../lib/editor-dnd'
import { friendlyEditorTabLabel } from '../lib/friendly-editor-tab-label'
import { listEditorsForFile, listLanguages } from '../services/editor-registry'
import { translateExtensionMessage } from '../services/extension-i18n'
import { associationPatternForPath } from '../services/language-bindings'
import { switchTabEditor } from '../services/workbench-document-commands'
import { ExplorerFileIcon } from './explorer-file-icon'
import { TabOverflowMenu } from './tab-overflow-menu'
import { type EditorTab, useWorkbenchStore } from './workbench-store'

export interface TabBarProps {
  groupId?: string
  getDocument?: (
    uri: ReturnType<typeof createUri>
  ) => { isDirty: boolean; deletedFromDisk?: boolean } | undefined
}

const TAB_SCROLL_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

function editorTabChromeClass(isActive: boolean, isDragging: boolean, isDeleted: boolean): string {
  return cn(
    'group relative -mb-px flex h-8 shrink-0 cursor-grab items-center border-r text-xs font-medium transition-[color,background-color,box-shadow] duration-150 select-none active:cursor-grabbing',
    'focus-visible:ring-ring focus-visible:ring-1 focus-visible:outline-none focus-visible:ring-inset',
    isActive
      ? 'border-border/70 border-b-background bg-background text-foreground z-10 shadow-sm'
      : 'border-border/40 text-muted-foreground hover:bg-muted/50 hover:text-foreground',
    isDragging && 'opacity-50',
    isDeleted && 'text-destructive/90'
  )
}

function activateTabFromKeyboard(event: KeyboardEvent<HTMLElement>, onActivate: () => void): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    onActivate()
  }
}

function tabRelativePath(
  tab: EditorTab,
  rootPath: string | null,
  projectDir: string | null
): string {
  const path = tab.uri.path
  if (rootPath && path.startsWith(rootPath)) {
    return path.slice(rootPath.length).replace(/^\/+/, '')
  }
  if (projectDir && path.startsWith(projectDir)) {
    return path.slice(projectDir.length).replace(/^\/+/, '')
  }
  return friendlyEditorTabLabel(tab)
}

export function TabBar({ groupId, getDocument }: TabBarProps) {
  const { t } = useIdeTranslation()
  const project = useWorkbenchStore((s) => s.project)
  const activeGroupId = useWorkbenchStore((s) => s.activeGroupId)
  const resolvedGroupId = groupId ?? activeGroupId
  const group = useWorkbenchStore((s) => s.editorGroups.find((g) => g.id === resolvedGroupId))
  const tabs = group?.tabs ?? []
  const activeTabUri = group?.activeTabUri ?? null
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const setActiveGroup = useWorkbenchStore((s) => s.setActiveGroup)
  const confirmTab = useWorkbenchStore((s) => s.confirmTab)
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const closeOtherTabs = useWorkbenchStore((s) => s.closeOtherTabs)
  const closeTabsToLeft = useWorkbenchStore((s) => s.closeTabsToLeft)
  const closeAllTabs = useWorkbenchStore((s) => s.closeAllTabs)
  const closeSavedTabs = useWorkbenchStore((s) => s.closeSavedTabs)
  const closeTabsToRight = useWorkbenchStore((s) => s.closeTabsToRight)
  const confirmClose = useConfirmCloseDirtyTabOptional()
  const requestCloseTab = confirmClose?.requestCloseTab
  const requestCloseOtherTabs = confirmClose?.requestCloseOtherTabs
  const requestCloseTabsToLeft = confirmClose?.requestCloseTabsToLeft
  const requestCloseTabsToRight = confirmClose?.requestCloseTabsToRight
  const requestCloseAllTabs = confirmClose?.requestCloseAllTabs

  const doCloseTab = useCallback(
    (uri: EditorTab['uri'], options?: { groupId?: string; force?: boolean }) => {
      if (requestCloseTab) void requestCloseTab(uri, options)
      else closeTab(uri, options)
    },
    [closeTab, requestCloseTab]
  )
  const doCloseOtherTabs = useCallback(
    (uri: EditorTab['uri'], options?: { groupId?: string }) => {
      if (requestCloseOtherTabs) void requestCloseOtherTabs(uri, options)
      else closeOtherTabs(uri, options)
    },
    [closeOtherTabs, requestCloseOtherTabs]
  )
  const doCloseTabsToLeft = useCallback(
    (uri: EditorTab['uri'], options?: { groupId?: string }) => {
      if (requestCloseTabsToLeft) void requestCloseTabsToLeft(uri, options)
      else closeTabsToLeft(uri, options)
    },
    [closeTabsToLeft, requestCloseTabsToLeft]
  )
  const doCloseTabsToRight = useCallback(
    (uri: EditorTab['uri'], options?: { groupId?: string }) => {
      if (requestCloseTabsToRight) void requestCloseTabsToRight(uri, options)
      else closeTabsToRight(uri, options)
    },
    [closeTabsToRight, requestCloseTabsToRight]
  )
  const doCloseAllTabs = useCallback(
    (options?: { groupId?: string }) => {
      if (requestCloseAllTabs) void requestCloseAllTabs(options)
      else closeAllTabs(options)
    },
    [closeAllTabs, requestCloseAllTabs]
  )
  const togglePinTab = useWorkbenchStore((s) => s.togglePinTab)
  const pinAllTabs = useWorkbenchStore((s) => s.pinAllTabs)
  const unpinAllTabs = useWorkbenchStore((s) => s.unpinAllTabs)
  const splitEditorRight = useWorkbenchStore((s) => s.splitEditorRight)
  const editorGroupCount = useWorkbenchStore((s) => s.editorGroups.length)
  const manifests = useWorkbenchStore((s) => s.manifests)
  const editors = useWorkbenchStore((s) => s.editors)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)

  const scope = useMemo(() => ({ groupId: resolvedGroupId }), [resolvedGroupId])

  const focusGroup = useCallback(
    () => setActiveGroup(resolvedGroupId),
    [resolvedGroupId, setActiveGroup]
  )

  const scrollRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const isDraggingRef = useRef(false)
  const dragStartIndexRef = useRef<number | null>(null)
  const suppressClickRef = useRef(false)

  const [draggedTabPath, setDraggedTabPath] = useState<string | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)
  const [isOverflowing, setIsOverflowing] = useState(false)
  const [contextMenuTabPath, setContextMenuTabPath] = useState<string | null>(null)
  const [contextMenuPosition, setContextMenuPosition] = useState<{ x: number; y: number } | null>(
    null
  )

  const onWheel = useCallback((event: React.WheelEvent) => {
    if (!scrollRef.current || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return
    scrollRef.current.scrollLeft += event.deltaY
    event.preventDefault()
  }, [])

  useEffect(() => {
    if (!activeTabUri) return
    const element = tabRefs.current.get(activeTabUri)
    if (!element) return
    requestAnimationFrame(() => {
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    })
  }, [activeTabUri])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => {
      setIsOverflowing(el.scrollWidth > el.clientWidth + 1)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    return subscribeEditorDragSession(() => {
      const drag = peekEditorDrag()
      if (!drag) {
        setDraggedTabPath(null)
        setDropTargetIndex(null)
        isDraggingRef.current = false
        dragStartIndexRef.current = null
      }
    })
  }, [])

  // While a tab from this group is dragged, show reorder indicator over the tab strip.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = peekEditorDrag()
      if (!drag?.sourceGroupId || drag.sourceGroupId !== resolvedGroupId) return
      const bar = scrollRef.current?.parentElement
      if (!bar) return
      const rect = bar.getBoundingClientRect()
      if (
        event.clientY < rect.top ||
        event.clientY > rect.bottom ||
        event.clientX < rect.left ||
        event.clientX > rect.right
      ) {
        setDropTargetIndex(null)
        return
      }
      let targetIndex = tabs.length
      for (let i = 0; i < tabs.length; i++) {
        const tab = tabs[i]
        if (!tab) continue
        const el = tabRefs.current.get(tab.uri.path)
        if (!el) continue
        const tabRect = el.getBoundingClientRect()
        if (event.clientX < tabRect.left + tabRect.width / 2) {
          targetIndex = i
          break
        }
      }
      setDropTargetIndex(targetIndex)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [resolvedGroupId, tabs])

  const openContextMenu = useCallback((tab: EditorTab, x: number, y: number) => {
    setContextMenuTabPath(tab.uri.path)
    setContextMenuPosition({ x, y })
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenuTabPath(null)
    setContextMenuPosition(null)
  }, [])

  const handleTabPointerDown = useCallback(
    (event: React.PointerEvent, tab: EditorTab, index: number) => {
      if (event.button !== 0) return
      if ((event.target as HTMLElement).closest('[data-no-dnd]')) return

      isDraggingRef.current = false
      suppressClickRef.current = false
      dragStartIndexRef.current = index
      const startX = event.clientX
      const startY = event.clientY

      const onMove = (moveEvent: PointerEvent) => {
        const dx = Math.abs(moveEvent.clientX - startX)
        const dy = Math.abs(moveEvent.clientY - startY)
        if (!isDraggingRef.current && (dx > 5 || dy > 5)) {
          isDraggingRef.current = true
          suppressClickRef.current = true
          beginEditorDrag({
            path: tab.uri.path,
            sourceGroupId: resolvedGroupId,
            languageId: tab.languageId,
            label: friendlyEditorTabLabel(tab),
            editorId: tab.editorId,
            isPinned: tab.isPinned,
          })
          setDraggedTabPath(tab.uri.path)
          focusGroup()
        }
      }

      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp, true)
        // Drop is handled by EditorGroupsArea window pointerup when a session is active.
        // If we never crossed the drag threshold, just clean up.
        if (!isDraggingRef.current) {
          dragStartIndexRef.current = null
        }
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp, true)
    },
    [resolvedGroupId, focusGroup]
  )

  const contextMenuTab = contextMenuTabPath
    ? tabs.find((tab) => tab.uri.path === contextMenuTabPath)
    : null

  const contextMenuEditors = useMemo(() => {
    if (!contextMenuTab) return []
    return listEditorsForFile({
      path: contextMenuTab.uri.path,
      languageId: contextMenuTab.languageId,
      projectDir: project?.projectDir ?? null,
      manifests,
      registeredEditorIds: editors.keys(),
      ignoreLanguage: true,
    })
  }, [contextMenuTab, project?.projectDir, manifests, editors])

  const availableLanguages = useMemo(() => listLanguages(manifests), [manifests])

  const fileAssociationPattern = contextMenuTab
    ? associationPatternForPath(contextMenuTab.uri.path)
    : null

  if (tabs.length === 0) return null

  const rootPath = project?.rootPath ?? null
  const projectDir = project?.projectDir ?? null

  return (
    <>
      <div className="border-border bg-muted/35 flex h-8 shrink-0 border-b">
        <div ref={scrollRef} className={TAB_SCROLL_CLASS} onWheel={onWheel} role="tablist">
          {tabs.map((tab, index) => {
            const isActive = tab.uri.path === activeTabUri
            const isDragging = tab.uri.path === draggedTabPath
            const showDropIndicator =
              dropTargetIndex === index &&
              draggedTabPath !== null &&
              draggedTabPath !== tab.uri.path
            const isDirty = getDocument?.(tab.uri)?.isDirty ?? tab.isDirty
            const isDeleted = getDocument?.(tab.uri)?.deletedFromDisk === true
            const relativePath = tabRelativePath(tab, rootPath, projectDir)

            if (tab.isPinned) {
              return (
                <div key={tab.uri.path} className="relative flex shrink-0 items-center">
                  {showDropIndicator ? (
                    <div className="bg-primary shadow-primary/50 absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full shadow-lg" />
                  ) : null}
                  <TooltipProvider delayDuration={300}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          ref={(element) => {
                            if (element) tabRefs.current.set(tab.uri.path, element)
                            else tabRefs.current.delete(tab.uri.path)
                          }}
                          data-editor-tab-path={tab.uri.path}
                          role="tab"
                          tabIndex={0}
                          aria-selected={isActive}
                          aria-label={
                            isDeleted
                              ? `${relativePath} (${t('editor.deletedTabHint')})`
                              : relativePath
                          }
                          onPointerDown={(event) => handleTabPointerDown(event, tab, index)}
                          onClick={() => {
                            if (suppressClickRef.current) return
                            setActiveTab(tab.uri, scope)
                          }}
                          onKeyDown={(event) => {
                            activateTabFromKeyboard(event, () => setActiveTab(tab.uri, scope))
                          }}
                          onContextMenu={(event) => {
                            event.preventDefault()
                            focusGroup()
                            openContextMenu(tab, event.clientX, event.clientY)
                          }}
                          className={cn(
                            editorTabChromeClass(isActive, isDragging, Boolean(isDeleted)),
                            'w-8 justify-center'
                          )}
                        >
                          {isActive ? (
                            <span
                              className="bg-primary absolute inset-x-0 top-0 h-0.5"
                              aria-hidden
                            />
                          ) : null}
                          <ExplorerFileIcon
                            relativePath={relativePath}
                            kind="file"
                            className={cn('size-3.5', isDeleted && 'opacity-60')}
                          />
                          {isDirty ? (
                            <span
                              className="bg-primary absolute top-1.5 right-1.5 size-1.5 rounded-full"
                              title={isDeleted ? t('editor.deletedTitle') : t('workbench.modified')}
                            />
                          ) : null}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-sm">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={cn(
                              'text-xs font-medium break-all',
                              isDeleted && 'line-through'
                            )}
                          >
                            {relativePath}
                          </span>
                          {isDeleted ? (
                            <span className="text-destructive text-xs">
                              {t('editor.deletedTabHint')}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              {t('workbench.pinned')}
                            </span>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )
            }

            return (
              <div key={tab.uri.path} className="relative flex shrink-0 items-center">
                {showDropIndicator ? (
                  <div className="bg-primary shadow-primary/50 absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full shadow-lg" />
                ) : null}
                <div
                  ref={(element) => {
                    if (element) tabRefs.current.set(tab.uri.path, element)
                    else tabRefs.current.delete(tab.uri.path)
                  }}
                  data-editor-tab-path={tab.uri.path}
                  role="tab"
                  tabIndex={0}
                  aria-selected={isActive}
                  aria-label={
                    isDeleted ? `${relativePath} (${t('editor.deletedTabHint')})` : relativePath
                  }
                  title={isDeleted ? `${relativePath} — ${t('editor.deletedTitle')}` : relativePath}
                  onPointerDown={(event) => handleTabPointerDown(event, tab, index)}
                  onClick={() => {
                    if (suppressClickRef.current) return
                    setActiveTab(tab.uri, scope)
                  }}
                  onDoubleClick={() => {
                    if (suppressClickRef.current) return
                    confirmTab(tab.uri, scope)
                  }}
                  onKeyDown={(event) => {
                    activateTabFromKeyboard(event, () => setActiveTab(tab.uri, scope))
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault()
                    focusGroup()
                    openContextMenu(tab, event.clientX, event.clientY)
                  }}
                  className={cn(
                    editorTabChromeClass(isActive, isDragging, Boolean(isDeleted)),
                    'max-w-[220px] items-stretch'
                  )}
                >
                  {isActive ? (
                    <span className="bg-primary absolute inset-x-0 top-0 z-10 h-0.5" aria-hidden />
                  ) : null}
                  <div
                    className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5"
                    onPointerDown={(event) => {
                      if (event.button === 1) {
                        event.preventDefault()
                        doCloseTab(tab.uri, scope)
                      }
                    }}
                  >
                    <ExplorerFileIcon
                      relativePath={relativePath}
                      kind="file"
                      className={cn(isDeleted && 'opacity-60')}
                    />
                    <span
                      className={cn(
                        'truncate',
                        isActive && !tab.isPreview && 'font-semibold',
                        tab.isPreview && 'italic',
                        isDeleted && 'line-through'
                      )}
                    >
                      {friendlyEditorTabLabel(tab)}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-no-dnd
                    className="hover:bg-muted/60 relative flex w-7 shrink-0 items-center justify-center transition-colors"
                    aria-label={t('workbench.closeTab')}
                    onClick={(event) => {
                      event.stopPropagation()
                      doCloseTab(tab.uri, scope)
                    }}
                  >
                    {isDirty ? (
                      <span
                        className="bg-foreground/80 size-1.5 rounded-full group-hover:opacity-0"
                        title={isDeleted ? t('editor.deletedTitle') : t('workbench.modified')}
                        aria-hidden
                      />
                    ) : null}
                    <X
                      className={cn(
                        'size-3 transition-opacity',
                        isDirty
                          ? 'absolute opacity-0 group-hover:opacity-100'
                          : isActive
                            ? 'opacity-70 group-hover:opacity-100'
                            : 'opacity-0 group-hover:opacity-100'
                      )}
                    />
                  </button>
                </div>
              </div>
            )
          })}
          {dropTargetIndex === tabs.length && draggedTabPath !== null ? (
            <div className="relative flex shrink-0 items-center">
              <div className="bg-primary shadow-primary/50 absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full shadow-lg" />
            </div>
          ) : null}
        </div>
        {isOverflowing ? (
          <TabOverflowMenu
            tabs={tabs}
            activeTabUri={activeTabUri}
            getRelativePath={(tab) => tabRelativePath(tab, rootPath, projectDir)}
            isDirty={(tab) => Boolean(getDocument?.(tab.uri)?.isDirty ?? tab.isDirty)}
            isDeleted={(tab) => getDocument?.(tab.uri)?.deletedFromDisk === true}
            onSelect={(uri) => {
              focusGroup()
              setActiveTab(uri, scope)
            }}
          />
        ) : null}
      </div>

      <DropdownMenu
        open={contextMenuTabPath !== null}
        onOpenChange={(open) => !open && closeContextMenu()}
      >
        <DropdownMenuContent
          style={{
            position: 'fixed',
            left: contextMenuPosition?.x ?? 0,
            top: contextMenuPosition?.y ?? 0,
          }}
          className="w-auto max-w-[min(20rem,100vw)] min-w-48"
          collisionPadding={12}
          avoidCollisions
        >
          {contextMenuTab ? (
            <>
              <DropdownMenuItem
                className="flex items-center gap-2"
                onClick={() => {
                  togglePinTab(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                <Pin className={cn('size-4 shrink-0', contextMenuTab.isPinned && '-rotate-45')} />
                {contextMenuTab.isPinned ? t('workbench.unpinTab') : t('workbench.pinTab')}
              </DropdownMenuItem>
              {tabs.some((tab) => !tab.isPinned) ? (
                <DropdownMenuItem
                  className="flex items-center gap-2"
                  onClick={() => {
                    pinAllTabs(scope)
                    closeContextMenu()
                  }}
                >
                  <Pin className="size-4 shrink-0" />
                  {t('workbench.pinAllTabs')}
                </DropdownMenuItem>
              ) : null}
              {tabs.some((tab) => tab.isPinned) ? (
                <DropdownMenuItem
                  className="flex items-center gap-2"
                  onClick={() => {
                    unpinAllTabs(scope)
                    closeContextMenu()
                  }}
                >
                  <Pin className="size-4 shrink-0 -rotate-45" />
                  {t('workbench.unpinAllTabs')}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                className="flex items-center gap-2"
                disabled={editorGroupCount >= 4}
                onClick={() => {
                  splitEditorRight(scope)
                  closeContextMenu()
                }}
              >
                <Columns2 className="size-4 shrink-0" />
                {t('workbench.splitEditorRight')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{t('workbench.reopenWith')}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-64 overflow-y-auto">
                  <DropdownMenuItem
                    className="flex items-center gap-2"
                    onClick={() => {
                      switchTabEditor(useWorkbenchStore, contextMenuTab.uri, null)
                      closeContextMenu()
                    }}
                  >
                    {contextMenuTab.editorId == null ? (
                      <Check className="size-4 shrink-0" />
                    ) : (
                      <span className="size-4 shrink-0" />
                    )}
                    {t('workbench.automaticEditor')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {contextMenuEditors.map((editor) => {
                    const owner = manifests.find((manifest) =>
                      (manifest.contributes.editors ?? []).some(
                        (entry) => entry.id === editor.editorId
                      )
                    )
                    const label = owner
                      ? translateExtensionMessage(owner.id, editor.label)
                      : editor.label
                    return (
                      <DropdownMenuItem
                        key={editor.editorId}
                        className="flex items-center gap-2"
                        onClick={() => {
                          switchTabEditor(useWorkbenchStore, contextMenuTab.uri, editor.editorId)
                          closeContextMenu()
                        }}
                      >
                        {contextMenuTab.editorId === editor.editorId ? (
                          <Check className="size-4 shrink-0" />
                        ) : (
                          <span className="size-4 shrink-0" />
                        )}
                        {label}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{t('workbench.changeLanguage')}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-80 overflow-y-auto">
                  <DropdownMenuItem
                    onClick={() => {
                      void executeCommand('workbench.autoDetectLanguage', contextMenuTab.uri)
                      closeContextMenu()
                    }}
                  >
                    {t('workbench.autoDetectLanguage')}
                  </DropdownMenuItem>
                  {fileAssociationPattern ? (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        {t('workbench.configureFileAssociation', {
                          pattern: fileAssociationPattern,
                        })}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="max-h-64 overflow-y-auto">
                        {availableLanguages.map((language) => (
                          <DropdownMenuItem
                            key={`assoc-${language.id}`}
                            className="flex items-center gap-2"
                            onClick={() => {
                              void executeCommand(
                                'workbench.configureFileAssociation',
                                contextMenuTab.uri,
                                language.id
                              )
                              closeContextMenu()
                            }}
                          >
                            <span className="flex-1">{language.label}</span>
                            <span className="text-muted-foreground text-xs">{language.id}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  ) : null}
                  <DropdownMenuSeparator />
                  {availableLanguages.map((language) => (
                    <DropdownMenuItem
                      key={language.id}
                      className="flex items-center gap-2"
                      onClick={() => {
                        void executeCommand(
                          'workbench.setTabLanguage',
                          contextMenuTab.uri,
                          language.id
                        )
                        closeContextMenu()
                      }}
                    >
                      {contextMenuTab.languageId === language.id ? (
                        <Check className="size-4 shrink-0" />
                      ) : (
                        <span className="size-4 shrink-0" />
                      )}
                      <span className="flex-1">{language.label}</span>
                      <span className="text-muted-foreground text-xs">{language.id}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="flex items-center gap-2"
                disabled={!project}
                onClick={() => {
                  void executeCommand('4d.explorer.reveal', contextMenuTab.uri.path)
                  closeContextMenu()
                }}
              >
                <FolderTree className="size-4 shrink-0" />
                {t('workbench.revealInExplorer')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {!contextMenuTab.isPinned ? (
                <DropdownMenuItem
                  className="flex items-center gap-2"
                  onClick={() => {
                    doCloseTab(contextMenuTab.uri, scope)
                    closeContextMenu()
                  }}
                >
                  <X className="size-4 shrink-0" />
                  {t('workbench.closeTab')}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                onClick={() => {
                  doCloseOtherTabs(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeOtherTabs')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  doCloseTabsToRight(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeTabsToRight')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  doCloseTabsToLeft(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeTabsToLeft')}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={
                  !tabs.some((tab) => {
                    if (tab.isPinned) return false
                    const dirty = getDocument?.(tab.uri)?.isDirty ?? tab.isDirty
                    return !dirty
                  })
                }
                onClick={() => {
                  closeSavedTabs({
                    ...scope,
                    isDirty: (path) => {
                      const tab = tabs.find((entry) => entry.uri.path === path)
                      if (!tab) return false
                      return Boolean(getDocument?.(tab.uri)?.isDirty ?? tab.isDirty)
                    },
                  })
                  closeContextMenu()
                }}
              >
                {t('workbench.closeSavedTabs')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => {
                  doCloseAllTabs(scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeAllTabs')}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
