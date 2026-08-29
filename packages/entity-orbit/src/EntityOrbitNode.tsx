import type { CSSProperties, KeyboardEvent } from 'react'
import { nodeRelationKind, ORBIT_EMPTY_ENTITY_LABEL, orbitStatusBadge } from './orbit-status'
import { targetFromOrbitNode } from './orbit-target'
import type { OrbitLaidOutNode, OrbitSelectTarget } from './types'

export type EntityOrbitNodeLabels = {
  center: (dataclassName: string, entityKey: string, label: string) => string
  relatedEntity: (relation: string, dataclassName: string, entityKey: string | null) => string
  relatedEntities: (relation: string, dataclassName: string, count: number) => string
  kindEntity?: string
  kindSelection?: string
  emptyEntity?: string
  emptyCluster?: (count: number) => string
  emptyClusterTitle?: string
  emptyRelation?: (relation: string, dataclassName: string) => string
}

type EntityOrbitNodeProps = {
  node: OrbitLaidOutNode
  labels: EntityOrbitNodeLabels
  onSelect: (target: OrbitSelectTarget) => void
  onActivateCluster?: () => void
  onHover?: (id: string | null) => void
  highlighted?: boolean
  dimmed?: boolean
}

const duration = 'var(--duration-fast, 150ms)'

const nodeBox: CSSProperties = {
  position: 'absolute',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  justifyContent: 'center',
  gap: 3,
  minWidth: 96,
  maxWidth: 168,
  minHeight: 40,
  padding: '8px 10px',
  border: '1px solid var(--eo-border, var(--border, #d4d4d8))',
  background: 'var(--eo-card, var(--card, var(--background, #fff)))',
  color: 'var(--eo-fg, var(--foreground, inherit))',
  boxShadow: '0 1px 2px rgb(0 0 0 / 0.05)',
  textAlign: 'left',
  lineHeight: 1.25,
  transition: `opacity ${duration}, box-shadow ${duration}, transform ${duration}`,
}

const compactBox: CSSProperties = {
  ...nodeBox,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  minWidth: 0,
  maxWidth: 168,
  minHeight: 32,
  padding: '5px 8px',
}

const centerBox: CSSProperties = {
  ...nodeBox,
  alignItems: 'center',
  textAlign: 'center',
  minWidth: 120,
  maxWidth: 188,
  minHeight: 52,
  padding: '12px 14px',
  borderRadius: 16,
  borderColor: 'var(--eo-primary, var(--primary, #2563eb))',
  boxShadow:
    '0 0 0 1px color-mix(in srgb, var(--eo-primary, var(--primary, #2563eb)) 35%, transparent)',
}

function kindLabel(
  kind: ReturnType<typeof nodeRelationKind>,
  labels: EntityOrbitNodeLabels
): string {
  if (kind === 'relatedEntity') return labels.kindEntity ?? 'Entity'
  if (kind === 'relatedEntities') return labels.kindSelection ?? 'Selection'
  return ''
}

