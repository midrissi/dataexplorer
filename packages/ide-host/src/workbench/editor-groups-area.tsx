import { createUri } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import {
  type EditorDragPayload,
  type EditorDropZone,
  endEditorDrag,
  getEditorDragData,
  isEditorDragShiftHeld,
  isIdeEditorDrag,
  peekEditorDrag,
  resolveEditorDropZone,
  subscribeEditorDragSession,
} from '../lib/editor-dnd'
import {
  type EditorLayoutNode,
  equalGroupSizes,
  MAX_EDITOR_GROUPS,
  splitGridTracks,
  updateBranchSizes,
} from '../lib/editor-groups'
import type { EditorAreaProps } from './editor-area'
import { EditorArea } from './editor-area'
import { ResizableHandle } from './resizable-handle'
import { TabBar } from './tab-bar'
import { useWorkbenchStore } from './workbench-store'

const TAB_BAR_HIT_PX = 36

export async function applyEditorDrop(
  payload: EditorDragPayload,
  groupId: string,
  zone: EditorDropZone
): Promise<void> {
  const store = useWorkbenchStore.getState()
  let targetGroupId = groupId

  if (zone !== 'center') {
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

function computeTabDropIndex(groupEl: Element, clientX: number): number {
  const tabEls = [...groupEl.querySelectorAll<HTMLElement>('[data-editor-tab-path]')]
  for (let i = 0; i < tabEls.length; i++) {
    const rect = tabEls[i]?.getBoundingClientRect()
    if (clientX < rect.left + rect.width / 2) return i
  }
  return tabEls.length
}

/** VS Code–style drop indicator: full group, or half edge. */
function GroupDropOverlay({ zone }: { zone: EditorDropZone | null }) {
  if (!zone) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-40">
      <div
        className={cn(
          'absolute bg-primary/25 ring-2 ring-primary ring-inset transition-all duration-75',
          zone === 'center' && 'inset-0',
          zone === 'left' && 'top-0 bottom-0 left-0 w-1/2',
          zone === 'right' && 'top-0 right-0 bottom-0 w-1/2',
          zone === 'top' && 'top-0 right-0 left-0 h-1/2',
          zone === 'bottom' && 'right-0 bottom-0 left-0 h-1/2'
        )}
      />
    </div>
  )
}

function resolveZoneAtPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  canSplit: boolean,
  forceCenter: boolean
): EditorDropZone {
  const overTabs = clientY < rect.top + TAB_BAR_HIT_PX
  if (overTabs) return 'center'
  return resolveEditorDropZone(clientX, clientY, rect, canSplit, { forceCenter })
}

function finishPointerDrop(clientX: number, clientY: number): void {
  const payload = peekEditorDrag()
  if (!payload) return

  const hit = document.elementFromPoint(clientX, clientY)
  const groupEl = hit?.closest<HTMLElement>('[data-editor-group-id]')
  const groupId = groupEl?.dataset.editorGroupId
  if (!groupEl || !groupId) {
    endEditorDrag()
    return
  }

  const rect = groupEl.getBoundingClientRect()
  const overTabs = clientY < rect.top + TAB_BAR_HIT_PX
  const store = useWorkbenchStore.getState()
  const canSplit = store.editorGroups.length < MAX_EDITOR_GROUPS
  const forceCenter = isEditorDragShiftHeld()

  if (overTabs && payload.sourceGroupId === groupId && !forceCenter) {
    const group = store.editorGroups.find((g) => g.id === groupId)
    const fromIndex = group?.tabs.findIndex((tab) => tab.uri.path === payload.path) ?? -1
    const toIndex = computeTabDropIndex(groupEl, clientX)
    if (fromIndex >= 0 && fromIndex !== toIndex && group) {
      const fromTab = group.tabs[fromIndex]
      const targetTab = group.tabs[toIndex] ?? group.tabs[group.tabs.length - 1]
      if (!(fromTab && targetTab && fromTab.isPinned !== targetTab.isPinned)) {
        store.moveTab(fromIndex, toIndex, { groupId })
      }
    } else if (fromIndex >= 0) {
      store.setActiveTab(createUri(payload.path), { groupId })
    }
    endEditorDrag()
    return
  }

  const zone = resolveZoneAtPoint(clientX, clientY, rect, canSplit, forceCenter)
  void applyEditorDrop(payload, groupId, zone).finally(() => endEditorDrag())
}

