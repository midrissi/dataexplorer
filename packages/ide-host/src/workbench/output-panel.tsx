import type { ViewPaneProps } from '@4d/ide-extension-api'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import { Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import {
  LSP_OUTPUT_CHANNEL_ID,
  outputChannelService,
  useOutputChannelState,
} from '../services/output-channel-service'
import { useWorkbenchStore } from './workbench-store'

export function OutputPanelView(_props: ViewPaneProps) {
  const { channels, activeChannelId } = useOutputChannelState()
  const scrollRef = useRef<HTMLPreElement>(null)
  const activeId = activeChannelId ?? channels.keys().next().value ?? null
  const activeChannel = activeId ? channels.get(activeId) : undefined

  useEffect(() => {
    const node = scrollRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [activeChannel?.lines.length, activeId])

  const channelEntries = [...channels.entries()]

  return (
    <div className="flex h-full flex-col bg-background text-xs">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-2">
        <Select
          value={activeId ?? undefined}
          onValueChange={(value) => outputChannelService.setActiveChannel(value)}
        >
          <SelectTrigger className="h-6 w-48 text-xs">
            <SelectValue placeholder="Output channel" />
          </SelectTrigger>
          <SelectContent>
            {channelEntries.map(([id, channel]) => (
              <SelectItem key={id} value={id} className="text-xs">
                {channel.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 gap-1 px-2 text-xs"
          disabled={!activeId}
          onClick={() => {
            if (!activeId) return
            outputChannelService.getChannel(activeId)?.clear()
          }}
        >
          <Trash2 className="size-3" />
          Clear
        </Button>
        <span className="ml-auto text-muted-foreground">
          {activeChannel ? `${activeChannel.lines.length} lines` : ''}
        </span>
      </div>
      <pre
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto p-2 font-mono text-[11px] leading-relaxed text-foreground"
      >
        {activeChannel && activeChannel.lines.length > 0
          ? activeChannel.lines.join('\n')
          : 'No output yet.'}
      </pre>
    </div>
  )
}

export function registerOutputPanel(): void {
  outputChannelService.createChannel('4D Language Server', LSP_OUTPUT_CHANNEL_ID)
  const panelViewTitles = new Map(useWorkbenchStore.getState().panelViewTitles)
  panelViewTitles.set('workbench.output', 'Output')
  useWorkbenchStore.setState({ panelViewTitles })
}
