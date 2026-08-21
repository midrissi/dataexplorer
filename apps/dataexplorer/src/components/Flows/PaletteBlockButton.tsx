import { cn, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { FlowBlockDefinition } from '~/lib/flows/blocks'
import { startFlowPalettePointerDrag } from '~/lib/flows/create-node'
import { getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNodeType } from '~/lib/flows/types'

export function PaletteBlockButton({
  block,
  disabled,
  onAdd,
}: {
  block: FlowBlockDefinition
  disabled: boolean
  onAdd: (type: FlowNodeType) => void
}) {
  const { t } = useTranslation()
  const type = block.type as FlowNodeType
  const Icon = getFlowNodeIcon(type)
  const label = t(block.labelKey)
  const useCase = t(block.useCaseKey)
  const doc = t(block.docKey)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block w-35">
          <button
            type="button"
            draggable={false}
            disabled={disabled}
            className={cn(
              'group flex w-full items-center gap-1.5 rounded-md border border-border/50 bg-background/70 px-1.5 py-1 text-left transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-grab hover:border-border hover:bg-muted/60 active:cursor-grabbing'
            )}
            aria-label={disabled ? t('flows.aiRequiresLlm') : t('flows.addNode', { type: label })}
            onPointerDown={(e) => {
              // Radix ScrollArea captures pointerdown for scroll; stop so we can drag.
              if (disabled) return
              e.stopPropagation()
              const button = e.currentTarget
              startFlowPalettePointerDrag(e.nativeEvent, type, {
                sourceEl: button,
                onSettled: ({ didDrag }) => {
                  if (!didDrag) return
                  // Suppress the click browsers fire after a drag.
                  button.dataset.dragged = '1'
                  window.setTimeout(() => {
                    delete button.dataset.dragged
                  }, 0)
                },
              })
            }}
            onClick={(e) => {
              if (disabled) return
              if (e.currentTarget.dataset.dragged === '1') return
              onAdd(type)
            }}
          >
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-border/60 bg-muted/40 text-muted-foreground transition-colors',
                !disabled &&
                  'group-hover:border-border group-hover:bg-background group-hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-foreground/90 text-xs leading-4">
              {label}
            </span>
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-55 space-y-1 p-2">
        <div className="font-medium text-xs">{label}</div>
        {disabled ? (
          <div className="text-muted-foreground text-xs">{t('flows.aiRequiresLlm')}</div>
        ) : (
          <>
            <div className="text-xs">{useCase}</div>
            <div className="text-[11px] text-muted-foreground">{doc}</div>
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