function EditorGroupPane({
  groupId,
  dropZone,
  onDropZoneChange,
  onClearDropZone,
  props,
}: {
  groupId: string
  dropZone: EditorDropZone | null
  onDropZoneChange: (groupId: string, zone: EditorDropZone) => void
  onClearDropZone: (groupId: string) => void
  props: EditorAreaProps
}) {
  const setActiveGroup = useWorkbenchStore((s) => s.setActiveGroup)
  const canSplit = useWorkbenchStore((s) => s.editorGroups.length < MAX_EDITOR_GROUPS)

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: editor group drop target + click-to-activate
    <div
      data-editor-group-id={groupId}
      className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      onMouseDown={() => setActiveGroup(groupId)}
      onDragEnter={(event) => {
        if (!isIdeEditorDrag(event.dataTransfer)) return
        event.preventDefault()
      }}
      onDragOver={(event) => {
        if (!isIdeEditorDrag(event.dataTransfer)) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = peekEditorDrag()?.sourceGroupId ? 'move' : 'copy'
        const rect = event.currentTarget.getBoundingClientRect()
        const zone = resolveZoneAtPoint(
          event.clientX,
          event.clientY,
          rect,
          canSplit,
          event.shiftKey || isEditorDragShiftHeld()
        )
        onDropZoneChange(groupId, zone)
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        onClearDropZone(groupId)
      }}
      onDrop={(event) => {
        if (!isIdeEditorDrag(event.dataTransfer)) return
        event.preventDefault()
        event.stopPropagation()
        const payload = getEditorDragData(event.dataTransfer)
        const rect = event.currentTarget.getBoundingClientRect()
        const zone =
          dropZone ??
          resolveZoneAtPoint(
            event.clientX,
            event.clientY,
            rect,
            canSplit,
            event.shiftKey || isEditorDragShiftHeld()
          )
        onClearDropZone(groupId)
        if (!payload) {
          endEditorDrag()
          return
        }
        // Tab pointer-drags finish via window pointerup.
        if (payload.sourceGroupId && peekEditorDrag()?.sourceGroupId) return
        void applyEditorDrop(payload, groupId, zone).finally(() => endEditorDrag())
      }}
    >
      <GroupDropOverlay zone={dropZone} />
      <TabBar groupId={groupId} getDocument={props.getDocument} />
      <div data-editor-pane className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <EditorArea groupId={groupId} {...props} />
      </div>
    </div>
  )
}

function LayoutBranch({
  node,
  dropZones,
  onDropZoneChange,
  onClearDropZone,
  props,
}: {
  node: Extract<EditorLayoutNode, { type: 'branch' }>
  dropZones: Record<string, EditorDropZone | null>
  onDropZoneChange: (groupId: string, zone: EditorDropZone) => void
  onClearDropZone: (groupId: string) => void
  props: EditorAreaProps
}) {
  const adjustEditorGroupSize = useWorkbenchStore((s) => s.adjustEditorGroupSize)
  const containerRef = useRef<HTMLDivElement>(null)
  const isRow = node.direction === 'horizontal'
  const tracks = splitGridTracks(node.sizes)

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
        <Fragment key={child.type === 'leaf' ? child.groupId : child.id}>
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
            <LayoutNodeView
              node={child}
              dropZones={dropZones}
              onDropZoneChange={onDropZoneChange}
              onClearDropZone={onClearDropZone}
              props={props}
            />
          </div>
          {index < node.children.length - 1 ? (
            <ResizableHandle
              axis={isRow ? 'horizontal' : 'vertical'}
              className="h-full w-full"
              ariaLabel="Resize editor group"
              onResize={(delta) => {
                const size = isRow
                  ? (containerRef.current?.clientWidth ?? 0)
                  : (containerRef.current?.clientHeight ?? 0)
                adjustEditorGroupSize(node.id, index, delta, size)
              }}
              onDoubleClick={() => {
                useWorkbenchStore.setState({
                  editorLayout: updateBranchSizes(
                    useWorkbenchStore.getState().editorLayout,
                    node.id,
                    equalGroupSizes(node.children.length)
                  ),
                })
              }}
            />
          ) : null}
        </Fragment>
      ))}
    </div>
  )
}

