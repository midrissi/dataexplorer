import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import {
  ExplorerFileIcon,
  endEditorDrag,
  fileDecorationColorClass,
  setEditorDragData,
  useFileDecoration,
  useIdeTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import { cn, useConfirm } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { canCreateUnder, explorerTreeRoot, getExplorerCapabilities } from './explorer-capabilities'
import { ExplorerContextMenu, type ExplorerContextTarget } from './explorer-context-menu'
import { type ExplorerCreateKind, ExplorerCreateRow } from './explorer-create-row'
import { ExplorerInlineNameInput } from './explorer-inline-rename'
import { baseName, joinPath, parentPath } from './explorer-templates'
import { ExplorerToolbar } from './explorer-toolbar'
import {
  type ExplorerFlatRow,
  findExplorerFlatRowIndex,
  flattenVisibleExplorerRows,
} from './flatten-explorer-rows'

type ExplorerSelection = { path: string; kind: 'file' | 'directory' }

type InlineEdit =
  | { type: 'rename'; path: string }
  | { type: 'create'; parentPath: string; kind: ExplorerCreateKind }

const ROW_HEIGHT_PX = 24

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
  selection: ExplorerSelection | null,
  projectDir: string,
  override?: string
): string {
  if (override) return override
  if (!selection) return projectDir
  if (selection.kind === 'directory') return selection.path
  return parentPath(selection.path)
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

export function ExplorerView({ project }: ViewPaneProps) {
  const { t } = useIdeTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const [tree, setTree] = useState<ProjectTreeNode[]>([])
  const [contextTarget, setContextTarget] = useState<ExplorerContextTarget | null>(null)
  const [selection, setSelection] = useState<ExplorerSelection | null>(null)
  const [inlineEdit, setInlineEdit] = useState<InlineEdit | null>(null)
  const pendingCreateRef = useRef<Extract<InlineEdit, { type: 'create' }> | null>(null)
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const clearExplorerReveal = useWorkbenchStore((state) => state.clearExplorerReveal)
  const expandedPaths = useWorkbenchStore((state) => state.explorerExpandedPaths)
  const sourcesPath = useWorkbenchStore((state) => state.project?.sourcesPath ?? null)
  const treeRoot = project ? explorerTreeRoot(project) : null
  const scrollRef = useRef<HTMLDivElement>(null)

  const selectNode = useCallback((next: ExplorerSelection) => {
    setSelection(next)
    scrollRef.current?.focus({ preventScroll: true })
  }, [])

  const requestDeleteSelection = useCallback(async () => {
    if (!project || !selection || inlineEdit) return
    const caps = getExplorerCapabilities({
      path: selection.path,
      kind: selection.kind,
      projectDir: project.projectDir,
      sourcesPath,
    })
    if (!caps.canDelete) return
    const name =
      selection.path === explorerTreeRoot(project) ? project.name : baseName(selection.path)
    const ok = await confirm({
      title: t('explorer.deleteConfirmTitle'),
      description: t('explorer.deleteConfirmDescription', { name }),
      confirmText: t('explorer.delete'),
      cancelText: t('explorer.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    runCommand('4d.explorer.delete', selection.path, true, selection.kind)
    setSelection(null)
  }, [confirm, inlineEdit, project, selection, sourcesPath, t])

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
    setSelection({ path: pending.parentPath, kind: 'directory' })
    setInlineEdit(pending)
  }, [tree, project, treeRoot])

  const beginInlineCreate = useCallback(
    (draft: Extract<InlineEdit, { type: 'create' }>) => {
      if (!project || !treeRoot) return
      expandFolder(treeRoot, draft.parentPath)
      selectNode({ path: draft.parentPath, kind: 'directory' })
      setInlineEdit(draft)
    },
    [project, selectNode, treeRoot]
  )

  const startCreate = useCallback(
    (kind: ExplorerCreateKind, parentOverride?: string) => {
      if (!project || !treeRoot) return
      let parent = resolveCreateParent(selection, treeRoot, parentOverride)
      if (kind === 'method' || kind === 'class') {
        if (!sourcesPath) return
        parent = joinPath(sourcesPath, kind === 'method' ? 'Methods' : 'Classes')
        const draft = { type: 'create' as const, parentPath: parent, kind }
        if (!pathInTree(tree, parent)) {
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
    const selected = selection ?? { path: treeRoot, kind: 'directory' as const }
    return getExplorerCapabilities({
      path: selected.path,
      kind: selected.kind,
      projectDir: project.projectDir,
      sourcesPath: sourcesPath,
    }).canCreate
  }, [project, selection, sourcesPath, treeRoot])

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

  const rowVirtualizer = useVirtualizer({
    count: flatRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT_PX,
    overscan: 16,
    getItemKey: (index) => flatRows[index]?.key ?? index,
  })

  useEffect(() => {
    if (!revealedPath || flatRows.length === 0) return
    const index = findExplorerFlatRowIndex(flatRows, revealedPath)
    if (index < 0) return
    const timer = window.setTimeout(() => clearExplorerReveal(), 2500)
    rowVirtualizer.scrollToIndex(index, { align: 'auto' })
    return () => window.clearTimeout(timer)
  }, [revealedPath, flatRows, clearExplorerReveal, rowVirtualizer])

  if (!project || !treeRoot) {
    return <div className="p-3 text-muted-foreground text-xs">{t('explorer.noProject')}</div>
  }

  const virtualRows = rowVirtualizer.getVirtualItems()

  return (
    <div className="flex h-full flex-col">
      <ConfirmDialog />
      <div className="border-border border-b px-3 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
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
      <div
        ref={scrollRef}
        tabIndex={0}
        role="tree"
        aria-label={project.name}
        className="min-h-0 flex-1 overflow-auto p-1 outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
          selectNode({ path: treeRoot, kind: 'directory' })
        }}
        onContextMenu={(event) => {
          if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
          event.preventDefault()
          selectNode({ path: treeRoot, kind: 'directory' })
          setContextTarget({
            path: treeRoot,
            name: project.name,
            kind: 'directory',
            x: event.clientX,
            y: event.clientY,
          })
        }}
        onKeyDown={(event) => {
          if (inlineEdit) return
          const target = event.target as HTMLElement | null
          if (target?.closest('input, textarea, [contenteditable="true"]')) return
          if (event.key === 'F2' && selection && !inlineEdit) {
            event.preventDefault()
            const caps = getExplorerCapabilities({
              path: selection.path,
              kind: selection.kind,
              projectDir: project.projectDir,
              sourcesPath,
            })
            if (caps.canRename) setInlineEdit({ type: 'rename', path: selection.path })
            return
          }
          if (event.key === 'Enter' && selection) {
            event.preventDefault()
            if (selection.kind === 'file') {
              runCommand('4d.explorer.openFile', selection.path)
              return
            }
            const relative = projectRelative(treeRoot, selection.path)
            if (!relative) return
            const expanded = expandedPaths.includes(relative)
            useWorkbenchStore.getState().setExplorerPathExpanded(relative, !expanded)
            return
          }
          if (event.key !== 'Delete' && event.key !== 'Backspace') return
          if (event.metaKey || event.ctrlKey || event.altKey) return
          event.preventDefault()
          event.stopPropagation()
          void requestDeleteSelection()
        }}
      >
        <div className="relative w-full" style={{ height: rowVirtualizer.getTotalSize() }}>
          {virtualRows.map((virtualRow) => {
            const row = flatRows[virtualRow.index]
            if (!row) return null
            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={rowVirtualizer.measureElement}
                className="absolute top-0 right-0 left-0"
                style={{ transform: `translateY(${virtualRow.start}px)` }}
              >
                <ExplorerFlatRowView
                  row={row}
                  projectDir={project.projectDir}
                  sourcesPath={sourcesPath}
                  selection={selection}
                  inlineEdit={inlineEdit}
                  onSelect={selectNode}
                  onContextMenu={setContextTarget}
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
  projectDir,
  sourcesPath,
  selection,
  inlineEdit,
  onSelect,
  onContextMenu,
  onStartRename,
  onCancelInline,
  onSubmitCreate,
  createAriaLabel,
}: {
  row: ExplorerFlatRow
  projectDir: string
  sourcesPath: string | null
  selection: ExplorerSelection | null
  inlineEdit: InlineEdit | null
  onSelect: (next: ExplorerSelection) => void
  onContextMenu: (target: ExplorerContextTarget) => void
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
      projectDir={projectDir}
      sourcesPath={sourcesPath}
      selection={selection}
      inlineEdit={inlineEdit}
      onSelect={onSelect}
      onContextMenu={onContextMenu}
      onStartRename={onStartRename}
      onCancelInline={onCancelInline}
    />
  )
}

function ExplorerTreeRow({
  node,
  depth,
  projectDir,
  sourcesPath,
  selection,
  inlineEdit,
  onSelect,
  onContextMenu,
  onStartRename,
  onCancelInline,
}: {
  node: ProjectTreeNode
  depth: number
  projectDir: string
  sourcesPath: string | null
  selection: ExplorerSelection | null
  inlineEdit: InlineEdit | null
  onSelect: (next: ExplorerSelection) => void
  onContextMenu: (target: ExplorerContextTarget) => void
  onStartRename: (path: string) => void
  onCancelInline: () => void
}) {
  const expandedPaths = useWorkbenchStore((state) => state.explorerExpandedPaths)
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const setExplorerPathExpanded = useWorkbenchStore((state) => state.setExplorerPathExpanded)
  const isDir = node.kind === 'directory'
  const createHere = inlineEdit?.type === 'create' && inlineEdit.parentPath === node.path
  const expanded = isDir && expandedPaths.includes(node.id)
  const open = Boolean(expanded || createHere)
  const isRevealed = revealedPath === node.id
  const isSelected = selection?.path === node.path
  const isRenaming = inlineEdit?.type === 'rename' && inlineEdit.path === node.path
  const caps = getExplorerCapabilities({
    path: node.path,
    kind: node.kind,
    projectDir,
    sourcesPath,
  })
  const [dropActive, setDropActive] = useState(false)
  const decoration = useFileDecoration(node.id, node.kind)
  const decorationClass = fileDecorationColorClass(decoration)

  const onActivate = useCallback(() => {
    onSelect({ path: node.path, kind: node.kind })
    if (isDir) {
      setExplorerPathExpanded(node.id, !expanded)
      return
    }
    runCommand('4d.explorer.openFile', node.path)
  }, [expanded, isDir, node.id, node.kind, node.path, onSelect, setExplorerPathExpanded])

  const onDragStart = useCallback(
    (event: React.DragEvent) => {
      setEditorDragData(event.dataTransfer, { path: node.path })
      event.dataTransfer.effectAllowed = 'copyMove'
      event.dataTransfer.setData('application/x-4d-explorer-path', node.path)
    },
    [node.path]
  )

  const onDragEnd = useCallback(() => {
    endEditorDrag()
  }, [])

  return (
    <button
      type="button"
      data-explorer-path={node.id}
      draggable={!isRenaming}
      className={cn(
        'flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs hover:bg-muted',
        !isRenaming && 'cursor-grab active:cursor-grabbing',
        isSelected && !isRevealed && 'bg-muted',
        isRevealed && 'bg-accent text-accent-foreground ring-1 ring-primary/40',
        dropActive && 'bg-primary/10 ring-1 ring-primary/50'
      )}
      style={{ paddingLeft: depth * 12 + 4 }}
      title={decoration?.tooltip}
      onClick={onActivate}
      onDoubleClick={() => {
        if (!isDir && caps.canRename) onStartRename(node.path)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onActivate()
          return
        }
        if (event.key === 'F2' && caps.canRename) {
          event.preventDefault()
          onStartRename(node.path)
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onSelect({ path: node.path, kind: node.kind })
        onContextMenu({
          path: node.path,
          name: node.name,
          kind: node.kind,
          x: event.clientX,
          y: event.clientY,
        })
      }}
      onDragStart={isRenaming ? undefined : onDragStart}
      onDragEnd={isRenaming ? undefined : onDragEnd}
      onDragOver={
        isDir
          ? (event) => {
              if (!event.dataTransfer.types.includes('application/x-4d-explorer-path')) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setDropActive(true)
            }
          : undefined
      }
      onDragLeave={
        isDir
          ? () => {
              setDropActive(false)
            }
          : undefined
      }
      onDrop={
        isDir
          ? (event) => {
              event.preventDefault()
              setDropActive(false)
              const from =
                event.dataTransfer.getData('application/x-4d-explorer-path') ||
                event.dataTransfer.getData('text/plain')
              if (!from || from === node.path || node.path.startsWith(`${from}/`)) return
              runCommand('4d.explorer.move', from, node.path)
            }
          : undefined
      }
    >
      {isDir ? (
        open ? (
          <ChevronDown className="size-3 shrink-0" />
        ) : (
          <ChevronRight className="size-3 shrink-0" />
        )
      ) : (
        <span className="inline-block size-3 shrink-0" />
      )}
      <ExplorerFileIcon relativePath={node.id} kind={node.kind} />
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
            decorationClass && !isRevealed && decorationClass
          )}
        >
          {node.name}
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
    </button>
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
