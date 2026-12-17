import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import {
  beginEditorDrag,
  clampSize,
  configurationStore,
  ExplorerFileIcon,
  endEditorDrag,
  fileDecorationColorClass,
  ResizableHandle,
  useExtensionTranslation,
  useFileDecoration,
  useIdeTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import { cn, useConfirm } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ChevronDown } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DocumentOutline } from './document-outline'
import { canCreateUnder, explorerTreeRoot, getExplorerCapabilities } from './explorer-capabilities'
import { ExplorerContextMenu, type ExplorerContextTarget } from './explorer-context-menu'
import { type ExplorerCreateKind, ExplorerCreateRow } from './explorer-create-row'
import {
  beginExplorerDrag,
  endExplorerDrag,
  peekExplorerDragItems,
  peekExplorerDropTarget,
  resolveExplorerDropTargetAtPoint,
  setExplorerDropTarget,
  subscribeExplorerDragSession,
} from './explorer-dnd'
import {
  EXPLORER_ROW_HEIGHT_PX,
  ExplorerIndentGuides,
  explorerIndentPx,
  explorerRowPaddingLeftPx,
  resolveExplorerIndentSize,
} from './explorer-indent-guides'
import { ExplorerInlineNameInput } from './explorer-inline-rename'
import {
  explorerNodeAt,
  findAdjacentNodeIndex,
  findFirstChildNodeIndex,
  findFirstNodeIndex,
  findLastNodeIndex,
  findNodeIndexBySteps,
  findParentNodeIndex,
  matchExplorerTypeahead,
  reconcileExplorerFocusIndex,
  selectionItemFromNode,
} from './explorer-keyboard'
import {
  EMPTY_EXPLORER_SELECTION,
  type ExplorerMultiSelection,
  type ExplorerSelectionItem,
  primarySelectionItem,
  pruneExplorerSelection,
  rangeExplorerSelection,
  replaceExplorerSelection,
  selectionHas,
  toggleExplorerSelection,
  topLevelExplorerPaths,
} from './explorer-selection'
import { baseName, joinPath, parentPath } from './explorer-templates'
import { ExplorerToolbar } from './explorer-toolbar'
import {
  type ExplorerFlatRow,
  findExplorerFlatRowIndex,
  flattenVisibleExplorerRows,
} from './flatten-explorer-rows'

type InlineEdit =
  | { type: 'rename'; path: string }
  | { type: 'create'; parentPath: string; kind: ExplorerCreateKind }

const OUTLINE_HEIGHT_KEY = '4d.explorer.outlineHeight'
const OUTLINE_OPEN_KEY = '4d.explorer.outlineOpen'
const OUTLINE_HEIGHT_DEFAULT = 220
const OUTLINE_HEIGHT_MIN = 120
const OUTLINE_HEIGHT_MAX = 560
const OUTLINE_HEADER_PX = 28

function readOutlineHeight(): number {
  try {
    const raw = localStorage.getItem(OUTLINE_HEIGHT_KEY)
    if (raw == null) return OUTLINE_HEIGHT_DEFAULT
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return OUTLINE_HEIGHT_DEFAULT
    return clampSize(parsed, OUTLINE_HEIGHT_MIN, OUTLINE_HEIGHT_MAX)
  } catch {
    return OUTLINE_HEIGHT_DEFAULT
  }
}

function readOutlineOpen(): boolean {
  try {
    const raw = localStorage.getItem(OUTLINE_OPEN_KEY)
    if (raw == null) return true
    return raw !== 'false'
  } catch {
    return true
  }
}

function persistOutlineHeight(height: number) {
  try {
    localStorage.setItem(OUTLINE_HEIGHT_KEY, String(height))
  } catch {
    /* ignore quota / private mode */
  }
}

function persistOutlineOpen(open: boolean) {
  try {
    localStorage.setItem(OUTLINE_OPEN_KEY, open ? 'true' : 'false')
  } catch {
    /* ignore quota / private mode */
  }
}

function runCommand(id: string, ...args: unknown[]) {
  window.dispatchEvent(new CustomEvent('ide-command', { detail: { id, args } }))
}

function projectRelative(projectDir: string, absolutePath: string): string | null {
  const root = projectDir.replace(/\\/g, '/').replace(/\/+$/, '')
  const file = absolutePath.replace(/\\/g, '/')
  if (file === root) return ''
  if (!file.startsWith(`${root}/`)) return null
  return file.slice(root.length + 1)
}

function resolveCreateParent(
  selection: ExplorerMultiSelection,
  projectDir: string,
  override?: string
): string {
  if (override) return override
  const primary = primarySelectionItem(selection)
  if (!primary) return projectDir
  if (primary.kind === 'directory') return primary.path
  return parentPath(primary.path)
}

function expandFolder(projectDir: string, folderAbs: string) {
  const relative = projectRelative(projectDir, folderAbs)
  if (relative == null) return
  const store = useWorkbenchStore.getState()
  const parts = relative.split('/').filter(Boolean)
  let acc = ''
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part
    store.setExplorerPathExpanded(acc, true)
  }
}

function pathInTree(nodes: ProjectTreeNode[], absPath: string): boolean {
  for (const node of nodes) {
    if (node.path === absPath) return true
    if (node.children && pathInTree(node.children, absPath)) return true
  }
  return false
}

