import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronsDownUp, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import {
  LSP_OUTPUT_CHANNEL_ID,
  outputChannelService,
  useOutputChannelState,
} from '../services/output-channel-service'
import { OutputEmptyState } from './output-empty-state'
import { OutputLogRow } from './output-log-row'
import { useWorkbenchStore } from './workbench-store'

export function OutputPanelView() {
  const { t } = useIdeTranslation()
  const { channels, activeChannelId } = useOutputChannelState()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const [collapseEpoch, setCollapseEpoch] = useState(0)
  const activeId = activeChannelId ?? channels.keys().next().value ?? null
  const activeChannel = activeId ? channels.get(activeId) : undefined
  const lines = activeChannel?.lines ?? []
  const channelEntries = [...channels.entries()]
  const hasPayloadLines = lines.some((line) => line.payload !== undefined)

  useEffect(() => {
    if (!stickToBottomRef.current || lines.length === 0) return
    const node = scrollRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [lines.length])

  return (
    <section className="flex h-full min-h-0 flex-col bg-background" aria-label={t('output.title')}>
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b bg-muted/20 px-2">
        <div className="flex min-w-0 items-center gap-2">
          <Select
            value={activeId ?? undefined}
            onValueChange={(value) => outputChannelService.setActiveChannel(value)}
          >
            <SelectTrigger className="h-6 max-w-56 text-xs">
              <SelectValue placeholder={t('output.channelPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {channelEntries.map(([id, channel]) => (
                <SelectItem key={id} value={id} className="text-xs">
                  {channel.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground tabular-nums">
            {lines.length}
          </span>
        </div>
        <TooltipProvider>
          <div className="flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  disabled={!hasPayloadLines}
                  onClick={() => setCollapseEpoch((epoch) => epoch + 1)}
                  aria-label={t('output.collapseAll')}
                >
                  <ChevronsDownUp className="size-3.5" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t('output.collapseAll')}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  disabled={!activeId || lines.length === 0}
                  onClick={() => {
                    if (!activeId) return
                    outputChannelService.getChannel(activeId)?.clear()
                  }}
                  aria-label={t('output.clear')}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{t('output.clear')}</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      </div>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto bg-background"
        aria-live="polite"
        onScroll={(event) => {
          const element = event.currentTarget
          stickToBottomRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 48
        }}
      >
        {lines.length > 0 ? (
          <div className="pb-px">
            {lines.map((line, index) => (
              <OutputLogRow
                key={line.id}
                line={line}
                isLast={index === lines.length - 1}
                collapseEpoch={collapseEpoch}
              />
            ))}
          </div>
        ) : (
          <OutputEmptyState />
        )}
      </div>
    </section>
  )
}

export function registerOutputPanel(): void {
  outputChannelService.createChannel('4D Language Server', LSP_OUTPUT_CHANNEL_ID)
  const panelViewTitles = new Map(useWorkbenchStore.getState().panelViewTitles)
  panelViewTitles.set('workbench.output', 'Output')
  useWorkbenchStore.setState({ panelViewTitles })
}
