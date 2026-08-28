import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import { ChevronDown, ChevronRight, File, Folder } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

export function ExplorerView({ project }: ViewPaneProps) {
  const [tree, setTree] = useState<ProjectTreeNode[]>([])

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

  if (!project) {
    return <div className="p-3 text-xs text-muted-foreground">No project open</div>
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {project.name}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-1">
        {tree.map((node) => (
          <TreeNode key={node.id} node={node} depth={0} />
        ))}
      </div>
    </div>
  )
}

function TreeNode({ node, depth }: { node: ProjectTreeNode; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const isDir = node.kind === 'directory'

  const openFile = useCallback(() => {
    if (isDir) {
      setOpen((v) => !v)
      return
    }
    void window.dispatchEvent(new CustomEvent('ide-command', { detail: { id: '4d.explorer.openFile', args: [node.path] } }))
  }, [isDir, node.path])

  return (
    <div>
      <button
        type="button"
        className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs hover:bg-muted"
        style={{ paddingLeft: depth * 12 + 4 }}
        onClick={openFile}
      >
        {isDir ? (
          open ? <ChevronDown className="size-3 shrink-0" /> : <ChevronRight className="size-3 shrink-0" />
        ) : (
          <span className="inline-block size-3 shrink-0" />
        )}
        {isDir ? <Folder className="size-3 shrink-0 text-primary" /> : <File className="size-3 shrink-0" />}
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