function findTreeNode(nodes: ProjectTreeNode[], absPath: string): ProjectTreeNode | null {
  for (const node of nodes) {
    if (node.path === absPath) return node
    if (node.children) {
      const found = findTreeNode(node.children, absPath)
      if (found) return found
    }
  }
  return null
}

function nodeExistsOnDisk(nodes: ProjectTreeNode[], absPath: string): boolean {
  const node = findTreeNode(nodes, absPath)
  if (!node) return false
  return node.exists !== false
}

export function ExplorerView({ project }: ViewPaneProps) {
  const { t } = useIdeTranslation()
  const te = useExtensionTranslation('4d.explorer')
  const { confirm, ConfirmDialog } = useConfirm()
  const [tree, setTree] = useState<ProjectTreeNode[]>([])
  const [contextTarget, setContextTarget] = useState<ExplorerContextTarget | null>(null)
  const [selection, setSelection] = useState<ExplorerMultiSelection>(EMPTY_EXPLORER_SELECTION)
  /** Keyboard / accessibility focus — distinct from multi-selection. */
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const typeaheadRef = useRef({ query: '', at: 0 })
  const [inlineEdit, setInlineEdit] = useState<InlineEdit | null>(null)
  const [outlineHeight, setOutlineHeight] = useState(readOutlineHeight)
  const [outlineOpen, setOutlineOpen] = useState(readOutlineOpen)
  const onOutlineOpenChange = useCallback((open: boolean) => {
    setOutlineOpen(open)
    persistOutlineOpen(open)
  }, [])
  const pendingCreateRef = useRef<Extract<InlineEdit, { type: 'create' }> | null>(null)
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const clearExplorerReveal = useWorkbenchStore((state) => state.clearExplorerReveal)
  const expandedPaths = useWorkbenchStore((state) => state.explorerExpandedPaths)
  const sourcesPath = useWorkbenchStore((state) => state.project?.sourcesPath ?? null)
  const treeRoot = project ? explorerTreeRoot(project) : null
  const scrollRef = useRef<HTMLDivElement>(null)
  const [indentGuides, setIndentGuides] = useState(
    () => configurationStore.get<boolean>('4d.explorer.indentGuides') !== false
  )
  const [indentPx, setIndentPx] = useState(() =>
    explorerIndentPx(resolveExplorerIndentSize(configurationStore.get('4d.explorer.indentSize')))
  )

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === '4d.explorer.indentGuides') {
        setIndentGuides(configurationStore.get<boolean>('4d.explorer.indentGuides') !== false)
      }
      if (event.key === '4d.explorer.indentSize') {
        setIndentPx(
          explorerIndentPx(
            resolveExplorerIndentSize(configurationStore.get('4d.explorer.indentSize'))
          )
        )
      }
    })
  }, [])

  const focusTree = useCallback(() => {
    scrollRef.current?.focus({ preventScroll: true })
  }, [])

  const primary = primarySelectionItem(selection)

  const selectExclusive = useCallback(
    (item: ExplorerSelectionItem, flatIndex: number | null) => {
      setSelection(replaceExplorerSelection(item, flatIndex))
      if (flatIndex != null) setFocusIndex(flatIndex)
      focusTree()
    },
    [focusTree]
  )

  const requestDeleteSelection = useCallback(async () => {
    if (!project || selection.items.length === 0 || inlineEdit) return
    const deletable = selection.items.filter(
      (item) =>
        getExplorerCapabilities({
          path: item.path,
          kind: item.kind,
          projectDir: project.projectDir,
          sourcesPath,
        }).canDelete
    )
    if (deletable.length === 0) return
    const ok = await confirm({
      title: t('explorer.deleteConfirmTitle'),
      description:
        deletable.length === 1
          ? t('explorer.deleteConfirmDescription', {
              name:
                deletable[0]?.path === explorerTreeRoot(project)
                  ? project.name
                  : baseName(deletable[0]?.path),
            })
          : t('explorer.deleteConfirmDescriptionMany', { count: String(deletable.length) }),
      confirmText: t('explorer.delete'),
      cancelText: t('explorer.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    runCommand(
      '4d.explorer.delete',
      deletable.map((item) => item.path),
      true,
      deletable.map((item) => item.kind)
    )
    setSelection(EMPTY_EXPLORER_SELECTION)
  }, [confirm, inlineEdit, project, selection.items, sourcesPath, t])

  const copySelection = useCallback(() => {
    if (selection.items.length === 0) return
    runCommand(
      '4d.explorer.copy',
      selection.items.map((item) => item.path)
    )
  }, [selection.items])

  const cutSelection = useCallback(() => {
    if (!project || selection.items.length === 0) return
    const cuttable = selection.items.filter(
      (item) =>
        getExplorerCapabilities({
          path: item.path,
          kind: item.kind,
          projectDir: project.projectDir,
          sourcesPath,
        }).canCut
    )
    if (cuttable.length === 0) return
    runCommand(
      '4d.explorer.cut',
      cuttable.map((item) => item.path),
      cuttable.map((item) => item.kind)
    )
  }, [project, selection.items, sourcesPath])

  const pasteIntoSelection = useCallback(() => {
    if (!primary) return
    runCommand('4d.explorer.paste', primary.path, primary.kind)
  }, [primary])

  useEffect(() => {
    if (!project) {
      setTree([])
      return
    }
    window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
  }, [project])

  useEffect(() => {
    const handler = () => {
      void (async () => {
        const nodes = await fetchTreeFromHost()
        setTree(nodes)
      })()
    }
    window.addEventListener('ide-explorer-refresh', handler)
    handler()
    return () => window.removeEventListener('ide-explorer-refresh', handler)
  }, [])

  useEffect(() => {
    const pending = pendingCreateRef.current
    if (!pending || !project || !treeRoot || tree.length === 0) return
    if (pending.parentPath !== treeRoot && !pathInTree(tree, pending.parentPath)) {
      return
    }
    pendingCreateRef.current = null
    expandFolder(treeRoot, pending.parentPath)
    setSelection(replaceExplorerSelection({ path: pending.parentPath, kind: 'directory' }, null))
    setInlineEdit(pending)
  }, [tree, project, treeRoot])

  useEffect(() => {
    setSelection((current) =>
      pruneExplorerSelection(current, (path) => pathInTree(tree, path) || path === treeRoot)
    )
  }, [tree, treeRoot])

  // Pointer-based explorer move (HTML5 DnD is flaky in Tauri/WebKit).
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const items = peekExplorerDragItems()
      if (!items?.length) return
      const paths = items.map((item) => item.path)
      setExplorerDropTarget(resolveExplorerDropTargetAtPoint(event.clientX, event.clientY, paths))
    }

    const onUp = (event: PointerEvent) => {
      const items = peekExplorerDragItems()
      if (!items?.length) return
      const paths = items.map((item) => item.path)
      const topPaths = new Set(topLevelExplorerPaths(paths))
      const target =
        peekExplorerDropTarget() ??
        resolveExplorerDropTargetAtPoint(event.clientX, event.clientY, paths)
      const moving = items.filter(
        (entry) =>
          topPaths.has(entry.path) &&
          (!target || (entry.path !== target && !target.startsWith(`${entry.path}/`)))
      )
      const overExplorer = Boolean(
        document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-explorer-abs-path]')
      )
      endExplorerDrag()
      if (target && moving.length > 0) {
        endEditorDrag()
        const movePaths = moving.map((entry) => entry.path)
        const kinds = moving.map((entry) => entry.kind)
        runCommand(
          '4d.explorer.move',
          movePaths.length === 1 ? movePaths[0] : movePaths,
          target,
          kinds.length === 1 ? kinds[0] : kinds
        )
        return
      }
      // Dropped on explorer (invalid/cancel) — don't open in editor.
      if (overExplorer) endEditorDrag()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
    }
  }, [])

  const beginInlineCreate = useCallback(
    (draft: Extract<InlineEdit, { type: 'create' }>) => {
      if (!project || !treeRoot) return
      expandFolder(treeRoot, draft.parentPath)
      selectExclusive({ path: draft.parentPath, kind: 'directory' }, null)
      setInlineEdit(draft)
    },
    [project, selectExclusive, treeRoot]
  )

  const startCreate = useCallback(
    (kind: ExplorerCreateKind, parentOverride?: string) => {
      if (!project || !treeRoot) return
      let parent = resolveCreateParent(selection, treeRoot, parentOverride)
      if (kind === 'method' || kind === 'class') {
        if (!sourcesPath) return
        parent = joinPath(sourcesPath, kind === 'method' ? 'Methods' : 'Classes')
        const draft = { type: 'create' as const, parentPath: parent, kind }
        if (!pathInTree(tree, parent) || !nodeExistsOnDisk(tree, parent)) {
          pendingCreateRef.current = draft
          runCommand('4d.explorer.ensureDir', parent)
          return
        }
        beginInlineCreate(draft)
        return
      }
      if (!canCreateUnder(parent, kind, project.projectDir, sourcesPath)) return
      beginInlineCreate({ type: 'create', parentPath: parent, kind })
    },
    [project, selection, sourcesPath, tree, beginInlineCreate, treeRoot]
  )

  const toolbarCreate = useMemo(() => {
    if (!project || !treeRoot) return [] as ExplorerCreateKind[]
    const selected = primary ?? { path: treeRoot, kind: 'directory' as const }
    return getExplorerCapabilities({
      path: selected.path,
      kind: selected.kind,
      projectDir: project.projectDir,
      sourcesPath: sourcesPath,
    }).canCreate
  }, [project, primary, sourcesPath, treeRoot])

  const cancelInline = useCallback(() => setInlineEdit(null), [])

  const submitCreate = useCallback(
    (name: string) => {
      if (inlineEdit?.type !== 'create') return
      const { parentPath: parent, kind } = inlineEdit
      setInlineEdit(null)
      if (kind === 'file') runCommand('4d.explorer.newFile', parent, name)
      else if (kind === 'directory') runCommand('4d.explorer.newFolder', parent, name)
      else if (kind === 'method') runCommand('4d.explorer.newMethod', parent, name)
      else runCommand('4d.explorer.newClass', parent, name)
    },
    [inlineEdit]
  )

  const inlineCreate = inlineEdit?.type === 'create' ? inlineEdit : null
  const flatRows = useMemo(
    () => flattenVisibleExplorerRows(tree, expandedPaths, inlineCreate, treeRoot ?? undefined),
    [tree, expandedPaths, inlineCreate, treeRoot]
  )

  const onToggleSelect = useCallback(
    (item: ExplorerSelectionItem, flatIndex: number) => {
      setSelection((current) => toggleExplorerSelection(current, item, flatIndex))
      setFocusIndex(flatIndex)
      focusTree()
    },
    [focusTree]
  )

  const onRangeSelect = useCallback(
    (item: ExplorerSelectionItem, flatIndex: number) => {
      setSelection((current) => {
        const anchor = current.anchorIndex ?? flatIndex
        return rangeExplorerSelection(flatRows, anchor, flatIndex, item)
      })
      setFocusIndex(flatIndex)
      focusTree()
    },
    [flatRows, focusTree]
  )

  const onSelectAllVisible = useCallback(() => {
    const items: ExplorerSelectionItem[] = []
    for (const row of flatRows) {
      if (row.type !== 'node') continue
      items.push({
        path: row.node.path,
        kind: row.node.kind === 'directory' ? 'directory' : 'file',
      })
    }
    if (items.length === 0) return
    const lastIndex = findLastNodeIndex(flatRows)
    setSelection({
      items,
      primaryPath: items[items.length - 1]?.path ?? null,
      anchorIndex: findFirstNodeIndex(flatRows),
    })
    if (lastIndex != null) setFocusIndex(lastIndex)
    focusTree()
  }, [flatRows, focusTree])

  const openContextMenu = useCallback(
    (target: Omit<ExplorerContextTarget, 'selection'>, alreadySelected: boolean) => {
      setContextTarget({
        ...target,
        selection: alreadySelected ? selection.items : [{ path: target.path, kind: target.kind }],
      })
    },
    [selection.items]
  )

  const rowVirtualizer = useVirtualizer({
    count: flatRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => EXPLORER_ROW_HEIGHT_PX,
    // Fixed-height rows: skip measureElement (remeasure during scroll causes flashes).
    overscan: 12,
    getItemKey: (index) => flatRows[index]?.key ?? index,
  })

  const expandedPathSet = useMemo(() => new Set(expandedPaths), [expandedPaths])

  const [_dragSessionTick, setDragSessionTick] = useState(0)
  useEffect(() => subscribeExplorerDragSession(() => setDragSessionTick((n) => n + 1)), [])
  // dragSessionTick forces a re-render so drop-target peeks stay current during DnD.
  const explorerDropTargetPath = useMemo(() => peekExplorerDropTarget(), [])

  const moveFocus = useCallback(
    (nextIndex: number | null, mode: 'replace' | 'extend' | 'focusOnly' = 'replace') => {
      if (nextIndex == null) return
      const node = explorerNodeAt(flatRows, nextIndex)
      if (!node) return
      const item = selectionItemFromNode(node)
      setFocusIndex(nextIndex)
      if (mode === 'extend') {
        setSelection((current) => {
          const anchor = current.anchorIndex ?? nextIndex
          return rangeExplorerSelection(flatRows, anchor, nextIndex, item)
        })
      } else if (mode === 'replace') {
        setSelection(replaceExplorerSelection(item, nextIndex))
      }
      rowVirtualizer.scrollToIndex(nextIndex, { align: 'auto' })
      focusTree()
    },
    [flatRows, focusTree, rowVirtualizer]
  )

  const activateFocused = useCallback(
    (options?: { preview?: boolean; confirm?: boolean }) => {
      const node = explorerNodeAt(flatRows, focusIndex)
      if (!node) return
      if (node.exists === false) {
        runCommand('4d.explorer.ensureEntry', node.path, node.kind)
        if (node.kind === 'directory') {
          useWorkbenchStore.getState().setExplorerPathExpanded(node.id, true)
        }
        return
      }
      if (node.kind === 'directory') {
        const expanded = expandedPaths.includes(node.id)
        useWorkbenchStore.getState().setExplorerPathExpanded(node.id, !expanded)
        return
      }
      const preview =
        options?.confirm === true
          ? false
          : (options?.preview ??
            configurationStore.get<boolean>('4d.preferences.enablePreview') !== false)
      runCommand('4d.explorer.openFile', node.path, { preview })
    },
    [expandedPaths, flatRows, focusIndex]
  )

  // Keep keyboard focus valid when the visible tree changes.
  useEffect(() => {
    setFocusIndex((current) => {
      const preferred = explorerNodeAt(flatRows, current)?.path
      return reconcileExplorerFocusIndex(flatRows, current, preferred)
    })
  }, [flatRows])

  useEffect(() => {
    if (!revealedPath || flatRows.length === 0) return
    const index = findExplorerFlatRowIndex(flatRows, revealedPath)
    if (index < 0) return
    setFocusIndex(index)
    const timer = window.setTimeout(() => clearExplorerReveal(), 2500)
    rowVirtualizer.scrollToIndex(index, { align: 'auto' })
    return () => window.clearTimeout(timer)
  }, [revealedPath, flatRows, clearExplorerReveal, rowVirtualizer])

  if (!project || !treeRoot) {
    return <div className="text-muted-foreground p-3 text-xs">{t('explorer.noProject')}</div>
  }

  const virtualRows = rowVirtualizer.getVirtualItems()

  const focusedNode = explorerNodeAt(flatRows, focusIndex)
  const activeDescendantId = focusedNode ? `explorer-row-${focusedNode.id}` : undefined

  return (
    <div className="flex h-full flex-col">
      <ConfirmDialog />
      <div className="border-border text-muted-foreground border-b px-3 py-2 text-xs font-medium tracking-wide uppercase">
        {project.name}
      </div>
      <ExplorerToolbar
        disabled={!project.projectDir}
        allowedCreate={toolbarCreate}
        onNewFile={() => startCreate('file')}
        onNewFolder={() => startCreate('directory')}
        onNewMethod={() => startCreate('method')}
        onNewClass={() => startCreate('class')}
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          tabIndex={0}
          role="tree"
          aria-multiselectable="true"
          aria-label={project.name}
          aria-activedescendant={activeDescendantId}
          className="focus-visible:ring-ring min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-inset"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
            setSelection(EMPTY_EXPLORER_SELECTION)
          }}
          onContextMenu={(event) => {
            if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
            event.preventDefault()
            selectExclusive({ path: treeRoot, kind: 'directory' }, null)
            openContextMenu(
              {
                path: treeRoot,
                name: project.name,
                kind: 'directory',
                x: event.clientX,
                y: event.clientY,
              },
              false
            )
          }}
          onKeyDown={(event) => {
            if (inlineEdit) return
            const target = event.target as HTMLElement | null
            if (target?.closest('input, textarea, [contenteditable="true"]')) return
            const mod = event.metaKey || event.ctrlKey
            const navMode = event.shiftKey ? 'extend' : mod ? 'focusOnly' : 'replace'
            const focusedNode = explorerNodeAt(flatRows, focusIndex)

            if (mod && event.key.toLowerCase() === 'a') {
              event.preventDefault()
              onSelectAllVisible()
              return
            }
            if (mod && event.key.toLowerCase() === 'c') {
              event.preventDefault()
              copySelection()
              return
            }
            if (mod && event.key.toLowerCase() === 'x') {
              event.preventDefault()
              cutSelection()
              return
            }
            if (mod && event.key.toLowerCase() === 'v') {
              event.preventDefault()
              pasteIntoSelection()
              return
            }
            if (event.key === 'F2' && focusedNode && !inlineEdit) {
              event.preventDefault()
              const caps = getExplorerCapabilities({
                path: focusedNode.path,
                kind: focusedNode.kind,
                projectDir: project.projectDir,
                sourcesPath,
              })
              if (caps.canRename) {
                selectExclusive(selectionItemFromNode(focusedNode), focusIndex)
                setInlineEdit({ type: 'rename', path: focusedNode.path })
              }
              return
            }
            if (event.key === 'Escape') {
              if (selection.items.length > 0) {
                event.preventDefault()
                setSelection(EMPTY_EXPLORER_SELECTION)
              }
              return
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              moveFocus(
                findAdjacentNodeIndex(flatRows, focusIndex, 1) ??
                  (focusIndex == null ? findFirstNodeIndex(flatRows) : null),
                navMode
              )
              return
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault()
              moveFocus(
                findAdjacentNodeIndex(flatRows, focusIndex, -1) ??
                  (focusIndex == null ? findLastNodeIndex(flatRows) : null),
                navMode
              )
              return
            }
            if (event.key === 'Home') {
              event.preventDefault()
              moveFocus(findFirstNodeIndex(flatRows), navMode)
              return
            }
            if (event.key === 'End') {
              event.preventDefault()
              moveFocus(findLastNodeIndex(flatRows), navMode)
              return
            }
            if (event.key === 'PageDown' || event.key === 'PageUp') {
              event.preventDefault()
              const page = Math.max(
                1,
                Math.floor((scrollRef.current?.clientHeight ?? 240) / EXPLORER_ROW_HEIGHT_PX) - 1
              )
              moveFocus(
                findNodeIndexBySteps(flatRows, focusIndex, event.key === 'PageDown' ? page : -page),
                navMode
              )
              return
            }
            if (event.key === 'ArrowRight' && focusedNode) {
              event.preventDefault()
              if (focusedNode.kind === 'directory') {
                const expanded = expandedPaths.includes(focusedNode.id)
                if (!expanded) {
                  useWorkbenchStore.getState().setExplorerPathExpanded(focusedNode.id, true)
                  return
                }
                const child = findFirstChildNodeIndex(flatRows, focusIndex ?? -1)
                if (child != null) moveFocus(child, navMode === 'extend' ? 'extend' : 'replace')
              }
              return
            }
            if (event.key === 'ArrowLeft' && focusedNode) {
              event.preventDefault()
              if (focusedNode.kind === 'directory' && expandedPaths.includes(focusedNode.id)) {
                useWorkbenchStore.getState().setExplorerPathExpanded(focusedNode.id, false)
                return
              }
              const parent = findParentNodeIndex(flatRows, focusIndex ?? -1)
              if (parent != null) moveFocus(parent, navMode === 'extend' ? 'extend' : 'replace')
              return
            }
            if (event.key === 'Enter' && focusedNode) {
              event.preventDefault()
              if (!selectionHas(selection, focusedNode.path)) {
                moveFocus(focusIndex, 'replace')
              }
              activateFocused({ confirm: event.altKey || event.shiftKey })
              return
            }
            if (event.key === ' ' && focusedNode) {
              event.preventDefault()
              if (mod) {
                onToggleSelect(selectionItemFromNode(focusedNode), focusIndex ?? 0)
              } else if (focusedNode.kind === 'file') {
                activateFocused({ preview: true })
              } else {
                onToggleSelect(selectionItemFromNode(focusedNode), focusIndex ?? 0)
              }
              return
            }
            if (event.key === 'Delete' || event.key === 'Backspace') {
              if (event.metaKey || event.ctrlKey || event.altKey) return
              event.preventDefault()
              event.stopPropagation()
              void requestDeleteSelection()
              return
            }
            if (!mod && !event.altKey && event.key.length === 1) {
              const match = matchExplorerTypeahead(
                flatRows,
                focusIndex,
                typeaheadRef.current.query,
                typeaheadRef.current.at,
                event.key,
                Date.now(),
                (node) => (node.labelKey ? t(node.labelKey) : node.name)
              )
              if (match) {
                event.preventDefault()
                typeaheadRef.current = { query: match.query, at: Date.now() }
                moveFocus(match.index, event.shiftKey ? 'extend' : 'replace')
              }
            }
          }}
        >
          <div className="relative w-full" style={{ height: rowVirtualizer.getTotalSize() }}>
            {virtualRows.map((virtualRow) => {
              const row = flatRows[virtualRow.index]
              if (!row) return null
              const nodeExpanded =
                row.type === 'node' &&
                row.node.kind === 'directory' &&
                expandedPathSet.has(row.node.id)
              const nodeRevealed =
                row.type === 'node' && revealedPath != null && revealedPath === row.node.id
              const dropActive =
                row.type === 'node' &&
                row.node.kind === 'directory' &&
                explorerDropTargetPath === row.node.path &&
                peekExplorerDragItems() != null
              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  className="absolute top-0 right-0 left-0 contain-[layout_style_paint]"
                  style={{
                    height: EXPLORER_ROW_HEIGHT_PX,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <ExplorerFlatRowView
                    row={row}
                    flatIndex={virtualRow.index}
                    projectDir={project.projectDir}
                    sourcesPath={sourcesPath}
                    selection={selection}
                    isFocused={virtualRow.index === focusIndex}
                    isExpanded={nodeExpanded}
                    isRevealed={nodeRevealed}
                    dropActive={dropActive}
                    inlineEdit={inlineEdit}
                    indentGuides={indentGuides}
                    indentPx={indentPx}
                    onSelectExclusive={selectExclusive}
                    onToggleSelect={onToggleSelect}
                    onRangeSelect={onRangeSelect}
                    onContextMenu={openContextMenu}
                    onStartRename={(path) => setInlineEdit({ type: 'rename', path })}
                    onCancelInline={cancelInline}
                    onSubmitCreate={submitCreate}
                    createAriaLabel={t('explorer.newFile')}
                  />
                </div>
              )
            })}
          </div>
        </div>
        {outlineOpen ? (
          <ResizableHandle
            axis="vertical"
            ariaLabel={te('outline.resize')}
            onResize={(delta) => {
              setOutlineHeight((current) => {
                // Dragging the handle above the outline: positive delta grows the tree,
                // so outline height shrinks.
                const next = clampSize(current - delta, OUTLINE_HEIGHT_MIN, OUTLINE_HEIGHT_MAX)
                persistOutlineHeight(next)
                return next
              })
            }}
            onDoubleClick={() => {
              setOutlineHeight(OUTLINE_HEIGHT_DEFAULT)
              persistOutlineHeight(OUTLINE_HEIGHT_DEFAULT)
            }}
          />
        ) : (
          <div className="bg-border h-px shrink-0" />
        )}
        <DocumentOutline
          height={outlineOpen ? outlineHeight : OUTLINE_HEADER_PX}
          open={outlineOpen}
          onOpenChange={onOutlineOpenChange}
        />
      </div>
      <ExplorerContextMenu
        target={contextTarget}
        onClose={() => setContextTarget(null)}
        onRename={(path) => setInlineEdit({ type: 'rename', path })}
        onCreate={(kind, parentPath) => startCreate(kind, parentPath)}
      />
    </div>
  )
}

