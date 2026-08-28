import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import { ExplorerFileIcon, endEditorDrag, setEditorDragData, useWorkbenchStore } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

export function ExplorerView({ project }: ViewPaneProps) {
  const [tree, setTree] = useState<ProjectTreeNode[]>([])
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const clearExplorerReveal = useWorkbenchStore((state) => state.clearExplorerReveal)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!project) {
      setTree([])
      return
    }
    const refresh = () => {
      const event = new CustomEvent('ide-explorer-refresh')
      window.dispatchEvent(event)
    }
    refresh()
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

  if (!project) {
    return <div className="p-3 text-muted-foreground text-xs">No project open</div>
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-border border-b px-3 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {project.name}
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto p-1">
        {tree.map((node) => (
          <TreeNode key={node.id} node={node} depth={0} />
        ))}
      </div>
    </div>
  )
}

function TreeNode({ node, depth }: { node: ProjectTreeNode; depth: number }) {
  const expandedPaths = useWorkbenchStore((state) => state.explorerExpandedPaths)
  const revealedPath = useWorkbenchStore((state) => state.explorerRevealedPath)
  const setExplorerPathExpanded = useWorkbenchStore((state) => state.setExplorerPathExpanded)
  const isDir = node.kind === 'directory'
  const open = isDir && expandedPaths.includes(node.id)
  const isRevealed = revealedPath === node.id

  const openFile = useCallback(() => {
    if (isDir) {
      setExplorerPathExpanded(node.id, !open)
      return
    }
    void window.dispatchEvent(
      new CustomEvent('ide-command', { detail: { id: '4d.explorer.openFile', args: [node.path] } })
    )
  }, [isDir, node.id, node.path, open, setExplorerPathExpanded])

  const onDragStart = useCallback(
    (event: React.DragEvent) => {
      if (isDir) {
        event.preventDefault()
        return
      }
      setEditorDragData(event.dataTransfer, { path: node.path })
    },
    [isDir, node.path]
  )

  const onDragEnd = useCallback(() => {
    endEditorDrag()
  }, [])

  return (
    <div>
      <button
        type="button"
        data-explorer-path={node.id}
        draggable={!isDir}
        className={cn(
          'flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs hover:bg-muted',
          !isDir && 'cursor-grab active:cursor-grabbing',
          isRevealed && 'bg-accent text-accent-foreground ring-1 ring-primary/40'
        )}
        style={{ paddingLeft: depth * 12 + 4 }}
        onClick={openFile}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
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
        <span className="truncate">{node.name}</span>
      </button>
      {isDir && open
        ? node.children?.map((child) => <TreeNode key={child.id} node={child} depth={depth + 1} />)
        : null}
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
