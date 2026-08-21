import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Markdown,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@4d/ui'
import {
  Handle,
  type NodeProps,
  NodeResizer,
  Position,
  useUpdateNodeInternals,
} from '@xyflow/react'
import {
  Ban,
  Circle,
  CircleDot,
  Info,
  Loader2,
  MoreHorizontal,
  Pause,
  Power,
  Trash2,
} from 'lucide-react'
import { memo, type ReactNode, useEffect, useState } from 'react'
import { ObjectTree } from '~/components/Console/ObjectTree'
import { useTranslation } from '~/i18n'
import { FLOW_NODE_ACCENT, FLOW_NODE_ICONS, flowNodeTypeLabelKey } from '~/lib/flows/node-meta'
import { flowNodeMainConfig } from '~/lib/flows/node-summary'
import { NOTE_NODE_MIN_HEIGHT, NOTE_NODE_MIN_WIDTH } from '~/lib/flows/note-size'
import { defaultPortsForType, portRuntimeValue } from '~/lib/flows/ports'
import type { FlowNodeRunStatus, FlowNodeType, FlowPort } from '~/lib/flows/types'
import { useFlowRun, useFlowsStore } from '~/store/flows'
import { useFlowCanvasNodeActions } from './FlowCanvasNodeActions'

export type FlowCanvasNodeData = {
  name: string
  color?: string
  disabled?: boolean
  breakpoint?: boolean
  nodeType: FlowNodeType
  runStatus?: FlowNodeRunStatus
  inputs?: FlowPort[]
  outputs?: FlowPort[]
  config?: Record<string, unknown>
  notes?: string
  selected?: boolean
}

const HANDLE_BASE =
  '!h-2.5 !w-2.5 !border-2 !border-background !bg-muted-foreground hover:!bg-primary'

type Translate = (key: string, params?: Record<string, string | number>) => string

const CONFIG_FIELD_I18N: Record<string, string> = {
  method: 'flows.httpMethod',
  path: 'flows.httpPath',
  url: 'flows.httpTarget',
  singleton: 'flows.singletonName',
  dataClass: 'flows.dataClass',
  key: 'flows.entityKey',
  filter: 'flows.queryFilter',
  top: 'flows.queryTop',
  count: 'flows.generateCount',
  expression: 'flows.expression',
  ms: 'flows.delayMs',
  source: 'flows.forSource',
  code: 'flows.evaluateCode',
  message: 'flows.logMessage',
  level: 'flows.logLevel',
  template: 'flows.fileTemplate',
  assignments: 'flows.setAssignments',
  value: 'flows.setAssignments',
  text: 'flows.notes',
}

function configFieldLabel(t: Translate, key: string): string {
  const i18nKey = CONFIG_FIELD_I18N[key]
  if (i18nKey) {
    const label = t(i18nKey)
    if (label !== i18nKey) return label
  }
  const fallbackKey = `flows.configFields.${key}`
  const fallback = t(fallbackKey)
  return fallback === fallbackKey ? key : fallback
}

function portLabel(t: Translate, port: FlowPort): string {
  if (port.label) return port.label
  const key = `flows.ports.${port.name}`
  const translated = t(key)
  return translated === key ? port.name : translated
}

function portDescription(t: Translate, portName: string): string | null {
  const key = `flows.portDocs.${portName}`
  const translated = t(key)
  return translated === key ? null : translated
}

function portAccessPath(nodeId: string, port: FlowPort, direction: 'input' | 'output'): string {
  if (direction === 'input') {
    return `{{nodes.${nodeId}.inputs.${port.name}}}`
  }
  return `{{nodes.${nodeId}.${port.name}}}`
}

function outputHandleClass(nodeType: FlowNodeType, portName: string): string {
  if (portName === 'error') return '!bg-destructive'
  if (nodeType === 'if' && portName === 'true') return '!bg-emerald-500'
  if (nodeType === 'if' && portName === 'false') return '!bg-destructive'
  if (nodeType === 'for' && portName === 'item') return '!bg-cyan-500'
  return FLOW_NODE_ACCENT[nodeType].handle ?? '!bg-muted-foreground'
}