function ExplorerFlatRowView({
  row,
  flatIndex,
  projectDir,
  sourcesPath,
  selection,
  isFocused,
  isExpanded,
  isRevealed,
  dropActive,
  inlineEdit,
  indentGuides,
  indentPx,
  onSelectExclusive,
  onToggleSelect,
  onRangeSelect,
  onContextMenu,
  onStartRename,
  onCancelInline,
  onSubmitCreate,
  createAriaLabel,
}: {
  row: ExplorerFlatRow
  flatIndex: number
  projectDir: string
  sourcesPath: string | null
  selection: ExplorerMultiSelection
  isFocused: boolean
  isExpanded: boolean
  isRevealed: boolean
  dropActive: boolean
  inlineEdit: InlineEdit | null
  indentGuides: boolean
  indentPx: number
  onSelectExclusive: (item: ExplorerSelectionItem, flatIndex: number | null) => void
  onToggleSelect: (item: ExplorerSelectionItem, flatIndex: number) => void
  onRangeSelect: (item: ExplorerSelectionItem, flatIndex: number) => void
  onContextMenu: (
    target: Omit<ExplorerContextTarget, 'selection'>,
    alreadySelected: boolean
  ) => void
  onStartRename: (path: string) => void
  onCancelInline: () => void
  onSubmitCreate: (name: string) => void
  createAriaLabel: string
}) {
  if (row.type === 'create') {
    return (
      <ExplorerCreateRow
        depth={row.depth}
        kind={row.kind}
        indentGuides={indentGuides}
        indentPx={indentPx}
        ariaLabel={createAriaLabel}
        onSubmit={onSubmitCreate}
        onCancel={onCancelInline}
      />
    )
  }

  return (
    <ExplorerTreeRow
      node={row.node}
      depth={row.depth}
      flatIndex={flatIndex}
      projectDir={projectDir}
      sourcesPath={sourcesPath}
      selection={selection}
      isFocused={isFocused}
      isExpanded={isExpanded}
      isRevealed={isRevealed}
      dropActive={dropActive}
      inlineEdit={inlineEdit}
      indentGuides={indentGuides}
      indentPx={indentPx}
      onSelectExclusive={onSelectExclusive}
      onToggleSelect={onToggleSelect}
      onRangeSelect={onRangeSelect}
      onContextMenu={onContextMenu}
      onStartRename={onStartRename}
      onCancelInline={onCancelInline}
    />
  )
}

