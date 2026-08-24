import { cn, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { FlowBlockDefinition } from '~/lib/flows/blocks'
import { startFlowPalettePointerDrag } from '~/lib/flows/create-node'
import { getFlowNodeIcon } from '~/lib/flows/node-meta'
import type { FlowNodeType } from '~/lib/flows/types'
import { FlowRxjsDocsLink } from './FlowRxjsDocsLink'

export function PaletteBlockButton({
  block,
  disabled,
  layout = 'chip',
  onAdd,
}: {
  block: FlowBlockDefinition
  disabled: boolean
  /** Full-width rows on mobile; compact chips on desktop. */
  layout?: 'chip' | 'row'
  onAdd: (type: FlowNodeType) => void
}) {
  const { t } = useTranslation()
  const type = block.type as FlowNodeType
  const Icon = getFlowNodeIcon(type)
  const label = t(block.labelKey)
  const useCase = t(block.useCaseKey)
  const doc = t(block.docKey)
  const row = layout === 'row'

  const button = (
    <button
      type="button"
      draggable={false}
      disabled={disabled}
      className={cn(
        'group flex w-full items-center gap-1.5 rounded-md border border-border/50 bg-background/70 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        row ? 'min-h-11 gap-2 px-2 py-1.5' : 'px-1.5 py-1',
        disabled
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-pointer hover:border-border hover:bg-muted/60 sm:cursor-grab sm:active:cursor-grabbing'
      )}
      aria-label={disabled ? t('flows.aiRequiresLlm') : t('flows.addNode', { type: label })}
      onPointerDown={(e) => {
        if (disabled) return
        // Touch must scroll the palette; drag-to-canvas is pointer/mouse only.
        if (e.pointerType === 'touch') return
        // Radix ScrollArea captures pointerdown for scroll; stop so we can drag.
        e.stopPropagation()
        const source = e.currentTarget
        startFlowPalettePointerDrag(e.nativeEvent, type, {
          sourceEl: source,
          onSettled: ({ didDrag }) => {
            if (!didDrag) return
            // Suppress the click browsers fire after a drag.
            source.dataset.dragged = '1'
            window.setTimeout(() => {
              delete source.dataset.dragged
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
          'flex shrink-0 items-center justify-center rounded-sm border border-border/60 bg-muted/40 text-muted-foreground transition-colors',
          row ? 'h-7 w-7' : 'h-6 w-6',
          !disabled &&
            'group-hover:border-border group-hover:bg-background group-hover:text-foreground'
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground/90 text-xs leading-4">
          {label}
        </span>
        {row ? (
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground leading-4">
            {disabled ? t('flows.aiRequiresLlm') : useCase}
          </span>
        ) : null}
      </span>
    </button>
  )

  if (row) {
    return <div className="min-w-0">{button}</div>
  }

  return (
    <Tooltip disableHoverableContent={false}>
      <TooltipTrigger asChild>
        <span className="block w-35">{button}</span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-55 space-y-1 p-2">
        <div className="font-medium text-xs">{label}</div>
        {disabled ? (
          <div className="text-muted-foreground text-xs">{t('flows.aiRequiresLlm')}</div>
        ) : (
          <>
            <div className="text-xs">{useCase}</div>
            <div className="text-[11px] text-muted-foreground">{doc}</div>
            {block.rxjsDocsUrl ? <FlowRxjsDocsLink href={block.rxjsDocsUrl} /> : null}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
