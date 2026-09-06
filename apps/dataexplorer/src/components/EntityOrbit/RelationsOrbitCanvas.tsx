import { layoutRelationsOrbits, type RelationsDocument } from '@4d/entity-orbit'
import { cn } from '@4d/ui'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { DataclassCustomization } from '~/store/settings'
import { RelationsOrbitEdge } from './RelationsOrbitEdge'
import { RelationsOrbitNode } from './RelationsOrbitNode'

const ZOOM_MIN = 0.4
const ZOOM_MAX = 2.5
const ZOOM_STEP = 0.15
const FIT_PADDING = 32

export type RelationsOrbitCanvasHandle = {
  zoomIn: () => void
  zoomOut: () => void
  fitToView: () => void
  canZoomIn: boolean
  canZoomOut: boolean
}

type RelationsOrbitCanvasProps = {
  document: RelationsDocument
  orbitCenterId: string
  selectedId: string | null
  selectedEdgeId: string | null
  emptyLabel: string
  customizations: Record<string, DataclassCustomization>
  readonlyMode: boolean
  onSelectNode: (nodeId: string) => void
  onSelectEdge: (edgeId: string) => void
  onBackgroundClick: () => void
  onMakeCenter: (nodeId: string) => void
  onUnlinkNode: (nodeId: string) => void
  onDuplicate: (nodeId: string) => void
  onCopyKey: (nodeId: string) => void
  onZoomChange?: (state: { zoom: number; canZoomIn: boolean; canZoomOut: boolean }) => void
  /** One-shot zoom to apply instead of fit-to-view (e.g. restored session). */
  pendingZoom?: number | null
  onPendingZoomApplied?: () => void
  className?: string
}

function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value * 100) / 100))
}

function baseStageSize(childCount: number): number {
  return 520 + Math.max(0, childCount - 8) * 12
}

export const RelationsOrbitCanvas = forwardRef<
  RelationsOrbitCanvasHandle,
  RelationsOrbitCanvasProps
