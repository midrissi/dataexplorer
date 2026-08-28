import { cn } from '@4d/ui'
import { Fragment, useRef } from 'react'
import { equalGroupSizes } from '../lib/editor-groups'
import type { EditorAreaProps } from './editor-area'
import { EditorArea } from './editor-area'
import { ResizableHandle } from './resizable-handle'
import { TabBar } from './tab-bar'
import { useWorkbenchStore } from './workbench-store'

export function EditorGroupsArea(props: EditorAreaProps) {
  const editorGroups = useWorkbenchStore((s) => s.editorGroups)
  const activeGroupId = useWorkbenchStore((s) => s.activeGroupId)
  const editorGroupSizes = useWorkbenchStore((s) => s.editorGroupSizes)
  const setActiveGroup = useWorkbenchStore((s) => s.setActiveGroup)
  const adjustEditorGroupSize = useWorkbenchStore((s) => s.adjustEditorGroupSize)
  const containerRef = useRef<HTMLDivElement>(null)

  return (
    <div ref={containerRef} className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
      {editorGroups.map((group, index) => (
        <Fragment key={group.id}>
          <div
            className={cn(
              'flex min-h-0 min-w-0 flex-col overflow-hidden',
              activeGroupId === group.id ? 'ring-1 ring-primary/30 ring-inset' : ''
            )}
            style={{ flexGrow: editorGroupSizes[index] ?? 1, flexBasis: 0, flexShrink: 1 }}
            onMouseDown={() => setActiveGroup(group.id)}
          >
            <TabBar groupId={group.id} getDocument={props.getDocument} />
            <EditorArea groupId={group.id} {...props} />
          </div>
          {index < editorGroups.length - 1 ? (
            <ResizableHandle
              axis="horizontal"
              ariaLabel="Resize editor group"
              onResize={(delta) => {
                const width = containerRef.current?.clientWidth ?? 0
                adjustEditorGroupSize(index, delta, width)
              }}
              onDoubleClick={() => {
                const count = useWorkbenchStore.getState().editorGroups.length
                useWorkbenchStore.setState({ editorGroupSizes: equalGroupSizes(count) })
              }}
            />
          ) : null}
        </Fragment>
      ))}
    </div>
  )
}
