import { cn } from '@4d/ui'

type RelationsOrbitEdgeProps = {
  edgeId: string
  x1: number
  y1: number
  x2: number
  y2: number
  isNullTarget: boolean
  isSelected: boolean
  isHighlighted: boolean
  onSelect: () => void
}

/**
 * SVG spoke with a wider invisible hit path for selection.
 * Coordinates are in the 0–100 viewBox.
 */
export function RelationsOrbitEdge({
  edgeId,
  x1,
  y1,
  x2,
  y2,
  isNullTarget,
  isSelected,
  isHighlighted,
  onSelect,
}: RelationsOrbitEdgeProps) {
  const active = isSelected || isHighlighted
  return (
    <g data-testid={`relations-orbit-edge-${edgeId}`}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: SVG stroke hit target for relation selection */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        fill="none"
        stroke="transparent"
        strokeWidth={4}
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        fill="none"
        className={cn(
          'pointer-events-none transition-[stroke,stroke-width,opacity] duration-200',
          active ? 'stroke-primary' : 'stroke-border'
        )}
        strokeDasharray={isNullTarget ? '1.2 1' : undefined}
        strokeWidth={active ? 0.55 : 0.28}
        opacity={active ? 0.95 : 0.45}
      />
    </g>
  )
}