function ExplorerTreeRow({
  node,
  depth,
  flatIndex,
  projectDir,
  sourcesPath,
  selection,
  isFocused,
  isExpanded,
  isRevealed,
  dropActive,
  inlineEdit,
  indentGuides,
  indentPx,
  onSelectExclusive,
  onToggleSelect,
  onRangeSelect,
  onContextMenu,
  onStartRename,
  onCancelInline,
}: {
  node: ProjectTreeNode
  depth: number
  flatIndex: number
  projectDir: string
  sourcesPath: string | null
  selection: ExplorerMultiSelection
  isFocused: boolean
  isExpanded: boolean
  isRevealed: boolean
  dropActive: boolean
  inlineEdit: InlineEdit | null
  indentGuides: boolean
  indentPx: number
  onSelectExclusive: (item: ExplorerSelectionItem, flatIndex: number | null) => void
  onToggleSelect: (item: ExplorerSelectionItem, flatIndex: number) => void
  onRangeSelect: (item: ExplorerSelectionItem, flatIndex: number) => void
  onContextMenu: (
    target: Omit<ExplorerContextTarget, 'selection'>,
    alreadySelected: boolean
  ) => void
  onStartRename: (path: string) => void
  onCancelInline: () => void
}) {
  const setExplorerPathExpanded = useWorkbenchStore((state) => state.setExplorerPathExpanded)
  const isDir = node.kind === 'directory'
  const createHere = inlineEdit?.type === 'create' && inlineEdit.parentPath === node.path
  const open = Boolean(isExpanded || createHere)
  const item = useMemo<ExplorerSelectionItem>(
    () => ({
      path: node.path,
      kind: node.kind === 'directory' ? 'directory' : 'file',
    }),
    [node.kind, node.path]
  )
  const isSelected = selectionHas(selection, node.path)
  const isRenaming = inlineEdit?.type === 'rename' && inlineEdit.path === node.path
  const caps = getExplorerCapabilities({
    path: node.path,
    kind: node.kind,
    projectDir,
    sourcesPath,
    exists: node.exists,
  })
  const { t } = useIdeTranslation()
  const missing = node.exists === false
  const displayName = node.labelKey ? t(node.labelKey) : node.name
  const suppressClickRef = useRef(false)
  const decoration = useFileDecoration(node.id, node.kind)
  const decorationClass = fileDecorationColorClass(decoration)

  const onActivate = useCallback(() => {
    onSelectExclusive(item, flatIndex)
    if (missing) {
      // Missing files/folders: select only — create on double-click.
      if (isDir && (node.children?.length ?? 0) > 0) {
        setExplorerPathExpanded(node.id, !isExpanded)
      }
      return
    }
    if (isDir) {
      setExplorerPathExpanded(node.id, !isExpanded)
      return
    }
    const preview = configurationStore.get<boolean>('4d.preferences.enablePreview') !== false
    runCommand('4d.explorer.openFile', node.path, { preview })
  }, [
    isExpanded,
    flatIndex,
    isDir,
    item,
    missing,
    node.children,
    node.id,
    node.path,
    onSelectExclusive,
    setExplorerPathExpanded,
  ])

  const openConfirmed = useCallback(() => {
    onSelectExclusive(item, flatIndex)
    if (missing || isDir) return
    runCommand('4d.explorer.openFile', node.path, { preview: false })
  }, [flatIndex, isDir, item, missing, node.path, onSelectExclusive])

  const createMissing = useCallback(() => {
    onSelectExclusive(item, flatIndex)
    runCommand('4d.explorer.ensureEntry', node.path, node.kind)
    if (isDir) setExplorerPathExpanded(node.id, true)
  }, [
    flatIndex,
    isDir,
    item,
    node.id,
    node.kind,
    node.path,
    onSelectExclusive,
    setExplorerPathExpanded,
  ])

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.button !== 0) return
      if (isRenaming || missing || !caps.canCut) return
      if (event.metaKey || event.ctrlKey || event.shiftKey) return

      let dragging = false
      const startX = event.clientX
      const startY = event.clientY

      const onMove = (moveEvent: PointerEvent) => {
        const dx = Math.abs(moveEvent.clientX - startX)
        const dy = Math.abs(moveEvent.clientY - startY)
        if (dragging || (dx < 5 && dy < 5)) return
        dragging = true
        suppressClickRef.current = true

        const candidates =
          isSelected && selection.items.length > 1
            ? selection.items.filter(
                (entry) =>
                  getExplorerCapabilities({
                    path: entry.path,
                    kind: entry.kind,
                    projectDir,
                    sourcesPath,
                  }).canCut
              )
            : [{ path: node.path, kind: item.kind }]
        const topPaths = new Set(topLevelExplorerPaths(candidates.map((entry) => entry.path)))
        const items = candidates.filter((entry) => topPaths.has(entry.path))
        if (items.length === 0) return

        const first = items[0]
        if (!first) return
        beginExplorerDrag(items)
        beginEditorDrag({ path: first.path })
      }

      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp, true)
        window.removeEventListener('pointercancel', onUp, true)
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp, true)
      window.addEventListener('pointercancel', onUp, true)
    },
    [
      caps.canCut,
      isRenaming,
      isSelected,
      item.kind,
      missing,
      node.path,
      projectDir,
      selection.items,
      sourcesPath,
    ]
  )

  return (
    <div
      id={`explorer-row-${node.id}`}
      data-explorer-path={node.id}
      data-explorer-abs-path={node.path}
      data-explorer-kind={node.kind}
      data-explorer-missing={missing ? 'true' : undefined}
      role="treeitem"
      tabIndex={-1}
      aria-selected={isSelected}
      aria-expanded={isDir ? open : undefined}
      aria-current={isFocused ? 'true' : undefined}
      className={cn(
        // No transition-colors: virtualized row recycle + color tween flashes while scrolling.
        // h-full so indent guides fill the slot (continuous). Chrome matches git SCM tree.
        'relative flex h-full w-full cursor-pointer items-center gap-0.5 rounded-sm py-0.5 pr-1 text-left text-[11px] leading-snug select-none',
        'hover:bg-muted/70',
        missing && 'text-muted-foreground italic opacity-55',
        // Selection = filled accent (multi-select can span many rows).
        isSelected && 'bg-accent text-accent-foreground hover:bg-accent',
        isSelected && missing && 'opacity-70',
        // Focus = keyboard cursor: soft wash + leading accent bar (no heavy ring).
        isFocused && !isSelected && 'bg-muted/60',
        isFocused &&
          'before:bg-primary before:absolute before:inset-y-0.5 before:left-0 before:w-[2px] before:rounded-full before:content-[""]',
        isRevealed && !isFocused && 'bg-primary/10',
        dropActive && 'bg-primary/15'
      )}
      style={{ paddingLeft: explorerRowPaddingLeftPx(depth, indentPx) }}
      title={missing ? t('explorer.createMissingHint', { name: displayName }) : decoration?.tooltip}
      onPointerDown={onPointerDown}
      onKeyDown={(event) => {
        // Tree container owns navigation; row handles activate when it receives focus.
        if (event.key === 'Enter') {
          event.preventDefault()
          if (missing) createMissing()
          else onActivate()
          return
        }
        if (event.key === 'F2' && caps.canRename) {
          event.preventDefault()
          onStartRename(node.path)
        }
      }}
      onClick={(event) => {
        if (suppressClickRef.current) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault()
          onToggleSelect(item, flatIndex)
          return
        }
        if (event.shiftKey) {
          event.preventDefault()
          onRangeSelect(item, flatIndex)
          return
        }
        onActivate()
      }}
      onDoubleClick={(event) => {
        // Prevent native word/label selection from double-click.
        event.preventDefault()
        window.getSelection()?.removeAllRanges()
        if (missing) {
          createMissing()
          return
        }
        if (isDir) return
        openConfirmed()
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        const alreadySelected = selectionHas(selection, node.path)
        if (!alreadySelected) onSelectExclusive(item, flatIndex)
        onContextMenu(
          {
            path: node.path,
            name: displayName,
            kind: item.kind,
            x: event.clientX,
            y: event.clientY,
            exists: node.exists,
          },
          alreadySelected
        )
      }}
    >
      <ExplorerIndentGuides depth={depth} enabled={indentGuides} indentPx={indentPx} />
      {isDir ? (
        <span className="text-muted-foreground inline-flex size-4 shrink-0 items-center justify-center">
          <ChevronDown
            className={cn('size-3 transition-transform', !open && '-rotate-90')}
            aria-hidden
          />
        </span>
      ) : depth === 0 ? (
        <span className="inline-block size-4 shrink-0" aria-hidden />
      ) : null}
      <span className="inline-flex size-4 shrink-0 items-center justify-center">
        <ExplorerFileIcon relativePath={node.id} kind={node.kind} />
      </span>
      {isRenaming ? (
        <ExplorerInlineNameInput
          initialName={node.name}
          ariaLabel="Rename"
          selectStem={!isDir}
          onCancel={onCancelInline}
          onSubmit={(next) => {
            onCancelInline()
            runCommand('4d.explorer.rename', node.path, next, node.kind)
          }}
        />
      ) : (
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            decorationClass && !isRevealed && !missing && decorationClass
          )}
        >
          {displayName}
        </span>
      )}
      {!isRenaming && decoration ? (
        decoration.propagated || !decoration.badge ? (
          <span
            className={cn(
              'ml-auto size-1.5 shrink-0 rounded-full bg-current opacity-90',
              decorationClass
            )}
            aria-hidden
          />
        ) : (
          <span
            className={cn(
              'ml-auto w-3 shrink-0 text-right font-mono text-[10px] leading-none',
              decorationClass
            )}
            title={decoration.tooltip}
          >
            {decoration.badge}
          </span>
        )
      ) : null}
    </div>
  )
}

async function fetchTreeFromHost(): Promise<ProjectTreeNode[]> {
  return new Promise((resolve) => {
    const requestId = crypto.randomUUID()
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { requestId: string; tree: ProjectTreeNode[] }
      if (detail.requestId !== requestId) return
      window.removeEventListener('ide-tree-response', handler)
      resolve(detail.tree)
    }
    window.addEventListener('ide-tree-response', handler)
    window.dispatchEvent(new CustomEvent('ide-tree-request', { detail: { requestId } }))
  })
}
