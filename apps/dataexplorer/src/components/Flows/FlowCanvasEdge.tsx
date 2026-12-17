import { cn } from '@4d/ui'
import { BaseEdge, EdgeLabelRenderer, type EdgeProps, useReactFlow } from '@xyflow/react'
import { Plus } from 'lucide-react'
import {
  type DragEvent,
  type MouseEvent,
  memo,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from '~/i18n'
import {
  decodeFlowNodeDragType,
  FLOW_NODE_DND_MIME,
  FLOW_PALETTE_DROP_EVENT,
  type FlowPaletteDropDetail,
  markFlowNodeDragDropped,
  peekFlowNodeDragType,
  subscribeFlowNodeDrag,
} from '~/lib/flows/create-node'
import {
  peekNodeMoveInsertActive,
  peekPaletteInsertHover,
  subscribePaletteInsertHover,
} from '~/lib/flows/palette-insert-hover'
import { useFlowCanvasEdgeHover, useIsFlowCanvasEdgeHovered } from './FlowCanvasEdgeHover'
import { flowEdgeMidpointMode } from './flow-edge-midpoint'
import { getFlowEdgePath } from './flow-edge-path'

function usePaletteDragging(): boolean {
  return useSyncExternalStore(
    subscribeFlowNodeDrag,
    () => Boolean(peekFlowNodeDragType()),
    () => false
  )
}

function usePaletteInsertHover(edgeId: string): { clientX: number; clientY: number } | null {
  return useSyncExternalStore(
    subscribePaletteInsertHover,
    () => {
      const hover = peekPaletteInsertHover()
      return hover?.edgeId === edgeId ? hover : null
    },
    () => null
  )
}

function useNodeMoveInsertActive(): boolean {
  return useSyncExternalStore(subscribePaletteInsertHover, peekNodeMoveInsertActive, () => false)
}

function FlowCanvasEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  selected,
  interactionWidth,
}: EdgeProps) {
  const { t } = useTranslation()
  const { deleteElements, screenToFlowPosition } = useReactFlow()
  const { setHoveredEdgeId, cancelClearHoveredEdgeId, clearHoveredEdgeIdSoon } =
    useFlowCanvasEdgeHover()
  const hovered = useIsFlowCanvasEdgeHovered(id)
  const paletteDragging = usePaletteDragging()
  const nodeMoveInsert = useNodeMoveInsertActive()
  const insertDragging = paletteDragging || nodeMoveInsert
  const insertHover = usePaletteInsertHover(id)
  const [dropReady, setDropReady] = useState(false)
  const [edgePath, labelX, labelY] = getFlowEdgePath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  })
  const insertTargeted = dropReady || Boolean(insertHover)
  const highlighted = Boolean(selected || hovered || insertDragging || insertTargeted)
  const insertHot = insertTargeted
  const midpointMode = flowEdgeMidpointMode({
    hovered,
    paletteDragging: insertDragging,
    dropReady,
    insertTargeted,
  })
  const plusPos = insertHover
    ? screenToFlowPosition({ x: insertHover.clientX, y: insertHover.clientY })
    : { x: labelX, y: labelY }

  const edgeStyle = highlighted
    ? {
        ...style,
        stroke: 'var(--primary)',
        strokeWidth: selected || insertHot ? 2.5 : 2.15,
        opacity: 1,
      }
    : style

  const acceptPaletteDrag = useCallback((event: DragEvent) => {
    const types = Array.from(event.dataTransfer.types)
    const isPaletteDrag =
      Boolean(peekFlowNodeDragType()) ||
      types.includes(FLOW_NODE_DND_MIME) ||
      types.includes('text/plain') ||
      types.includes('Text')
    if (!isPaletteDrag) return false
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
    return true
  }, [])

  const dispatchEdgeInsert = useCallback(
    (type: string, clientX: number, clientY: number) => {
      const canvas = globalThis.document.querySelector('.flow-canvas')
      canvas?.dispatchEvent(
        new CustomEvent<FlowPaletteDropDetail>(FLOW_PALETTE_DROP_EVENT, {
          detail: { type, clientX, clientY, edgeId: id },
          bubbles: true,
        })
      )
    },
    [id]
  )

  const handleDelete = useCallback(
    (event: MouseEvent<SVGGElement>) => {
      event.preventDefault()
      event.stopPropagation()
      void deleteElements({ edges: [{ id }] })
    },
    [deleteElements, id]
  )

  return (
    <>
      {highlighted ? (
        <path
          d={edgePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={insertHot ? 11 : 9}
          strokeOpacity={insertHot ? 0.28 : 0.16}
          className="pointer-events-none"
        />
      ) : null}
      <BaseEdge
        id={id}
        path={edgePath}
        style={edgeStyle}
        markerEnd={markerEnd}
        interactionWidth={interactionWidth}
      />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: SVG stroke hit target for palette / Shift-drop insert */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={insertDragging ? 48 : 0}
        data-flow-edge-insert={id}
        className="nopan nodrag"
        style={{ pointerEvents: insertDragging ? 'stroke' : 'none' }}
        onDragEnter={(e) => {
          if (!acceptPaletteDrag(e)) return
          setDropReady(true)
          cancelClearHoveredEdgeId()
          setHoveredEdgeId(id)
        }}
        onDragOver={(e) => {
          if (!acceptPaletteDrag(e)) return
          setDropReady(true)
        }}
        onDragLeave={() => setDropReady(false)}
        onDrop={(e) => {
          const raw = decodeFlowNodeDragType(e.dataTransfer)
          if (!raw) return
          e.preventDefault()
          e.stopPropagation()
          setDropReady(false)
          markFlowNodeDragDropped()
          dispatchEdgeInsert(raw, e.clientX, e.clientY)
        }}
      />
      {midpointMode === 'delete' ? (
        <>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: SVG hit target; HTML <button> stacks under the selected edge in WKWebView */}
          <g
            className="flow-edge-delete nopan nodrag"
            transform={`translate(${labelX}, ${labelY})`}
            style={{ pointerEvents: 'all' }}
            onClick={handleDelete}
            onPointerDown={(event) => event.stopPropagation()}
            onMouseEnter={() => {
              cancelClearHoveredEdgeId()
              setHoveredEdgeId(id)
            }}
            onMouseLeave={() => clearHoveredEdgeIdSoon()}
          >
            <title>{t('flows.deleteEdge')}</title>
            <circle
              className="flow-edge-delete-bg"
              r={14}
              style={{ fill: 'var(--background)', stroke: 'var(--destructive)' }}
            />
            <path
              className="flow-edge-delete-x"
              d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5"
              fill="none"
              strokeLinecap="round"
              style={{ stroke: 'var(--destructive)' }}
            />
          </g>
        </>
      ) : null}
      {midpointMode === 'insert' ? (
        <EdgeLabelRenderer>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: keeps hover while moving from edge path onto the insert control */}
          <div
            className="nodrag nopan"
            data-flow-edge-insert={id}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${plusPos.x}px,${plusPos.y}px)`,
              pointerEvents: 'all',
            }}
            onMouseEnter={() => {
              cancelClearHoveredEdgeId()
              setHoveredEdgeId(id)
            }}
            onMouseLeave={() => {
              setDropReady(false)
              clearHoveredEdgeIdSoon()
            }}
            onDragEnter={(e) => {
              if (!acceptPaletteDrag(e)) return
              setDropReady(true)
              cancelClearHoveredEdgeId()
              setHoveredEdgeId(id)
            }}
            onDragOver={(e) => {
              if (!acceptPaletteDrag(e)) return
              setDropReady(true)
            }}
            onDragLeave={() => setDropReady(false)}
            onDrop={(e) => {
              const raw = decodeFlowNodeDragType(e.dataTransfer)
              if (!raw) return
              e.preventDefault()
              e.stopPropagation()
              setDropReady(false)
              markFlowNodeDragDropped()
              dispatchEdgeInsert(raw, e.clientX, e.clientY)
            }}
          >
            <div
              role="img"
              aria-label={t('flows.insertOnEdge')}
              title={t('flows.insertOnEdgeHint')}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full border shadow-sm',
                'transition-[opacity,transform,background-color,border-color,color,box-shadow] duration-150 ease-out',
                insertHot
                  ? 'border-primary bg-primary text-primary-foreground scale-110 shadow-md'
                  : 'border-primary/70 bg-background text-primary'
              )}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden />
            </div>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}

export const FlowCanvasEdge = memo(FlowCanvasEdgeComponent)