function PortValuePreview({ value, t }: { value: unknown; t: Translate }) {
  if (value === undefined) {
    return <p className="text-[11px] text-muted-foreground">{t('flows.portValuePending')}</p>
  }
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return (
      <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-foreground">
        {value === null ? 'null' : String(value)}
      </pre>
    )
  }
  return (
    <div className="max-h-40 overflow-auto rounded border border-border/50 bg-muted/20 px-1.5 py-1 font-mono text-[11px]">
      <ObjectTree value={value} defaultOpen={false} />
    </div>
  )
}

function PortTooltipBody({
  t,
  nodeId,
  port,
  direction,
  index,
  runtimeValue,
  showRuntime,
}: {
  t: Translate
  nodeId: string
  port: FlowPort
  direction: 'input' | 'output'
  index: number
  runtimeValue?: unknown
  showRuntime?: boolean
}) {
  const label = portLabel(t, port)
  const description = portDescription(t, port.name)
  const access = portAccessPath(nodeId, port, direction)
  const kind = direction === 'input' ? t('flows.portKindInput') : t('flows.portKindOutput')

  return (
    <div className="space-y-1.5 p-0.5">
      <div className="flex items-center gap-1.5">
        <span className="rounded bg-muted px-1 py-0.5 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
          {kind}
        </span>
        <span className="font-medium text-xs">{label}</span>
      </div>
      {description ? <p className="text-[11px] text-muted-foreground">{description}</p> : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[10px]">
        <dt className="text-muted-foreground">{t('flows.portFieldName')}</dt>
        <dd className="truncate font-mono text-foreground">{port.name}</dd>
        <dt className="text-muted-foreground">{t('flows.portFieldIndex')}</dt>
        <dd className="font-mono text-foreground">{index}</dd>
        <dt className="text-muted-foreground">{t('flows.portFieldAccess')}</dt>
        <dd className="break-all font-mono text-foreground">{access}</dd>
      </dl>
      {showRuntime ? (
        <div className="space-y-1 border-border/50 border-t pt-1.5">
          <div className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
            {t('flows.portFieldValue')}
          </div>
          <PortValuePreview value={runtimeValue} t={t} />
        </div>
      ) : null}
    </div>
  )
}

function PortTooltip({
  children,
  side,
  ...body
}: {
  children: ReactNode
  side: 'left' | 'right'
  t: Translate
  nodeId: string
  port: FlowPort
  direction: 'input' | 'output'
  index: number
  runtimeValue?: unknown
  showRuntime?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={8}
        className={cn('p-2', body.showRuntime ? 'max-w-[320px]' : 'max-w-[260px]')}
      >
        <PortTooltipBody {...body} />
      </TooltipContent>
    </Tooltip>
  )
}

function NodeTypeIcon({
  t,
  nodeId,
  typeLabel,
  nodeType,
  config,
  notes,
  Icon,
  chipClassName,
}: {
  t: Translate
  nodeId: string
  typeLabel: string
  nodeType: FlowNodeType
  config?: Record<string, unknown>
  notes?: string
  Icon: (typeof FLOW_NODE_ICONS)[FlowNodeType]
  chipClassName: string
}) {
  const fields = flowNodeMainConfig(nodeType, config, notes)
  const noteMarkdown =
    nodeType === 'note' ? (fields.find((f) => f.key === 'text')?.value ?? notes ?? '').trim() : ''

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'nodrag nopan group/icon relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
            chipClassName
          )}
          aria-label={t('flows.viewNodeConfig')}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Icon
            className="h-3.5 w-3.5 transition-opacity duration-150 group-hover/icon:opacity-0"
            aria-hidden
          />
          <Info
            className="pointer-events-none absolute h-3.5 w-3.5 opacity-0 transition-opacity duration-150 group-hover/icon:opacity-100"
            aria-hidden
          />
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={6}
        className={cn('p-2.5', noteMarkdown ? 'max-w-[360px]' : 'max-w-[280px]')}
      >
        <div className="space-y-1.5">
          <div className="font-medium text-[11px] text-foreground">{typeLabel}</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 text-[11px]">
            <div className="contents">
              <dt className="text-muted-foreground">{t('flows.blockId')}</dt>
              <dd className="break-all font-mono text-foreground">{nodeId}</dd>
            </div>
            {noteMarkdown
              ? null
              : fields.map(({ key, value }) => (
                  <div key={key} className="contents">
                    <dt className="text-muted-foreground">{configFieldLabel(t, key)}</dt>
                    <dd className="break-all font-mono text-foreground">
                      {value.length > 200 ? `${value.slice(0, 199)}…` : value}
                    </dd>
                  </div>
                ))}
          </dl>
          {noteMarkdown ? (
            <div className="max-h-64 overflow-auto border-border/50 border-t pt-1.5 text-left">
              <Markdown density="compact">{noteMarkdown}</Markdown>
            </div>
          ) : null}
          {!noteMarkdown && fields.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">{t('flows.emptyNodeConfig')}</p>
          ) : null}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

