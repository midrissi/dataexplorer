import { createUri } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import { Fragment, useCallback, useRef, useState } from 'react'
import {
  type EditorDragPayload,
  type EditorDropZone,
  getEditorDragData,
  isIdeEditorDrag,
  resolveEditorDropZone,
} from '../lib/editor-dnd'
import { equalGroupSizes, MAX_EDITOR_GROUPS } from '../lib/editor-groups'
import type { EditorAreaProps } from './editor-area'
import { EditorArea } from './editor-area'
import { ResizableHandle } from './resizable-handle'
import { TabBar } from './tab-bar'
import { useWorkbenchStore } from './workbench-store'

async function applyEditorDrop(
  payload: EditorDragPayload,
  groupId: string,
  zone: EditorDropZone
): Promise<void> {
  const store = useWorkbenchStore.getState()
  let targetGroupId = groupId

  if (zone === 'left' || zone === 'right') {
    if (store.editorGroups.length < MAX_EDITOR_GROUPS) {
      const newId = store.insertEditorGroup(groupId, zone)
      if (newId) targetGroupId = newId
    }
  }

  if (payload.sourceGroupId) {
    if (payload.sourceGroupId === targetGroupId) {
      store.setActiveTab(createUri(payload.path), { groupId: targetGroupId })
      return
    }
    store.moveTabToGroup(payload.path, payload.sourceGroupId, targetGroupId)
    return
  }

  await store.executeCommand('4d.explorer.openFile', payload.path, { groupId: targetGroupId })
}

function GroupDropOverlay({ zone }: { zone: EditorDropZone | null }) {
  if (!zone) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex">
      <div
        className={cn(
          'h-full transition-colors',
          zone === 'left' ? 'w-[22%] bg-primary/25 ring-2 ring-primary ring-inset' : 'w-[22%]'
        )}
      />
      <div
        className={cn(
          'h-full flex-1 transition-colors',
          zone === 'center' ? 'bg-primary/20 ring-2 ring-primary ring-inset' : ''
        )}
      />
      <div
        className={cn(
          'h-full transition-colors',
          zone === 'right' ? 'w-[22%] bg-primary/25 ring-2 ring-primary ring-inset' : 'w-[22%]'
        )}
      />
    </div>
  )
}

export function EditorGroupsArea(props: EditorAreaProps) {
  const editorGroups = useWorkbenchStore((s) => s.editorGroups)
  const activeGroupId = useWorkbenchStore((s) => s.activeGroupId)
  const editorGroupSizes = useWorkbenchStore((s) => s.editorGroupSizes)
  const setActiveGroup = useWorkbenchStore((s) => s.setActiveGroup)
  const adjustEditorGroupSize = useWorkbenchStore((s) => s.adjustEditorGroupSize)
  const containerRef = useRef<HTMLDivElement>(null)
  const [dropZones, setDropZones] = useState<Record<string, EditorDropZone | null>>({})

  const clearDropZones = useCallback(() => setDropZones({}), [])

  const canSplit = editorGroups.length < MAX_EDITOR_GROUPS

  return (
    <div
      ref={containerRef}
      className="flex min-h-0 min-w-0 flex-1 overflow-hidden"
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          clearDropZones()
        }
      }}
      onDrop={clearDropZones}
      onDragEnd={clearDropZones}
    >
      {editorGroups.map((group, index) => (
        <Fragment key={group.id}>
          <div
            className={cn(
              'relative flex min-h-0 min-w-0 flex-col overflow-hidden',
              activeGroupId === group.id ? 'ring-1 ring-primary/30 ring-inset' : ''
            )}
            style={{ flexGrow: editorGroupSizes[index] ?? 1, flexBasis: 0, flexShrink: 1 }}
            onMouseDown={() => setActiveGroup(group.id)}
            onDragEnter={(event) => {
              if (!isIdeEditorDrag(event.dataTransfer)) return
              event.preventDefault()
            }}
            onDragOver={(event) => {
              if (!isIdeEditorDrag(event.dataTransfer)) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
              const rect = event.currentTarget.getBoundingClientRect()
              // Tab strip: always open into this group (reorder handled by TabBar).
              const overTabs = event.clientY < rect.top + 32
              const zone = overTabs
                ? 'center'
                : resolveEditorDropZone(event.clientX, rect, canSplit)
              setDropZones((prev) => (prev[group.id] === zone ? prev : { [group.id]: zone }))
            }}
            onDragLeave={(event) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
              setDropZones((prev) => {
                if (!(group.id in prev)) return prev
                const next = { ...prev }
                delete next[group.id]
                return next
              })
            }}
            onDrop={(event) => {
              if (!isIdeEditorDrag(event.dataTransfer)) return
              event.preventDefault()
              event.stopPropagation()
              const payload = getEditorDragData(event.dataTransfer)
              const zone =
                dropZones[group.id] ??
                resolveEditorDropZone(
                  event.clientX,
                  event.currentTarget.getBoundingClientRect(),
                  canSplit
                )
              clearDropZones()
              if (!payload) return
              void applyEditorDrop(payload, group.id, zone)
            }}
          >
            <GroupDropOverlay zone={dropZones[group.id] ?? null} />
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
