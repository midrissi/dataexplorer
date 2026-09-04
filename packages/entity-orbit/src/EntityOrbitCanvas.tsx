import { useMemo, useState } from 'react'
import { EntityOrbitNode, type EntityOrbitNodeLabels } from './EntityOrbitNode'
import { layoutOrbit } from './layout-orbit'
import type { OrbitEmptyMode, OrbitModel, OrbitSelectTarget } from './types'

export type EntityOrbitCanvasLabels = EntityOrbitNodeLabels

type EntityOrbitCanvasProps = {
  model: OrbitModel
  onSelect: (target: OrbitSelectTarget) => void
  labels: EntityOrbitCanvasLabels
  className?: string
  hideEmpty?: boolean
  emptyMode?: OrbitEmptyMode
}

export function EntityOrbitCanvas({
  model,
  onSelect,
  labels,
  className,
  hideEmpty = false,
  emptyMode = 'auto',
}: EntityOrbitCanvasProps) {
  const layout = useMemo(
    () => layoutOrbit(model, { hideEmpty, emptyMode }),
    [model, hideEmpty, emptyMode]
  )
  const nodeById = useMemo(
    () => new Map(layout.nodes.map((node) => [node.id, node])),
    [layout.nodes]
  )
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const satelliteCount = layout.nodes.length - 1
  const showAllSpokes = satelliteCount <= 10
  const size = 400 + Math.max(0, layout.rings.length - 1) * 132

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 320,
        overflow: 'auto',
        color: 'var(--eo-fg, var(--foreground, inherit))',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minWidth: size,
          minHeight: size,
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: '18%',
            borderRadius: '50%',
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--eo-primary, var(--primary, #2563eb)) 10%, transparent) 0%, transparent 68%)',
            pointerEvents: 'none',
          }}
        />
        <style>
          {`
            @media (prefers-reduced-motion: reduce) {
              .eo-node { transition: none !important; }
            }
            .eo-node:focus { outline-color: transparent; }
            .eo-node:focus-visible {
              outline: 2px solid var(--eo-primary, var(--primary, #2563eb));
              outline-offset: 2px;
            }
          `}
        </style>
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid meet"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        >
          <title>Entity orbit</title>
          {layout.rings.map((ring) => (
            <circle
              key={ring.radius}
              cx="50"
              cy="50"
              r={ring.radius * 100}
              fill="none"
              stroke="var(--eo-border, var(--border, #d4d4d8))"
              strokeDasharray="1.1 1.8"
              strokeWidth="0.22"
              opacity={0.55}
            />
          ))}
          {layout.spokes.map((spoke) => {
            const from = nodeById.get(spoke.fromId)
            const to = nodeById.get(spoke.toId)
            if (!from || !to) return null
            const active = hoveredId === spoke.toId
            if (!showAllSpokes && !active) return null
            return (
              <line
                key={`${spoke.fromId}-${spoke.toId}`}
                x1={from.x * 100}
                y1={from.y * 100}
                x2={to.x * 100}
                y2={to.y * 100}
                stroke="var(--eo-border, var(--border, #d4d4d8))"
                strokeDasharray={to.empty ? '0.9 0.8' : undefined}
                strokeWidth={active ? 0.42 : 0.2}
                opacity={active ? 0.85 : 0.22}
              />
            )
          })}
        </svg>
        {layout.nodes.map((node) => (
          <EntityOrbitNode
            key={node.id}
            node={node}
            labels={labels}
            onSelect={onSelect}
            onHover={setHoveredId}
            highlighted={hoveredId === node.id}
            dimmed={Boolean(hoveredId) && hoveredId !== node.id && node.role !== 'center'}
          />
        ))}
      </div>
    </div>
  )
}
