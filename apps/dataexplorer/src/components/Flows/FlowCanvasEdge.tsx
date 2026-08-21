import { cn } from '@4d/ui'
import { BaseEdge, EdgeLabelRenderer, type EdgeProps, useReactFlow } from '@xyflow/react'
import { X } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from '~/i18n'
import { useFlowCanvasEdgeHover, useIsFlowCanvasEdgeHovered } from './FlowCanvasEdgeHover'
import { getFlowEdgePath } from './flow-edge-path'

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
}: EdgeProps) {
  const { t } = useTranslation()
  const { deleteElements } = useReactFlow()
  const { setHoveredEdgeId, cancelClearHoveredEdgeId, clearHoveredEdgeIdSoon } =
    useFlowCanvasEdgeHover()
  const hovered = useIsFlowCanvasEdgeHovered(id)
  const [edgePath, labelX, labelY] = getFlowEdgePath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  })
  const active = Boolean(selected || hovered)

  const edgeStyle = active
    ? {
        ...style,
        stroke: 'var(--primary)',
        strokeWidth: selected ? 2.5 : 2.15,
        opacity: 1,
      }
    : style

  return (
    <>
      {active ? (
        <path
          d={edgePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={9}
          strokeOpacity={0.16}
          className="pointer-events-none"
        />
      ) : null}
      <BaseEdge id={id} path={edgePath} style={edgeStyle} markerEnd={markerEnd} />
      {/* SVG disc lives in the elevated edge layer so the stroke cannot paint through the control. */}
      {active ? (
        <circle
          cx={labelX}
          cy={labelY}
          r={16}
          fill="var(--background)"
          className="pointer-events-none"
        />
      ) : null}
      {active ? (
        <EdgeLabelRenderer>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: keeps hover while moving from edge path onto the remove control */}
          <div
            className="nodrag nopan"
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              zIndex: 1,
            }}
            onMouseEnter={() => {
              cancelClearHoveredEdgeId()
              setHoveredEdgeId(id)
            }}
            onMouseLeave={() => clearHoveredEdgeIdSoon()}
          >
            <div className="relative flex items-center justify-center">
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background"
              />
              <button
                type="button"
                aria-label={t('flows.deleteEdge')}
                title={t('flows.deleteEdge')}
                className={cn(
                  'relative z-[1] flex h-7 w-7 items-center justify-center rounded-full',
                  'border border-border bg-card text-foreground shadow-sm',
                  'transition-[opacity,transform,background-color,border-color,color,box-shadow] duration-150 ease-out',
                  'hover:border-destructive hover:bg-destructive hover:text-destructive-foreground hover:shadow-md',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
                  'active:scale-95'
                )}
                onClick={(e) => {
                  e.stopPropagation()
                  void deleteElements({ edges: [{ id }] })
                }}
              >
                <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden />
              </button>
            </div>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}

export const FlowCanvasEdge = memo(FlowCanvasEdgeComponent)
