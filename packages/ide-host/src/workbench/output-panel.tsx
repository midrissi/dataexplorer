import {
  Button,
  ClickToCopy,
  cn,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronDown, ChevronsDownUp, Copy, Trash2 } from 'lucide-react'
import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { extensionHasMessage, translateExtensionMessage } from '../services/extension-i18n'
import {
  LSP_OUTPUT_CHANNEL_ID,
  type OutputDisplayLine,
  outputChannelService,
  useOutputChannelState,
} from '../services/output-channel-service'
import { formatOutputLinesForCopy } from '../services/output-format'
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

function lineKey(line: OutputDisplayLine): string {
  return `${line.channelId}:${line.id}`
}

async function copySilently(text: string): Promise<void> {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Clipboard may be denied; keep silent.
  }
}

type ContextMenuState = {
  x: number
  y: number
  /** Line under the cursor when the menu opened. */
  lineKey: string
}

export function OutputPanelView() {
  const { t } = useIdeTranslation()
  const { channels, selectedChannelIds } = useOutputChannelState()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const anchorKeyRef = useRef<string | null>(null)
  const [collapseEpoch, setCollapseEpoch] = useState(0)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set())
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const channelEntries = [...channels.entries()]
  const selectedSet = useMemo(() => new Set(selectedChannelIds), [selectedChannelIds])

  // Fresh merge each render — store subscription already re-renders on append/selection.
  const lines = outputChannelService.getMergedLines()
  const hasPayloadLines = lines.some((line) => line.payload !== undefined)
  const showChannel = selectedChannelIds.length > 1
  const lineKeys = useMemo(() => lines.map(lineKey), [lines])
  const lineByKey = useMemo(() => {
    const map = new Map<string, OutputDisplayLine>()
    for (const line of lines) map.set(lineKey(line), line)
    return map
  }, [lines])

  // Drop selection entries that no longer exist (clear / trim).
  useEffect(() => {
    setSelectedKeys((prev) => {
      if (prev.size === 0) return prev
      const next = new Set<string>()
      for (const key of prev) {
        if (lineByKey.has(key)) next.add(key)
      }
      return next.size === prev.size ? prev : next
    })
  }, [lineByKey])

  const selectedLines = useMemo(() => {
    if (selectedKeys.size === 0) return []
    return lines.filter((line) => selectedKeys.has(lineKey(line)))
  }, [lines, selectedKeys])

  const copyText = useMemo(() => {
    const source = selectedLines.length > 0 ? selectedLines : lines
    return formatOutputLinesForCopy(source, { includeChannel: showChannel })
  }, [selectedLines, lines, showChannel])

  const copyTooltip =
    selectedLines.length > 0
      ? t('output.copySelected', { count: String(selectedLines.length) })
      : t('output.copyAll')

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

  const selectWithModifiers = useCallback(
    (key: string, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => {
      const additive = event.metaKey || event.ctrlKey
      const range = event.shiftKey

      if (range && anchorKeyRef.current) {
        const anchorIndex = lineKeys.indexOf(anchorKeyRef.current)
        const targetIndex = lineKeys.indexOf(key)
        if (anchorIndex >= 0 && targetIndex >= 0) {
          const start = Math.min(anchorIndex, targetIndex)
          const end = Math.max(anchorIndex, targetIndex)
          setSelectedKeys((prev) => {
            const next = additive ? new Set(prev) : new Set<string>()
            for (let i = start; i <= end; i++) {
              const item = lineKeys[i]
              if (item) next.add(item)
            }
            return next
          })
          return
        }
      }

      if (additive) {
        setSelectedKeys((prev) => {
          const next = new Set(prev)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
        anchorKeyRef.current = key
        return
      }

      setSelectedKeys(new Set([key]))
      anchorKeyRef.current = key
    },
    [lineKeys]
  )

  const selectAll = useCallback(() => {
    setSelectedKeys(new Set(lineKeys))
    anchorKeyRef.current = lineKeys[lineKeys.length - 1] ?? null
  }, [lineKeys])

  const clearSelection = useCallback(() => {
    setSelectedKeys(new Set())
    anchorKeyRef.current = null
  }, [])

  const copySelectionOrAll = useCallback(() => {
    void copySilently(copyText)
  }, [copyText])

  const onListKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        selectAll()
        return
      }
      if (mod && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        copySelectionOrAll()
        return
      }
      if (event.key === 'Escape') {
        if (selectedKeys.size === 0) return
        event.preventDefault()
        clearSelection()
      }
    },
    [selectAll, copySelectionOrAll, clearSelection, selectedKeys.size]
  )

  const openContextMenu = useCallback(
    (key: string, event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (!selectedKeys.has(key)) {
        setSelectedKeys(new Set([key]))
        anchorKeyRef.current = key
      }
      setContextMenu({ x: event.clientX, y: event.clientY, lineKey: key })
    },
    [selectedKeys]
  )

  const closeContextMenu = useCallback(() => setContextMenu(null), [])

  const contextCopyLines = useMemo(() => {
    if (!contextMenu) return []
    if (selectedKeys.size > 0) return selectedLines
    const line = lineByKey.get(contextMenu.lineKey)
    return line ? [line] : []
  }, [contextMenu, selectedKeys.size, selectedLines, lineByKey])

  return (
    <section className="bg-background flex h-full min-h-0 flex-col" aria-label={t('output.title')}>
      <div className="bg-muted/20 flex h-8 shrink-0 items-center justify-between gap-2 px-2">
        <div className="flex min-w-0 items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(
                  'h-6 max-w-56 justify-between gap-1 px-2 text-xs font-normal',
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
          <span className="bg-muted text-muted-foreground rounded px-1.5 py-px text-[10px] tabular-nums">
            {lines.length}
          </span>
        </div>
        <TooltipProvider>
          <div className="flex items-center gap-0.5">
            {lines.length === 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6"
                disabled
                aria-label={t('output.copyAll')}
              >
                <Copy className="size-3.5" aria-hidden />
              </Button>
            ) : (
              <ClickToCopy
                value={copyText}
                tooltipLabel={copyTooltip}
                tooltipCopiedLabel={t('output.copied')}
                className={cn(
                  'inline-flex size-6 items-center justify-center rounded-md',
                  'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
                aria-label={copyTooltip}
              >
                <Copy className="size-3.5" aria-hidden />
              </ClickToCopy>
            )}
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
                  onClick={() => {
                    clearSelection()
                    outputChannelService.clearSelectedChannels()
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
        tabIndex={0}
        role="listbox"
        aria-multiselectable
        aria-label={t('output.title')}
        className="bg-background focus-visible:ring-ring/40 min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-inset"
        aria-live="polite"
        onScroll={(event) => {
          const element = event.currentTarget
          stickToBottomRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 48
        }}
        onKeyDown={onListKeyDown}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('[data-output-line]')) return
          clearSelection()
        }}
      >
        {lines.length > 0 ? (
          <div className="min-h-full pb-px">
            {lines.map((line, index) => {
              const key = lineKey(line)
              return (
                <OutputLogRow
                  key={`${key}:${collapseEpoch}`}
                  line={line}
                  isLast={index === lines.length - 1}
                  showChannel={showChannel}
                  selected={selectedKeys.has(key)}
                  onSelect={(event) => {
                    selectWithModifiers(key, event)
                    scrollRef.current?.focus()
                  }}
                  onContextMenu={(event) => openContextMenu(key, event)}
                />
              )
            })}
          </div>
        ) : (
          <OutputEmptyState />
        )}
      </div>

      <DropdownMenu
        open={contextMenu !== null}
        onOpenChange={(open) => !open && closeContextMenu()}
      >
        <DropdownMenuContent
          style={{
            position: 'fixed',
            left: contextMenu?.x ?? 0,
            top: contextMenu?.y ?? 0,
          }}
          className="min-w-44"
          collisionPadding={12}
          avoidCollisions
        >
          <DropdownMenuItem
            className="flex items-center gap-2"
            disabled={contextCopyLines.length === 0}
            onClick={() => {
              void copySilently(
                formatOutputLinesForCopy(contextCopyLines, { includeChannel: showChannel })
              )
              closeContextMenu()
            }}
          >
            <Copy className="size-4 shrink-0" aria-hidden />
            {contextCopyLines.length > 1
              ? t('output.copySelected', { count: String(contextCopyLines.length) })
              : t('output.copy')}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="flex items-center gap-2"
            disabled={lines.length === 0}
            onClick={() => {
              void copySilently(formatOutputLinesForCopy(lines, { includeChannel: showChannel }))
              closeContextMenu()
            }}
          >
            <Copy className="size-4 shrink-0" aria-hidden />
            {t('output.copyAll')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="flex items-center gap-2"
            disabled={lines.length === 0}
            onClick={() => {
              selectAll()
              closeContextMenu()
            }}
          >
            {t('output.selectAll')}
          </DropdownMenuItem>
          {selectedKeys.size > 0 ? (
            <DropdownMenuItem
              className="flex items-center gap-2"
              onClick={() => {
                clearSelection()
                closeContextMenu()
              }}
            >
              {t('output.clearSelection')}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </section>
  )
}

export function registerOutputPanel(): void {
  outputChannelService.createChannel('4D Language Server', LSP_OUTPUT_CHANNEL_ID)
  const panelViewTitles = new Map(useWorkbenchStore.getState().panelViewTitles)
  panelViewTitles.set('workbench.output', 'Output')
  useWorkbenchStore.setState({ panelViewTitles })
}
