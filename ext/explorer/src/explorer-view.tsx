import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import {
  ExplorerFileIcon,
  endEditorDrag,
  setEditorDragData,
  useIdeTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import { cn } from '@4d/ui'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { canCreateUnder, getExplorerCapabilities } from './explorer-capabilities'
import { ExplorerContextMenu, type ExplorerContextTarget } from './explorer-context-menu'
import { type ExplorerCreateKind, ExplorerCreateRow } from './explorer-create-row'
import { ExplorerInlineNameInput } from './explorer-inline-rename'
import { joinPath, parentPath } from './explorer-templates'
import { ExplorerToolbar } from './explorer-toolbar'

type ExplorerSelection = { path: string; kind: 'file' | 'directory' }

type InlineEdit =
  | { type: 'rename'; path: string }
  | { type: 'create'; parentPath: string; kind: ExplorerCreateKind }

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
  const [tree, setTree] = useState<ProjectTreeNode[]>([])
  const [contextTarget, setContextTarget] = useState<ExplorerContextTarget | null>(null)
  const [selection, setSelection] = useState<ExplorerSelection | null>(null)
  const [inlineEdit, setInlineEdit] = useState<InlineEdit | null>(null)
  const pendingCreateRef = useRef<Extract<InlineEdit, { type: 'create' }> | null>(null)
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const clearExplorerReveal = useWorkbenchStore((state) => state.clearExplorerReveal)
  const sourcesPath = useWorkbenchStore((state) => state.project?.sourcesPath ?? null)
  const scrollRef = useRef<HTMLDivElement>(null)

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
    if (!revealedPath || tree.length === 0) return
    const timer = window.setTimeout(() => clearExplorerReveal(), 2500)
    requestAnimationFrame(() => {
      const container = scrollRef.current
      const target = container?.querySelector(`[data-explorer-path="${CSS.escape(revealedPath)}"]`)
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    return () => window.clearTimeout(timer)
  }, [revealedPath, tree, clearExplorerReveal])

  useEffect(() => {
    const pending = pendingCreateRef.current
    if (!pending || !project || tree.length === 0) return
    if (pending.parentPath !== project.projectDir && !pathInTree(tree, pending.parentPath)) {
      return
    }
    pendingCreateRef.current = null
    expandFolder(project.projectDir, pending.parentPath)
    setSelection({ path: pending.parentPath, kind: 'directory' })
    setInlineEdit(pending)
  }, [tree, project])

  const beginInlineCreate = useCallback(
    (draft: Extract<InlineEdit, { type: 'create' }>) => {
      if (!project) return
      expandFolder(project.projectDir, draft.parentPath)
      setSelection({ path: draft.parentPath, kind: 'directory' })
      setInlineEdit(draft)
    },
    [project]
  )

  const startCreate = useCallback(
    (kind: ExplorerCreateKind, parentOverride?: string) => {
      if (!project) return
      let parent = resolveCreateParent(selection, project.projectDir, parentOverride)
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
    [project, selection, sourcesPath, tree, beginInlineCreate]
  )

  const toolbarCreate = useMemo(() => {
    if (!project) return [] as ExplorerCreateKind[]
    const selected = selection ?? { path: project.projectDir, kind: 'directory' as const }
    return getExplorerCapabilities({
      path: selected.path,
      kind: selected.kind,
      projectDir: project.projectDir,
      sourcesPath: sourcesPath,
    }).canCreate
  }, [project, selection, sourcesPath])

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

  if (!project) {
    return <div className="p-3 text-muted-foreground text-xs">{t('explorer.noProject')}</div>
  }

  const rootCreate =
    inlineEdit?.type === 'create' && inlineEdit.parentPath === project.projectDir
      ? inlineEdit
      : null

  return (
    <div className="flex h-full flex-col">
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
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: empty-area selects project root */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto p-1"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
          setSelection({ path: project.projectDir, kind: 'directory' })
        }}
        onContextMenu={(event) => {
          if ((event.target as HTMLElement).closest('[data-explorer-path]')) return
          event.preventDefault()
          setSelection({ path: project.projectDir, kind: 'directory' })
          setContextTarget({
            path: project.projectDir,
            name: project.name,
            kind: 'directory',
            x: event.clientX,
            y: event.clientY,
          })
        }}
      >
        {rootCreate ? (
          <ExplorerCreateRow
            depth={0}
            kind={rootCreate.kind}
            ariaLabel={t('explorer.newFile')}
            onSubmit={submitCreate}
            onCancel={cancelInline}
          />
        ) : null}
        {tree.map((node) => (
          <TreeNode
            key={node.id}
            node={node}
            depth={0}
            projectDir={project.projectDir}
            sourcesPath={sourcesPath}
            selection={selection}
            inlineEdit={inlineEdit}
            onSelect={setSelection}
            onContextMenu={setContextTarget}
            onStartRename={(path) => setInlineEdit({ type: 'rename', path })}
            onCancelInline={cancelInline}
            onSubmitCreate={submitCreate}
            createAriaLabel={t('explorer.newFile')}
          />
        ))}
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

function TreeNode({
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
  onSubmitCreate,
  createAriaLabel,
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
  onSubmitCreate: (name: string) => void
  createAriaLabel: string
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
    <div>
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
        onClick={onActivate}
        onDoubleClick={() => {
          if (!isDir && caps.canRename) onStartRename(node.path)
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
          <span className="truncate">{node.name}</span>
        )}
      </button>
      {isDir && open ? (
        <>
          {createHere && inlineEdit.type === 'create' ? (
            <ExplorerCreateRow
              depth={depth + 1}
              kind={inlineEdit.kind}
              ariaLabel={createAriaLabel}
              onSubmit={onSubmitCreate}
              onCancel={onCancelInline}
            />
          ) : null}
          {node.children?.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              projectDir={projectDir}
              sourcesPath={sourcesPath}
              selection={selection}
              inlineEdit={inlineEdit}
              onSelect={onSelect}
              onContextMenu={onContextMenu}
              onStartRename={onStartRename}
              onCancelInline={onCancelInline}
              onSubmitCreate={onSubmitCreate}
              createAriaLabel={createAriaLabel}
            />
          ))}
        </>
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