export function EntityOrbitNode({
  node,
  labels,
  onSelect,
  onActivateCluster,
  onHover,
  highlighted,
  dimmed,
}: EntityOrbitNodeProps) {
  const isCenter = node.role === 'center'
  const isCluster = node.role === 'emptyCluster'
  const compact = Boolean(node.compact) && !isCenter
  const kind = nodeRelationKind(node)
  const isEntity = kind === 'relatedEntity'
  const isSelection = kind === 'relatedEntities'
  const target = targetFromOrbitNode(node)
  const canActivate = isCluster || target != null
  const emptyLook = Boolean(node.empty) && !isCenter
  const badge = isCluster
    ? String(node.emptyCount ?? 0)
    : node.ring
      ? orbitStatusBadge(node.ring, labels.emptyEntity ?? ORBIT_EMPTY_ENTITY_LABEL)
      : null
  const title = isCenter
    ? node.center?.label || node.center?.entityKey || ''
    : isCluster
      ? (labels.emptyClusterTitle ?? 'Empty')
      : node.ring?.relation || ''
  const tableName = isCenter
    ? node.center
      ? `${node.center.dataclassName} · ${node.center.entityKey}`
      : null
    : compact
      ? null
      : (node.ring?.targetDataclass ?? null)

  const ariaLabel = (() => {
    if (isCenter && node.center) {
      return labels.center(node.center.dataclassName, node.center.entityKey, node.center.label)
    }
    if (isCluster) {
      return labels.emptyCluster?.(node.emptyCount ?? 0) ?? `${node.emptyCount ?? 0} empty`
    }
    if (node.ring?.kind === 'relatedEntity') {
      return labels.relatedEntity(
        node.ring.relation,
        node.ring.targetDataclass,
        node.ring.entityKey ?? null
      )
    }
    if (node.ring) {
      return labels.relatedEntities(node.ring.relation, node.ring.targetDataclass, node.ring.count)
    }
    return node.id
  })()

  const handleActivate = () => {
    if (isCluster) {
      onActivateCluster?.()
      return
    }
    if (target) onSelect(target)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleActivate()
    }
  }

  const box = isCenter ? centerBox : compact ? compactBox : nodeBox
  const radius = isCenter ? 16 : isSelection || isCluster ? 999 : 10

  return (
    <button
      type="button"
      disabled={!canActivate}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => onHover?.(node.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(node.id)}
      onBlur={() => onHover?.(null)}
      className="eo-node"
      style={{
        ...box,
        borderRadius: radius,
        left: `${node.x * 100}%`,
        top: `${node.y * 100}%`,
        transform: highlighted ? 'translate(-50%, -50%) scale(1.04)' : 'translate(-50%, -50%)',
        opacity: dimmed ? 0.42 : canActivate ? 1 : 0.72,
        cursor: canActivate ? 'pointer' : 'default',
        zIndex: highlighted ? 3 : isCenter ? 2 : 1,
        borderStyle: emptyLook ? 'dashed' : 'solid',
        borderColor:
          isEntity && !emptyLook
            ? 'color-mix(in srgb, var(--eo-primary, var(--primary, #2563eb)) 45%, var(--eo-border, var(--border, #d4d4d8)))'
            : (box.borderColor ?? 'var(--eo-border, var(--border, #d4d4d8))'),
        boxShadow: highlighted
          ? '0 0 0 2px var(--eo-primary, var(--primary, #2563eb))'
          : box.boxShadow,
      }}
    >
      <span
        style={{
          fontSize: isCenter ? 13 : compact ? 11 : 12,
          fontWeight: 600,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          minWidth: 0,
          maxWidth: '100%',
        }}
      >
        {title}
      </span>
      {tableName ? (
        <span
          style={{
            fontSize: 10,
            color: 'var(--eo-muted, var(--muted-foreground, #71717a))',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: '100%',
          }}
        >
          {tableName}
        </span>
      ) : null}
      {kind && !isCenter ? (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            minWidth: 0,
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontSize: 9,
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--eo-muted, var(--muted-foreground, #71717a))',
              flexShrink: 0,
            }}
          >
            {kindLabel(kind, labels)}
          </span>
          {badge ? (
            <span
              translate={emptyLook && isEntity ? undefined : 'no'}
              style={{
                fontSize: 10,
                fontWeight: emptyLook ? 500 : 600,
                fontStyle: emptyLook ? 'italic' : 'normal',
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
                borderRadius: isEntity ? 6 : 999,
                lineHeight: '16px',
                padding: emptyLook ? '0 2px' : '0 6px',
                color: emptyLook
                  ? 'var(--eo-muted, var(--muted-foreground, #71717a))'
                  : 'var(--eo-fg, var(--foreground, inherit))',
                background: emptyLook
                  ? 'transparent'
                  : isEntity
                    ? 'color-mix(in srgb, var(--eo-primary, var(--primary, #2563eb)) 12%, transparent)'
                    : 'var(--eo-muted-bg, var(--muted, var(--border, #e4e4e7)))',
                border: '1px solid transparent',
              }}
            >
              {badge}
            </span>
          ) : null}
        </span>
      ) : badge && isCluster ? (
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            borderRadius: 999,
            lineHeight: '16px',
            padding: '0 6px',
            border: '1px dashed var(--eo-border, var(--border, #d4d4d8))',
            color: 'var(--eo-muted, var(--muted-foreground, #71717a))',
          }}
        >
          {badge}
        </span>
      ) : null}
    </button>
  )
}
