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
import { useIdeTranslation } from '../i18n/provider'
import { beginEditorDrag, peekEditorDrag, subscribeEditorDragSession } from '../lib/editor-dnd'
import { listEditorsForFile, listLanguages } from '../services/editor-registry'
import { associationPatternForPath } from '../services/language-bindings'
import { ExplorerFileIcon } from './explorer-file-icon'
import { type EditorTab, useWorkbenchStore } from './workbench-store'

export interface TabBarProps {
  groupId?: string
  getDocument?: (
    uri: ReturnType<typeof createUri>
  ) => { isDirty: boolean; deletedFromDisk?: boolean } | undefined
}

const TAB_SCROLL_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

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
  return tab.label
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
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const closeOtherTabs = useWorkbenchStore((s) => s.closeOtherTabs)
  const closeTabsToLeft = useWorkbenchStore((s) => s.closeTabsToLeft)
  const closeAllTabs = useWorkbenchStore((s) => s.closeAllTabs)
  const closeSavedTabs = useWorkbenchStore((s) => s.closeSavedTabs)
  const closeTabsToRight = useWorkbenchStore((s) => s.closeTabsToRight)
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
            label: tab.label,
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
      <div className="flex h-8 shrink-0 border-border border-b bg-muted/20">
        <div ref={scrollRef} className={TAB_SCROLL_CLASS} onWheel={onWheel}>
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
                    <div className="absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full bg-primary shadow-lg shadow-primary/50" />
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
                            'group relative -mb-px flex h-8 w-8 shrink-0 cursor-grab select-none items-center justify-center border-border/50 border-r text-xs transition-colors active:cursor-grabbing',
                            isActive
                              ? 'z-10 border-b-background bg-background text-foreground'
                              : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                            isDragging && 'opacity-50',
                            isDeleted && 'text-destructive/80'
                          )}
                        >
                          <ExplorerFileIcon
                            relativePath={relativePath}
                            kind="file"
                            className={cn('size-3.5', isDeleted && 'opacity-60')}
                          />
                          {isDirty ? (
                            <span
                              className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                              title={isDeleted ? t('editor.deletedTitle') : t('workbench.modified')}
                            />
                          ) : null}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-sm">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={cn(
                              'break-all font-medium text-xs',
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
                  <div className="absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full bg-primary shadow-lg shadow-primary/50" />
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
                    isDeleted
                      ? `${relativePath} (${t('editor.deletedTabHint')})`
                      : relativePath
                  }
                  title={
                    isDeleted
                      ? `${relativePath} — ${t('editor.deletedTitle')}`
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
                    'group relative -mb-px flex h-8 max-w-[220px] shrink-0 cursor-grab items-stretch border-border/50 border-r font-medium text-xs transition-colors active:cursor-grabbing',
                    isActive
                      ? 'z-10 border-b-background bg-background text-foreground'
                      : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                    isDragging && 'opacity-50',
                    isDeleted && 'text-destructive/90'
                  )}
                >
                  <div
                    className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5"
                    onPointerDown={(event) => {
                      if (event.button === 1) {
                        event.preventDefault()
                        closeTab(tab.uri, scope)
                      }
                    }}
                  >
                    <ExplorerFileIcon
                      relativePath={relativePath}
                      kind="file"
                      className={cn(isDeleted && 'opacity-60')}
                    />
                    <span className={cn('truncate', isDeleted && 'line-through')}>{tab.label}</span>
                    {isDirty ? (
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-primary"
                        title={isDeleted ? t('editor.deletedTitle') : t('workbench.modified')}
                      />
                    ) : null}
                  </div>
                  <button
                    type="button"
                    data-no-dnd
                    className="flex w-7 shrink-0 items-center justify-center opacity-0 transition-opacity hover:bg-muted/60 group-hover:opacity-100"
                    aria-label={t('workbench.closeTab')}
                    onClick={(event) => {
                      event.stopPropagation()
                      closeTab(tab.uri, scope)
                    }}
                  >
                    <X className="size-3" />
                  </button>
                </div>
              </div>
            )
          })}
          {dropTargetIndex === tabs.length && draggedTabPath !== null ? (
            <div className="relative flex shrink-0 items-center">
              <div className="absolute top-1 bottom-1 -left-0.5 z-20 w-1 rounded-full bg-primary shadow-lg shadow-primary/50" />
            </div>
          ) : null}
        </div>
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
          className="w-auto min-w-48 max-w-[min(20rem,100vw)]"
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
                      void executeCommand('workbench.setTabEditor', contextMenuTab.uri, null)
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
                  {contextMenuEditors.map((editor) => (
                    <DropdownMenuItem
                      key={editor.editorId}
                      className="flex items-center gap-2"
                      onClick={() => {
                        void executeCommand(
                          'workbench.setTabEditor',
                          contextMenuTab.uri,
                          editor.editorId
                        )
                        closeContextMenu()
                      }}
                    >
                      {contextMenuTab.editorId === editor.editorId ? (
                        <Check className="size-4 shrink-0" />
                      ) : (
                        <span className="size-4 shrink-0" />
                      )}
                      {editor.label}
                    </DropdownMenuItem>
                  ))}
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
                    closeTab(contextMenuTab.uri, scope)
                    closeContextMenu()
                  }}
                >
                  <X className="size-4 shrink-0" />
                  {t('workbench.closeTab')}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                onClick={() => {
                  closeOtherTabs(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeOtherTabs')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  closeTabsToRight(contextMenuTab.uri, scope)
                  closeContextMenu()
                }}
              >
                {t('workbench.closeTabsToRight')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  closeTabsToLeft(contextMenuTab.uri, scope)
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
                  closeAllTabs(scope)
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