>(function RelationsOrbitCanvas(
  {
    document: doc,
    orbitCenterId,
    selectedId,
    selectedEdgeId,
    emptyLabel,
    customizations,
    readonlyMode,
    onSelectNode,
    onSelectEdge,
    onBackgroundClick,
    onMakeCenter,
    onUnlinkNode,
    onDuplicate,
    onCopyKey,
    onZoomChange,
    pendingZoom = null,
    onPendingZoomApplied,
    className,
  },
  ref
) {
  const layout = useMemo(
    () => layoutRelationsOrbits(doc, { centerId: orbitCenterId }),
    [doc, orbitCenterId]
  )
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [ringVisible, setRingVisible] = useState(true)
  const [zoom, setZoom] = useState(1)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef(1)
  const baseSizeRef = useRef(520)
  const pointerOverRef = useRef(false)
  const onPendingZoomAppliedRef = useRef(onPendingZoomApplied)
  onPendingZoomAppliedRef.current = onPendingZoomApplied
  const pendingZoomRef = useRef(pendingZoom)
  pendingZoomRef.current = pendingZoom
  const onZoomChangeRef = useRef(onZoomChange)
  onZoomChangeRef.current = onZoomChange
  const lastFlagsRef = useRef({ canZoomIn: true, canZoomOut: true })
  const zoomNotifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const baseSize = baseStageSize(layout.rings[0]?.childIds.length ?? 0)
  baseSizeRef.current = baseSize
  // Prefer live zoomRef so incidental re-renders (hover) do not clobber wheel paint.
  const stageSize = baseSize * zoomRef.current
  const canZoomIn = zoom < ZOOM_MAX - 0.001
  const canZoomOut = zoom > ZOOM_MIN + 0.001

  /** Resize the orbit stage only — node cards keep a fixed pixel size. */
  const paintZoom = useCallback((next: number) => {
    const z = clampZoom(next)
    zoomRef.current = z
    const size = baseSizeRef.current * z
    const stage = stageRef.current
    if (stage) {
      stage.style.width = `${size}px`
      stage.style.height = `${size}px`
    }
    return z
  }, [])

  const notifyZoomParent = useCallback((z: number) => {
    const nextCanZoomIn = z < ZOOM_MAX - 0.001
    const nextCanZoomOut = z > ZOOM_MIN + 0.001
    onZoomChangeRef.current?.({
      zoom: z,
      canZoomIn: nextCanZoomIn,
      canZoomOut: nextCanZoomOut,
    })
  }, [])

  /** Commit React zoom only when toolbar flags change; otherwise debounce parent persist. */
  const syncZoomAfterPaint = useCallback(
    (z: number) => {
      const nextCanZoomIn = z < ZOOM_MAX - 0.001
      const nextCanZoomOut = z > ZOOM_MIN + 0.001
      const flags = lastFlagsRef.current
      const flagsChanged = flags.canZoomIn !== nextCanZoomIn || flags.canZoomOut !== nextCanZoomOut
      if (flagsChanged) {
        lastFlagsRef.current = { canZoomIn: nextCanZoomIn, canZoomOut: nextCanZoomOut }
        setZoom(z)
        notifyZoomParent(z)
      }
      if (zoomNotifyTimerRef.current) clearTimeout(zoomNotifyTimerRef.current)
      zoomNotifyTimerRef.current = setTimeout(() => {
        zoomNotifyTimerRef.current = null
        // Keep React zoom in sync at end of gesture (stage size already on zoomRef).
        setZoom((prev) => (prev === z ? prev : z))
        notifyZoomParent(z)
      }, 120)
    },
    [notifyZoomParent]
  )

  const applyZoom = useCallback(
    (next: number) => {
      const z = paintZoom(next)
      syncZoomAfterPaint(z)
      return z
    },
    [paintZoom, syncZoomAfterPaint]
  )

  const zoomIn = useCallback(() => {
    applyZoom(zoomRef.current + ZOOM_STEP)
  }, [applyZoom])

  const zoomOut = useCallback(() => {
    applyZoom(zoomRef.current - ZOOM_STEP)
  }, [applyZoom])

  const fitToView = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) {
      applyZoom(1)
      return
    }
    const avail = Math.min(viewport.clientWidth, viewport.clientHeight) - FIT_PADDING
    if (avail <= 0) {
      applyZoom(1)
      return
    }
    applyZoom(avail / baseSizeRef.current)
  }, [applyZoom])

  useImperativeHandle(
    ref,
    () => ({
      zoomIn,
      zoomOut,
      fitToView,
      canZoomIn,
      canZoomOut,
    }),
    [zoomIn, zoomOut, fitToView, canZoomIn, canZoomOut]
  )

  // Fit when root/center changes — skip while a restored zoom is pending.
  // biome-ignore lint/correctness/useExhaustiveDependencies: orbitCenterId + root intentionally reset zoom fit
  useEffect(() => {
    if (pendingZoomRef.current != null && Number.isFinite(pendingZoomRef.current)) {
      return
    }
    const id = requestAnimationFrame(() => fitToView())
    return () => cancelAnimationFrame(id)
  }, [doc.rootId, orbitCenterId, fitToView])

  // Restore zoom after fit effect has had a chance to skip (same commit).
  useEffect(() => {
    if (pendingZoom == null || !Number.isFinite(pendingZoom)) return
    applyZoom(pendingZoom)
    pendingZoomRef.current = null
    onPendingZoomAppliedRef.current?.()
  }, [applyZoom, pendingZoom])

  // Re-run ring fade when the orbit center changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: orbitCenterId is the intentional trigger
  useEffect(() => {
    setRingVisible(false)
    const id = requestAnimationFrame(() => setRingVisible(true))
    return () => cancelAnimationFrame(id)
  }, [orbitCenterId])

  // Mouse wheel zooms the orbit (trackpad pinch often arrives as ctrl+wheel too).
  // Paint stage size immediately; React/parent updates only on flag change or debounce.
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    let raf = 0
    const flushUi = () => {
      raf = 0
      syncZoomAfterPaint(zoomRef.current)
    }
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault()
      const units = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const intensity = Math.min(2.5, Math.abs(units) / 80)
      const step = ZOOM_STEP * Math.max(0.35, intensity)
      paintZoom(zoomRef.current + (units > 0 ? -step : step))
      if (!raf) raf = requestAnimationFrame(flushUi)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      if (raf) cancelAnimationFrame(raf)
      if (zoomNotifyTimerRef.current) clearTimeout(zoomNotifyTimerRef.current)
    }
  }, [paintZoom, syncZoomAfterPaint])

  // ⌘/Ctrl + / − zoom, ⌘/Ctrl + 0 fit — when canvas is focused or pointer is over it.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

      const el = viewportRef.current
      if (!el) return
      const overOrFocused =
        pointerOverRef.current ||
        document.activeElement === el ||
        el.contains(document.activeElement)
      if (!overOrFocused) return

      if (e.key === '=' || e.key === '+') {
        e.preventDefault()
        zoomIn()
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault()
        zoomOut()
      } else if (e.key === '0') {
        e.preventDefault()
        fitToView()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomIn, zoomOut, fitToView])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: background clears selection; Escape handled by app chrome
    // biome-ignore lint/a11y/noStaticElementInteractions: canvas chrome click + keyboard zoom target
    <div
      ref={viewportRef}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so ⌘/Ctrl+/- zoom works after click
      tabIndex={0}
      className={cn(
        'relative flex h-full min-h-0 w-full items-center justify-center overflow-auto outline-none',
        className
      )}
      data-testid="relations-graph-canvas"
      onPointerEnter={() => {
        pointerOverRef.current = true
      }}
      onPointerLeave={() => {
        pointerOverRef.current = false
      }}
      onClick={() => {
        viewportRef.current?.focus({ preventScroll: true })
        setHoveredId(null)
        onBackgroundClick()
      }}
    >
      {/* Orbit radius zooms via stage size; node cards stay a fixed pixel size. */}
      <div
        ref={stageRef}
        className="relative shrink-0"
        style={{ width: stageSize, height: stageSize }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[18%] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--primary)_10%,transparent)_0%,transparent_68%)]"
        />
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <title>Relations orbit</title>
          {layout.rings.map((ring) => (
            <circle
              key={`${ring.parentId}-${ring.radius}`}
              cx="50"
              cy="50"
              r={ring.radius * 100}
              fill="none"
              stroke="var(--border)"
              strokeDasharray="1.1 1.8"
              strokeWidth="0.22"
              className={cn(
                'transition-opacity duration-300 ease-out',
                ringVisible ? 'opacity-55' : 'opacity-0'
              )}
            />
          ))}
          {layout.spokes.map((spoke) => {
            const from = layout.positions[spoke.fromId]
            const to = layout.positions[spoke.toId]
            if (!from || !to) return null
            const target = doc.nodes[spoke.toId]
            const isNull = target?.kind === 'nullRelation'
            const isSelected = selectedEdgeId === spoke.edgeId
            const isHighlighted =
              !isSelected &&
              (hoveredId === spoke.toId ||
                (!selectedEdgeId && selectedId != null && selectedId === spoke.toId))
            return (
              <RelationsOrbitEdge
                key={spoke.edgeId}
                edgeId={spoke.edgeId}
                x1={from.x * 100}
                y1={from.y * 100}
                x2={to.x * 100}
                y2={to.y * 100}
                isNullTarget={Boolean(isNull)}
                isSelected={isSelected}
                isHighlighted={isHighlighted}
                onSelect={() => {
                  if (isNull) return
                  onSelectEdge(spoke.edgeId)
                }}
              />
            )
          })}
        </svg>

        {Object.entries(layout.positions).map(([nodeId, pos]) => {
          const node = doc.nodes[nodeId]
          if (!node || node.hidden) return null
          return (
            <RelationsOrbitNode
              key={nodeId}
              node={node}
              x={pos.x}
              y={pos.y}
              isCenter={nodeId === layout.centerId}
              isSelected={selectedId === nodeId && !selectedEdgeId}
              customization={customizations[node.dataclassName]}
              emptyLabel={emptyLabel}
              showActions={node.kind === 'entity' && hoveredId === nodeId}
              canMakeCenter={nodeId !== orbitCenterId}
              canUnlink={
                !readonlyMode &&
                nodeId !== doc.rootId &&
                Object.values(doc.edges).some((e) => e.target === nodeId && Boolean(e.foreignKey))
              }
              canDuplicate={!readonlyMode}
              canCopy={Boolean(node.entityKey)}
              onSelect={() => onSelectNode(nodeId)}
              onHoverChange={(hovered) => {
                setHoveredId((prev) => {
                  if (hovered) return nodeId
                  return prev === nodeId ? null : prev
                })
              }}
              onMakeCenter={() => onMakeCenter(nodeId)}
              onUnlink={() => onUnlinkNode(nodeId)}
              onDuplicate={() => onDuplicate(nodeId)}
              onCopy={() => onCopyKey(nodeId)}
            />
          )
        })}
      </div>
    </div>
  )
})
