import type { RelationsNode } from '@4d/entity-orbit'
import { cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import { useRef } from 'react'
import { DataclassIcon, getDataclassColorClasses } from '~/components/DataclassCustomizeModal'
import type { DataclassCustomization } from '~/store/settings'
import { RelationsOrbitHoverMenu } from './RelationsOrbitHoverMenu'

type RelationsOrbitNodeProps = {
  node: RelationsNode
  x: number
  y: number
  isCenter: boolean
  isSelected: boolean
  customization?: DataclassCustomization
  emptyLabel: string
  showActions: boolean
  canMakeCenter: boolean
  canUnlink: boolean
  canDuplicate: boolean
  canCopy: boolean
  onSelect: () => void
  onHoverChange: (hovered: boolean) => void
  onMakeCenter: () => void
  onUnlink: () => void
  onDuplicate: () => void
  onCopy: () => void
}

export function RelationsOrbitNode({
  node,
  x,
  y,
  isCenter,
  isSelected,
  customization,
  emptyLabel,
  showActions,
  canMakeCenter,
  canUnlink,
  canDuplicate,
  canCopy,
  onSelect,
  onHoverChange,
  onMakeCenter,
  onUnlink,
  onDuplicate,
  onCopy,
}: RelationsOrbitNodeProps) {
  const isNull = node.kind === 'nullRelation'
  const colors = getDataclassColorClasses(customization)
  const leaveTimerRef = useRef<number | null>(null)
  const title = isCenter
    ? (node.entityKey ?? node.label)
    : isNull
      ? (node.relation ?? node.label)
      : (node.relation ?? node.label)
  const subtitle = isCenter
    ? node.dataclassName
    : isNull
      ? emptyLabel
      : node.entityKey
        ? `${node.dataclassName} · ${node.entityKey}`
        : node.dataclassName
  const tooltipLabel =
    title && subtitle && title !== subtitle ? `${title}\n${subtitle}` : subtitle || title

  const setHovered = (hovered: boolean) => {
    if (leaveTimerRef.current != null) {
      window.clearTimeout(leaveTimerRef.current)
      leaveTimerRef.current = null
    }
    if (hovered) {
      onHoverChange(true)
      return
    }
    // Short delay so the pointer can move onto the action bar without dismissing it.
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null
      onHoverChange(false)
    }, 200)
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover bridge for node + action menu
    <div
      className={cn(
        'relations-orbit-node absolute z-10 transition-[left,top] duration-300 ease-out',
        isCenter && 'z-20',
        showActions && 'z-30'
      )}
      style={{
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        transform: 'translate(-50%, -50%)',
      }}
      data-testid={`relations-orbit-node-${node.id}`}
      data-node-id={node.id}
      data-center={isCenter ? 'true' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {showActions && !isNull ? (
        <div className="absolute bottom-[calc(100%-0.25rem)] left-1/2 z-30 -translate-x-1/2 pb-2">
          <RelationsOrbitHoverMenu
            canMakeCenter={canMakeCenter}
            canUnlink={canUnlink}
            canDuplicate={canDuplicate}
            canCopy={canCopy}
            onMakeCenter={onMakeCenter}
            onUnlink={onUnlink}
            onDuplicate={onDuplicate}
            onCopy={onCopy}
          />
        </div>
      ) : null}

      <TooltipProvider delayDuration={400}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={isSelected}
              aria-label={tooltipLabel.replace('\n', ' · ')}
              disabled={isNull}
              onClick={(e) => {
                e.stopPropagation()
                if (!isNull) onSelect()
              }}
              onFocus={() => setHovered(true)}
              onBlur={() => setHovered(false)}
              className={cn(
                'relative flex min-w-[7.5rem] max-w-[11.5rem] items-center gap-2 rounded-xl border px-2.5 py-2 text-left shadow-sm transition-[transform,box-shadow,opacity] duration-300 ease-out',
                isCenter && 'min-w-[8.5rem] px-3 py-2.5',
                isNull
                  ? 'cursor-default border-border/80 border-dashed bg-muted/30 text-muted-foreground opacity-90'
                  : cn(
                      'cursor-pointer bg-card hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? cn(
                            'scale-[1.04] ring-2 ring-offset-1 ring-offset-background',
                            colors.ring
                          )
                        : 'border-border/80'
                    )
              )}
              style={colors.style}
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-lg',
                  isNull ? 'border border-border border-dashed bg-transparent' : colors.bgTint,
                  !isNull && colors.text
                )}
              >
                <DataclassIcon
                  customization={customization}
                  className={cn('size-3.5', isNull && 'opacity-60')}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block truncate font-semibold text-[11px] leading-tight',
                    isNull ? 'text-muted-foreground' : 'text-foreground'
                  )}
                >
                  {title}
                </span>
                <span
                  className={cn(
                    'mt-0.5 block truncate text-[10px] leading-tight',
                    isNull ? 'text-muted-foreground italic' : 'text-muted-foreground'
                  )}
                >
                  {subtitle}
                </span>
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs whitespace-pre-line text-left">
            {tooltipLabel}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
