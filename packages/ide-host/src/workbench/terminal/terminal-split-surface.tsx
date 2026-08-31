import { cn } from '@4d/ui'
import { Fragment, useRef } from 'react'
import { ResizableHandle } from '../resizable-handle'
import { type TerminalLayoutNode, terminalGridTracks } from './terminal-layout'
import { useTerminalStore } from './terminal-store'
import { TerminalXtermPane } from './terminal-xterm-pane'

function LayoutBranch({ node }: { node: Extract<TerminalLayoutNode, { type: 'branch' }> }) {
  const adjustBranchSize = useTerminalStore((s) => s.adjustBranchSize)
  const containerRef = useRef<HTMLDivElement>(null)
  const isRow = node.direction === 'horizontal'
  const tracks = terminalGridTracks(node.sizes)

  return (
    <div
      ref={containerRef}
      className="min-h-0 min-w-0 flex-1 overflow-hidden"
      style={{
        display: 'grid',
        gridTemplateColumns: isRow ? tracks : 'minmax(0, 1fr)',
        gridTemplateRows: isRow ? 'minmax(0, 1fr)' : tracks,
      }}
    >
      {node.children.map((child, index) => (
        <Fragment key={child.type === 'leaf' ? child.sessionId : child.id}>
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
            <LayoutNodeView node={child} />
          </div>
          {index < node.children.length - 1 ? (
            <ResizableHandle
              axis={isRow ? 'horizontal' : 'vertical'}
              className="h-full w-full"
              ariaLabel="Resize terminal pane"
              onResize={(delta) => {
                const size = isRow
                  ? (containerRef.current?.clientWidth ?? 0)
                  : (containerRef.current?.clientHeight ?? 0)
                adjustBranchSize(node.id, index, delta, size)
              }}
              onDoubleClick={() => {
                useTerminalStore.getState().resetBranchSizes(node.id, node.children.length)
              }}
            />
          ) : null}
        </Fragment>
      ))}
    </div>
  )
}

function LayoutNodeView({ node }: { node: TerminalLayoutNode }) {
  const activeSessionId = useTerminalStore((s) => s.activeSessionId)
  if (node.type === 'leaf') {
    return (
      <TerminalXtermPane sessionId={node.sessionId} active={activeSessionId === node.sessionId} />
    )
  }
  return <LayoutBranch node={node} />
}

export function TerminalSplitSurface() {
  const groups = useTerminalStore((s) => s.groups)
  const activeGroupId = useTerminalStore((s) => s.activeGroupId)
  if (groups.length === 0) return null
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {groups.map((group) => {
        const isActive = group.id === activeGroupId
        return (
          <div
            key={group.id}
            inert={!isActive}
            aria-hidden={!isActive}
            className={cn(
              'absolute inset-0 flex flex-col overflow-hidden',
              isActive ? 'z-10' : 'pointer-events-none invisible z-0'
            )}
          >
            <LayoutNodeView node={group.layout} />
          </div>
        )
      })}
    </div>
  )
}