function LayoutNodeView({
  node,
  dropZones,
  onDropZoneChange,
  onClearDropZone,
  props,
}: {
  node: EditorLayoutNode
  dropZones: Record<string, EditorDropZone | null>
  onDropZoneChange: (groupId: string, zone: EditorDropZone) => void
  onClearDropZone: (groupId: string) => void
  props: EditorAreaProps
}) {
  if (node.type === 'leaf') {
    return (
      <EditorGroupPane
        groupId={node.groupId}
        dropZone={dropZones[node.groupId] ?? null}
        onDropZoneChange={onDropZoneChange}
        onClearDropZone={onClearDropZone}
        props={props}
      />
    )
  }
  return (
    <LayoutBranch
      node={node}
      dropZones={dropZones}
      onDropZoneChange={onDropZoneChange}
      onClearDropZone={onClearDropZone}
      props={props}
    />
  )
}

export function EditorGroupsArea(props: EditorAreaProps) {
  const editorLayout = useWorkbenchStore((s) => s.editorLayout)
  const canSplit = useWorkbenchStore((s) => s.editorGroups.length < MAX_EDITOR_GROUPS)
  const groupRefsTick = useRef(0)
  const [dropZones, setDropZones] = useState<Record<string, EditorDropZone | null>>({})
  const [, setSessionTick] = useState(0)

  const clearDropZones = useCallback(() => setDropZones({}), [])
  const onDropZoneChange = useCallback((groupId: string, zone: EditorDropZone) => {
    setDropZones((prev) => (prev[groupId] === zone ? prev : { [groupId]: zone }))
  }, [])
  const onClearDropZone = useCallback((groupId: string) => {
    setDropZones((prev) => {
      if (!(groupId in prev)) return prev
      const next = { ...prev }
      delete next[groupId]
      return next
    })
  }, [])

  useEffect(() => subscribeEditorDragSession(() => setSessionTick((n) => n + 1)), [])

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const payload = peekEditorDrag()
      if (!payload) return
      // Explorer folder targets own the pointer while over the tree.
      if (
        !payload.sourceGroupId &&
        document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-explorer-abs-path]')
      ) {
        clearDropZones()
        return
      }
      const next: Record<string, EditorDropZone> = {}
      const nodes = document.querySelectorAll<HTMLElement>('[data-editor-group-id]')
      for (const el of nodes) {
        const id = el.dataset.editorGroupId
        if (!id) continue
        const rect = el.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        ) {
          continue
        }
        next[id] = resolveZoneAtPoint(
          event.clientX,
          event.clientY,
          rect,
          canSplit,
          event.shiftKey || isEditorDragShiftHeld()
        )
      }
      setDropZones(next)
    }

    const onUp = (event: PointerEvent) => {
      const payload = peekEditorDrag()
      if (!payload) return
      // Explorer move finishes first when dropping on a folder (capture listener there).
      if (
        !payload.sourceGroupId &&
        document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest('[data-explorer-kind="directory"][data-explorer-abs-path]')
      ) {
        return
      }
      finishPointerDrop(event.clientX, event.clientY)
      clearDropZones()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
    }
  }, [canSplit, clearDropZones])

  void groupRefsTick

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: clears drop overlays when drag leaves the editor area
    <div
      className="flex min-h-0 min-w-0 flex-1 overflow-hidden"
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          clearDropZones()
        }
      }}
      onDrop={clearDropZones}
      onDragEnd={() => {
        clearDropZones()
        endEditorDrag()
      }}
    >
      <LayoutNodeView
        node={editorLayout}
        dropZones={dropZones}
        onDropZoneChange={onDropZoneChange}
        onClearDropZone={onClearDropZone}
        props={props}
      />
    </div>
  )
}