function NodeHoverActions({
  nodeId,
  nodeType,
  disabled,
  breakpoint,
}: {
  nodeId: string
  nodeType: FlowNodeType
  disabled?: boolean
  breakpoint?: boolean
}) {
  const { t } = useTranslation()
  const actions = useFlowCanvasNodeActions()
  const [open, setOpen] = useState(false)
  if (!actions) return null

  const isBoundary = nodeType === 'manual' || nodeType === 'end'
  const enableLabel = disabled ? t('flows.enableNode') : t('flows.disableNode')
  const breakpointLabel = breakpoint ? t('flows.removeBreakpoint') : t('flows.addBreakpoint')

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            'nodrag nopan absolute top-1/2 right-0 z-10 h-6 w-6 -translate-y-1/2 text-muted-foreground',
            'bg-card hover:bg-card hover:text-foreground',
            'transition-opacity duration-150',
            open
              ? 'opacity-100'
              : 'pointer-events-none opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100'
          )}
          aria-label={t('flows.nodeActions')}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={4}
        className="nodrag nopan w-48"
        onClick={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuItem
          className="gap-2"
          onSelect={() => actions.setNodeDisabled(nodeId, !disabled)}
        >
          {disabled ? <Power className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
          {enableLabel}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2"
          onSelect={() => actions.setNodeBreakpoint(nodeId, !breakpoint)}
        >
          {breakpoint ? (
            <CircleDot className="h-3.5 w-3.5 text-red-500" />
          ) : (
            <Circle className="h-3.5 w-3.5" />
          )}
          {breakpointLabel}
        </DropdownMenuItem>
        {isBoundary ? null : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
              onSelect={() => actions.requestDeleteNode(nodeId)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('flows.deleteNode')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const FlowCanvasNode = memo(function FlowCanvasNode({
  id,
  data,
  selected,
}: NodeProps & { data: FlowCanvasNodeData }) {
  const { t } = useTranslation()
  const updateNodeInternals = useUpdateNodeInternals()
  const flowRun = useFlowRun()
  const followCurrentStep = useFlowsStore((s) => s.followCurrentStep)
  const run = data.runStatus
  const defaults = defaultPortsForType(data.nodeType)
  const inputs = data.inputs?.length ? data.inputs : defaults.inputs
  const outputs = data.outputs?.length ? data.outputs : defaults.outputs
  const Icon = FLOW_NODE_ICONS[data.nodeType]
  const accent = FLOW_NODE_ACCENT[data.nodeType]
  const typeLabel = t(flowNodeTypeLabelKey(data.nodeType))
  const title = data.name?.trim() || typeLabel
  const isNote = data.nodeType === 'note'
  const isCompact = isNote || data.nodeType === 'log'
  const isStart = data.nodeType === 'manual'
  const isEnd = data.nodeType === 'end'
  const hasPorts = inputs.length > 0 || outputs.length > 0
  const noteMarkdown =
    data.nodeType === 'note'
      ? ((typeof data.config?.text === 'string' && data.config.text) || data.notes || '').trim()
      : ''
  const showBody = hasPorts || isStart || isEnd || Boolean(noteMarkdown)
  const nodeResult = flowRun?.nodeOutputs?.[id]
  const runInFlight =
    flowRun?.status === 'running' ||
    flowRun?.status === 'paused' ||
    flowRun?.status === 'pausing' ||
    flowRun?.status === 'stopping'
  const isCurrentStep = followCurrentStep && runInFlight && flowRun?.currentNodeId === id
  const showPortRuntime =
    Boolean(data.breakpoint) ||
    run === 'paused' ||
    (flowRun?.status === 'paused' && flowRun.currentNodeId === id)

  const inputPortNames = inputs.map((p) => p.name).join(',')
  const outputPortNames = outputs.map((p) => p.name).join(',')

  useEffect(() => {
    // Referenced so Biome keeps these deps (handles must refresh when ports change).
    void inputPortNames
    void outputPortNames
    updateNodeInternals(id)
  }, [id, updateNodeInternals, inputPortNames, outputPortNames])

  const atBreakpointPause =
    run === 'paused' &&
    data.breakpoint &&
    flowRun?.pauseReason === 'breakpoint' &&
    flowRun.currentNodeId === id

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-lg border bg-card shadow-sm',
        isNote
          ? 'flex h-full min-h-0 w-full min-w-0 flex-col'
          : isCompact
            ? 'min-w-[140px] max-w-[220px]'
            : 'min-w-[180px] max-w-[260px]',
        selected && 'border-primary ring-2 ring-primary/35',
        data.disabled && 'opacity-50',
        run === 'running' && 'border-primary/60',
        run === 'done' && 'border-emerald-500/50',
        run === 'error' && 'border-destructive',
        run === 'paused' && !atBreakpointPause && 'ring-2 ring-amber-500/70',
        atBreakpointPause &&
          'z-10 border-red-500/70 ring-2 ring-red-500/60 ring-offset-1 ring-offset-background',
        run === 'skipped' && !isNote && 'opacity-40',
        isNote && 'border-amber-500/35 bg-background',
        isCurrentStep &&
          !atBreakpointPause &&
          'z-10 border-primary shadow-md ring-2 ring-primary/55 ring-offset-1 ring-offset-background'
      )}
      style={
        data.color && !selected && !isCurrentStep && !atBreakpointPause
          ? { borderColor: data.color }
          : undefined
      }
      aria-current={isCurrentStep || run === 'running' || atBreakpointPause ? 'step' : undefined}
    >
      {isNote ? (
        <NodeResizer
          isVisible={selected}
          minWidth={NOTE_NODE_MIN_WIDTH}
          minHeight={NOTE_NODE_MIN_HEIGHT}
          color="var(--primary)"
          handleClassName="!h-2.5 !w-2.5 !rounded-sm !border-primary !bg-background"
          lineClassName="!border-primary/35"
        />
      ) : null}
      <div
        className={cn('pointer-events-none absolute inset-y-0 left-0 w-1 rounded-l-lg', accent.bar)}
        aria-hidden
      />

      <div
        className={cn(
          'relative shrink-0 border-border/50 pl-3',
          showBody ? 'border-b' : '',
          isCompact ? 'py-1 pr-2' : 'py-2 pr-2'
        )}
      >
        <div className="flex items-center gap-2">
          {run === 'running' ? (
            <div
              role="img"
              className={cn(
                'nodrag nopan flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                accent.chip
              )}
              aria-label={t('flows.run')}
              title={t('flows.run')}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden />
            </div>
          ) : run === 'paused' ? (
            <div
              role="img"
              className={cn(
                'nodrag nopan flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                data.breakpoint && flowRun?.pauseReason === 'breakpoint'
                  ? 'border-red-500/50 bg-red-500/15'
                  : 'border-amber-500/40 bg-amber-500/10',
                accent.chip
              )}
              aria-label={
                data.breakpoint && flowRun?.pauseReason === 'breakpoint'
                  ? t('flows.statusBreakpoint')
                  : t('flows.pause')
              }
              title={
                data.breakpoint && flowRun?.pauseReason === 'breakpoint'
                  ? t('flows.breakpointHitHint', { name: title })
                  : t('flows.pause')
              }
            >
              {data.breakpoint && flowRun?.pauseReason === 'breakpoint' ? (
                <CircleDot
                  className="h-3.5 w-3.5 fill-red-500 text-red-600 dark:text-red-400"
                  aria-hidden
                />
              ) : (
                <Pause
                  className="h-3.5 w-3.5 fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400"
                  aria-hidden
                />
              )}
            </div>
          ) : (
            <NodeTypeIcon
              t={t}
              nodeId={id}
              typeLabel={typeLabel}
              nodeType={data.nodeType}
              config={data.config}
              notes={data.notes}
              Icon={Icon}
              chipClassName={accent.chip}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-[12px] text-foreground leading-tight">
              {title}
            </div>
            <div className="truncate font-mono text-[10px] text-muted-foreground leading-tight">
              {id}
              {!isCompact && title !== typeLabel ? (
                <span className="font-sans text-muted-foreground/70"> · {typeLabel}</span>
              ) : null}
            </div>
          </div>
          {data.breakpoint ? (
            <span
              className={cn(
                'shrink-0 rounded-full bg-red-500',
                atBreakpointPause
                  ? 'flex h-5 items-center gap-1 px-1.5 font-medium text-[9px] text-white'
                  : 'h-2 w-2'
              )}
              title={
                atBreakpointPause
                  ? t('flows.breakpointHitHint', { name: title })
                  : t('flows.breakpoint')
              }
              role="img"
              aria-label={
                atBreakpointPause
                  ? t('flows.breakpointHitHint', { name: title })
                  : t('flows.breakpoint')
              }
            >
              {atBreakpointPause ? t('flows.breakpoint') : null}
            </span>
          ) : null}
        </div>
        <NodeHoverActions
          nodeId={id}
          nodeType={data.nodeType}
          disabled={data.disabled}
          breakpoint={data.breakpoint}
        />
      </div>

      {showBody ? (
        <div
          className={cn(
            'pr-2.5 pl-3',
            noteMarkdown && !hasPorts
              ? cn('nowheel min-h-0 flex-1 overflow-y-auto', isCompact ? 'py-1' : 'py-2')
              : cn('flex items-start justify-between gap-2', isCompact ? 'py-1' : 'py-1.5')
          )}
        >
          {noteMarkdown && !hasPorts ? (
            <div className="text-left">
              <Markdown density="dense">{noteMarkdown}</Markdown>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 flex-col justify-center gap-0">
                {inputs.map((port, i) => {
                  const runtimeProps = {
                    showRuntime: showPortRuntime,
                    runtimeValue: portRuntimeValue(nodeResult, 'input', port, i),
                  }
                  return (
                    <div key={`in-${port.name}`} className="relative flex h-5 items-center">
                      <PortTooltip
                        side="left"
                        t={t}
                        nodeId={id}
                        port={port}
                        direction="input"
                        index={i}
                        {...runtimeProps}
                      >
                        <Handle
                          type="target"
                          position={Position.Left}
                          id={port.name}
                          aria-label={portLabel(t, port)}
                          className={cn(HANDLE_BASE, '!-left-1.5')}
                        />
                      </PortTooltip>
                      <PortTooltip
                        side="left"
                        t={t}
                        nodeId={id}
                        port={port}
                        direction="input"
                        index={i}
                        {...runtimeProps}
                      >
                        <span className="flex h-5 min-w-0 cursor-default items-center truncate text-left text-[10px] text-muted-foreground leading-none hover:text-foreground">
                          {portLabel(t, port)}
                        </span>
                      </PortTooltip>
                    </div>
                  )
                })}
                {isStart && inputs.length === 0 ? (
                  <div className="flex h-5 items-center text-[10px] text-muted-foreground">
                    {t('flows.startHint')}
                  </div>
                ) : inputs.length === 0 && data.nodeType !== 'note' ? (
                  <div className="flex h-5 items-center text-[10px] text-muted-foreground">
                    {t('flows.inputSourceHint')}
                  </div>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-col items-end justify-center gap-0">
                {outputs.map((port, i) => {
                  const runtimeProps = {
                    showRuntime: showPortRuntime,
                    runtimeValue: portRuntimeValue(nodeResult, 'output', port, i),
                  }
                  return (
                    <div
                      key={`out-${port.name}`}
                      className="relative flex h-5 w-full items-center justify-end"
                    >
                      <PortTooltip
                        side="right"
                        t={t}
                        nodeId={id}
                        port={port}
                        direction="output"
                        index={i}
                        {...runtimeProps}
                      >
                        <span className="flex h-5 min-w-0 cursor-default items-center justify-end truncate text-right text-[10px] text-muted-foreground leading-none hover:text-foreground">
                          {portLabel(t, port)}
                        </span>
                      </PortTooltip>
                      <PortTooltip
                        side="right"
                        t={t}
                        nodeId={id}
                        port={port}
                        direction="output"
                        index={i}
                        {...runtimeProps}
                      >
                        <Handle
                          type="source"
                          position={Position.Right}
                          id={port.name}
                          aria-label={portLabel(t, port)}
                          className={cn(
                            HANDLE_BASE,
                            '!-right-1.5',
                            outputHandleClass(data.nodeType, port.name)
                          )}
                        />
                      </PortTooltip>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
})
