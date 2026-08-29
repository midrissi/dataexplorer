import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronDown, ChevronsDownUp, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { extensionHasMessage, translateExtensionMessage } from '../services/extension-i18n'
import {
  LSP_OUTPUT_CHANNEL_ID,
  outputChannelService,
  useOutputChannelState,
} from '../services/output-channel-service'
import { OutputEmptyState } from './output-empty-state'
import { OutputLogRow } from './output-log-row'
import { useWorkbenchStore } from './workbench-store'

function outputChannelLabel(id: string, storedName: string, t: (key: string) => string): string {
  if (id === LSP_OUTPUT_CHANNEL_ID) return t('output.channel.lsp')
  if (id === 'git' && extensionHasMessage('4d.git', 'output.channel')) {
    return translateExtensionMessage('4d.git', 'output.channel')
  }
  if (id === 'git-blame' && extensionHasMessage('4d.git', 'output.channelBlame')) {
    return translateExtensionMessage('4d.git', 'output.channelBlame')
  }
  return storedName
}

export function OutputPanelView() {
  const { t } = useIdeTranslation()
  const { channels, selectedChannelIds } = useOutputChannelState()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const [collapseEpoch, setCollapseEpoch] = useState(0)
  const channelEntries = [...channels.entries()]
  const selectedSet = useMemo(() => new Set(selectedChannelIds), [selectedChannelIds])

  // Fresh merge each render — store subscription already re-renders on append/selection.
  const lines = outputChannelService.getMergedLines()
  const hasPayloadLines = lines.some((line) => line.payload !== undefined)
  const showChannel = selectedChannelIds.length > 1

  const triggerLabel = (() => {
    if (selectedChannelIds.length === 0) return t('output.channelPlaceholder')
    if (selectedChannelIds.length === 1) {
      return (
        outputChannelLabel(
          selectedChannelIds[0],
          channels.get(selectedChannelIds[0])?.name ?? '',
          t
        ) || t('output.channelPlaceholder')
      )
    }
    return t('output.channelsSelected', { count: String(selectedChannelIds.length) })
  })()

  useEffect(() => {
    if (!stickToBottomRef.current || lines.length === 0) return
    const node = scrollRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [lines.length])

  return (
    <section className="flex h-full min-h-0 flex-col bg-background" aria-label={t('output.title')}>
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 bg-muted/20 px-2">
        <div className="flex min-w-0 items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(
                  'h-6 max-w-56 justify-between gap-1 px-2 font-normal text-xs',
                  'border-border/80 bg-background shadow-none'
                )}
                aria-label={t('output.channelPlaceholder')}
              >
                <span className="min-w-0 truncate">{triggerLabel}</span>
                <ChevronDown className="size-3 shrink-0 opacity-60" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-48">
              {channelEntries.map(([id, channel]) => (
                <DropdownMenuCheckboxItem
                  key={id}
                  checked={selectedSet.has(id)}
                  onCheckedChange={(checked) => {
                    outputChannelService.setChannelSelected(id, checked === true)
                  }}
                  onSelect={(event) => event.preventDefault()}
                  className="text-xs"
                >
                  {outputChannelLabel(id, channel.name, t)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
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
                  disabled={selectedChannelIds.length === 0 || lines.length === 0}
                  onClick={() => outputChannelService.clearSelectedChannels()}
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
                key={`${line.channelId}:${line.id}:${collapseEpoch}`}
                line={line}
                isLast={index === lines.length - 1}
                showChannel={showChannel}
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
