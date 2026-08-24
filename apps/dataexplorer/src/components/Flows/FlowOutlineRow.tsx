import { Button, Checkbox, cn, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { Ban, Circle, CircleDot, Power } from 'lucide-react'
import { useTranslation } from '~/i18n'
import { isExecutableFlowNodeType } from '~/lib/flows/blocks'
import { FLOW_NODE_ACCENT, flowNodeTypeLabelKey, getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNodeFlagPatch } from '~/lib/flows/outline-node-flags'
import type { FlowNode } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'

const ICON_BTN =
  'h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-foreground sm:h-6 sm:w-6 [&_svg]:h-3.5 [&_svg]:w-3.5'

type FlowOutlineRowProps = {
  node: FlowNode
  selected: boolean
  removable: boolean
  checked: boolean
  showCheckbox: boolean
  canSelectForDelete: boolean
  leadingClass: string
  rowPadClass: string
  onSelect: () => void
  onToggleChecked: (next: boolean) => void
  onRevealChecks: () => void
  onPatchFlags?: (patch: FlowNodeFlagPatch) => void
}

/** One outline row: select, jump to block, disable / breakpoint toggles. */
export function FlowOutlineRow({
  node,
  selected,
  removable,
  checked,
  showCheckbox,
  canSelectForDelete,
  leadingClass,
  rowPadClass,
  onSelect,
  onToggleChecked,
  onRevealChecks,
  onPatchFlags,
}: FlowOutlineRowProps) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const Icon = getFlowNodeIcon(node.type)
  const accent = FLOW_NODE_ACCENT[node.type]
  const typeLabel = t(flowNodeTypeLabelKey(node.type))
  const title = node.data.name.trim() || node.id
  const disabled = Boolean(node.data.disabled)
  const breakpoint = Boolean(node.data.breakpoint)
  const enableLabel = disabled ? t('flows.enableNode') : t('flows.disableNode')
  const breakpointLabel = breakpoint ? t('flows.removeBreakpoint') : t('flows.addBreakpoint')

  return (
    <div
      className={cn(
        'group flex w-full items-center gap-1.5 rounded-sm text-left transition-colors',
        rowPadClass,
        mobile ? 'min-h-11 py-1.5' : 'py-1',
        selected ? 'bg-primary/12 text-foreground' : 'text-foreground/90 hover:bg-muted/55'
      )}
    >
      {showCheckbox ? (
        <span className={leadingClass}>
          <Checkbox
            checked={checked}
            onCheckedChange={(v) => onToggleChecked(v === true)}
            aria-label={t('flows.outlineSelectNode', { name: title })}
            onPointerEnter={onRevealChecks}
          />
        </span>
      ) : canSelectForDelete && removable ? (
        <button
          type="button"
          aria-label={t('flows.outlineSelectNode', { name: title })}
          className={cn(
            leadingClass,
            'rounded border text-muted-foreground',
            accent.chip,
            disabled && 'opacity-50',
            breakpoint && 'border-red-500/50 text-red-600 dark:text-red-400',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
          onPointerEnter={onRevealChecks}
          onFocus={onRevealChecks}
          onClick={(e) => {
            e.preventDefault()
            onRevealChecks()
            onToggleChecked(true)
          }}
        >
          {breakpoint ? (
            <CircleDot
              className="h-3.5 w-3.5 fill-red-500 text-red-600 dark:text-red-400"
              aria-hidden
            />
          ) : disabled ? (
            <Ban className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Icon className="h-3.5 w-3.5" aria-hidden />
          )}
        </button>
      ) : (
        <span
          className={cn(
            leadingClass,
            'rounded border text-muted-foreground',
            accent.chip,
            disabled && 'opacity-50',
            breakpoint && 'border-red-500/50 text-red-600 dark:text-red-400'
          )}
          aria-hidden
        >
          {breakpoint ? (
            <CircleDot className="h-3.5 w-3.5 fill-red-500 text-red-600 dark:text-red-400" />
          ) : disabled ? (
            <Ban className="h-3.5 w-3.5" />
          ) : (
            <Icon className="h-3.5 w-3.5" />
          )}
        </span>
      )}
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex min-w-0 flex-1 flex-col py-0.5 text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          disabled && 'opacity-50'
        )}
        onClick={onSelect}
      >
        <span className="block truncate font-medium text-xs leading-4">{title}</span>
        <span className="block truncate font-mono text-[11px] text-muted-foreground leading-4">
          {node.id}
          <span className="text-muted-foreground/70"> · {typeLabel}</span>
        </span>
      </button>
      {onPatchFlags && isExecutableFlowNodeType(node.type) ? (
        <div className="flex shrink-0 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  ICON_BTN,
                  breakpoint && 'text-red-600 hover:text-red-600 dark:text-red-400'
                )}
                aria-label={breakpointLabel}
                aria-pressed={breakpoint}
                onClick={() => onPatchFlags({ breakpoint: !breakpoint })}
              >
                {breakpoint ? <CircleDot /> : <Circle />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{breakpointLabel}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(ICON_BTN, disabled && 'text-foreground')}
                aria-label={enableLabel}
                aria-pressed={disabled}
                onClick={() => onPatchFlags({ disabled: !disabled })}
              >
                {disabled ? <Power /> : <Ban />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{enableLabel}</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
    </div>
  )
}
