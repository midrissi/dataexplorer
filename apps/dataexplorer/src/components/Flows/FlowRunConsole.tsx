import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  Input,
  ScrollArea,
  SegmentedControl,
  type SegmentedControlOption,
  useToast,
} from '@4d/ui'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import {
  ArrowDownToLine,
  ChevronsDownUp,
  Copy,
  CornerDownLeft,
  Eraser,
  Eye,
  Loader2,
  Play,
  Plus,
} from 'lucide-react'
import type * as MonacoEditor from 'monaco-editor'
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { CopyLineButton } from '~/components/Console/CopyLineButton'
import { TerminalOutputRow } from '~/components/Terminal/TerminalOutputRow'
import { TerminalResultCell } from '~/components/Terminal/TerminalResultCell'
import { useScrollLogItemOnExpand } from '~/hooks/use-scroll-log-item-on-expand'
import { useTranslation } from '~/i18n'
import {
  buildEvaluateExtraLib,
  buildRunEvaluateBindings,
  EVALUATE_EXTRALIB,
  runEvaluateCode,
} from '~/lib/flows'
import { type DryRunLogPayload, isDryRunLogPayload } from '~/lib/flows/dry-run-log'
import { resolveFlowLogDisplay } from '~/lib/flows/log-display'
import type { FlowRunLogEntry, FlowRunState } from '~/lib/flows/types'
import type { FlowWatchExpression } from '~/lib/flows/ui-state'
import { isVerboseNodeLogPayload, type VerboseNodeLogPayload } from '~/lib/flows/verbose-log'
import { retainLastLogEntries } from '~/lib/log-retention'
import { isMobileShell } from '~/lib/platform'
import { getFlowsUi, saveFlowsUi } from '~/lib/storage'
import { clipboardTextForOutputCell, formatTerminalResult } from '~/lib/terminal'
import type { TerminalLogLevel } from '~/lib/terminal/execute-snippet'
import { useActiveFlow, useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'
import { useCodeEditorPrefs, useFlowLogsLimit, useUpdateCodeEditorPrefs } from '~/store/settings'
import type { TerminalOutputCell } from '~/store/terminal'
import { FlowDebugStatus } from './FlowDebugToolbar'
import { FlowDryRunLogMessage } from './FlowDryRunLogMessage'
import { FlowVerboseLogMessage } from './FlowVerboseLogMessage'
import { FlowWatchRow, type FlowWatchValue } from './FlowWatchRow'

const LINE_PX = 18
const PAD_Y = 4
const MAX_LINES = 6
/** Shared mono size for watches + console feed. */
const CONSOLE_TEXT = 'font-mono text-[11px] leading-tight'
const EVAL_CHIPS = ['inputs.in', 'vars', 'nodes'] as const
type DebugPane = 'log' | 'watches'

function feedScroller(root: HTMLDivElement | null): HTMLElement | null {
  if (!root) return null
  return (root.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement | null) ?? root
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `w-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function lineCountOf(draft: string): number {
  if (!draft) return 1
  return draft.split('\n').length
}

function heightForLines(lines: number): number {
  const visible = Math.min(MAX_LINES, Math.max(1, lines))
  return visible * LINE_PX + PAD_Y * 2
}

function toTerminalLogLevel(level: FlowRunLogEntry['level']): TerminalLogLevel {
  if (level === 'error') return 'error'
  if (level === 'warn') return 'warn'
  if (level === 'info') return 'info'
  return 'log'
}

type FeedCell = TerminalOutputCell & {
  /** Optional label shown before a JSON tree (e.g. "Info status:"). */
  labelPrefix?: string
  nodeId?: string | null
  dryRun?: DryRunLogPayload
  verbose?: VerboseNodeLogPayload
}

function flowLogToCell(entry: FlowRunLogEntry): FeedCell {
  const logLevel = toTerminalLogLevel(entry.level)
  if (isVerboseNodeLogPayload(entry.data)) {
    return {
      id: entry.id,
      timestamp: entry.at,
      kind: 'log',
      logLevel,
      nodeId: entry.nodeId,
      verbose: entry.data,
      formatted: formatTerminalResult(entry.data),
    }
  }
  if (isDryRunLogPayload(entry.data)) {
    return {
      id: entry.id,
      timestamp: entry.at,
      kind: 'log',
      logLevel,
      nodeId: entry.nodeId,
      dryRun: entry.data,
      formatted: formatTerminalResult(entry.data),
    }
  }
  const display = resolveFlowLogDisplay(entry)
  const labelPrefix = [entry.nodeId ? `[${entry.nodeId}]` : null, display.prefix || null]
    .filter(Boolean)
    .join(' ')

  if (display.value !== undefined && typeof display.value === 'object' && display.value !== null) {
    return {
      id: entry.id,
      timestamp: entry.at,
      kind: 'log',
      logLevel,
      labelPrefix: labelPrefix || undefined,
      formatted: formatTerminalResult(display.value),
    }
  }

  const text =
    display.prefix ||
    (display.value !== undefined ? String(display.value) : entry.message) ||
    entry.message
  return {
    id: entry.id,
    timestamp: entry.at,
    kind: 'log',
    logLevel,
    formatted: formatTerminalResult(entry.nodeId ? `[${entry.nodeId}] ${text}` : text),
  }
}

function formatFeedTimestamp(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(11, 23)
}

function FeedRow({
  cell,
  isFirstOfRun,
  isLast,
}: {
  cell: FeedCell
  isFirstOfRun?: boolean
  isLast?: boolean
}) {
  const mobile = isMobileShell()
  const rowRef = useRef<HTMLLIElement>(null)
  useScrollLogItemOnExpand(Boolean(isLast), rowRef, { isLast: true })
  const rowChrome = cn(
    'group flex min-h-6 items-start gap-1.5 px-1.5 py-0.5',
    mobile && 'min-h-9 py-1',
    isFirstOfRun && 'mt-1.5 border-border/40 border-t border-dashed first:mt-0 first:border-t-0',
    cell.logLevel === 'error' && 'bg-destructive/5'
  )
  const timeEl = (
    <time
      dateTime={new Date(cell.timestamp).toISOString()}
      className="flex h-4 shrink-0 items-center font-mono text-[10px] text-muted-foreground/55 tabular-nums leading-none"
    >
      {formatFeedTimestamp(cell.timestamp)}
    </time>
  )

  if (cell.verbose) {
    return (
      <li ref={rowRef} className={rowChrome}>
        {timeEl}
        <FlowVerboseLogMessage
          nodeId={cell.nodeId ?? null}
          payload={cell.verbose}
          copyText={clipboardTextForOutputCell(cell)}
          isLast={isLast}
        />
      </li>
    )
  }

  if (cell.dryRun) {
    const inspectable = cell.dryRun.action !== 'banner' && cell.dryRun.action !== 'summary'
    return (
      <li ref={rowRef} className={rowChrome}>
        {timeEl}
        <div
          className={cn(
            'flex min-w-0 flex-1 select-text',
            mobile ? 'flex-col gap-0.5' : 'items-start gap-1.5'
          )}
        >
          <FlowDryRunLogMessage
            nodeId={cell.nodeId ?? null}
            payload={cell.dryRun}
            isLast={isLast}
          />
          {inspectable && cell.formatted ? (
            <div className="min-w-0 flex-1 overflow-x-auto">
              <TerminalResultCell formatted={cell.formatted} />
            </div>
          ) : null}
        </div>
        <CopyLineButton text={clipboardTextForOutputCell(cell)} />
      </li>
    )
  }

  if (cell.labelPrefix && cell.formatted) {
    return (
      <li
        ref={rowRef}
        className={cn(
          'group flex min-h-6 items-start gap-1.5 px-1.5 py-0.5',
          mobile && 'min-h-9 py-1',
          isFirstOfRun &&
            'mt-1.5 border-border/40 border-t border-dashed first:mt-0 first:border-t-0',
          cell.logLevel === 'error' && 'bg-destructive/5'
        )}
      >
        {timeEl}
        <span
          className={cn(
            'flex h-4 w-4 shrink-0 items-center justify-center rounded-sm font-semibold text-[10px] leading-none',
            cell.logLevel === 'error'
              ? 'bg-destructive/15 text-destructive'
              : cell.logLevel === 'warn'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
          )}
          aria-hidden
        >
          ◦
        </span>
        <div
          className={cn(
            'flex min-w-0 flex-1 select-text',
            mobile ? 'flex-col gap-0.5' : 'items-start gap-1.5'
          )}
        >
          <span
            className={cn(
              'font-mono text-[11px] text-foreground/85 leading-4',
              mobile ? 'wrap-break-word whitespace-pre-wrap' : 'shrink-0 pt-0.5'
            )}
          >
            {cell.labelPrefix}
          </span>
          <div className="min-w-0 flex-1 overflow-x-auto">
            <TerminalResultCell formatted={cell.formatted} />
          </div>
        </div>
        <CopyLineButton text={clipboardTextForOutputCell(cell)} />
      </li>
    )
  }
  return <TerminalOutputRow ref={rowRef} cell={cell} isFirstOfRun={isFirstOfRun} />
}

function loadWatches(flowId: string): FlowWatchExpression[] {
  return getFlowsUi().watchesByFlowId[flowId] ?? []
}

function persistWatches(flowId: string, watches: FlowWatchExpression[]) {
  const current = getFlowsUi().watchesByFlowId
  saveFlowsUi({
    watchesByFlowId: {
      ...current,
      [flowId]: watches,
    },
  })
}

async function evalExpression(source: string, run: FlowRunState): Promise<FlowWatchValue> {
  const trimmed = source.trim()
  if (!trimmed) return { status: 'idle' }
  const result = await runEvaluateCode(trimmed, buildRunEvaluateBindings(run))
  if (result.ok) return { status: 'ok', value: result.value }
  return { status: 'error', message: result.error }
}

/**
 * Debug dock body: full-height watches column + merged chronological console
 * (flow logs and REPL evaluations) with a terminal-style input while debugging.
 */
export function FlowRunConsole() {
  const { t } = useTranslation()
  const toast = useToast()
  const run = useFlowRun()
  const debugging = useFlowIsRunning()
  const clearLogs = useFlowsStore((s) => s.clearLogs)
  const collapseLogs = useFlowsStore((s) => s.collapseLogs)
  const showDebugger = run?.status === 'paused'
  const mobile = isMobileShell()
  const [debugPane, setDebugPane] = useState<DebugPane>('log')
  const [logMenu, setLogMenu] = useState<{ x: number; y: number } | null>(null)

  const flow = useActiveFlow()
  const flowId = flow?.id
  const prefs = useCodeEditorPrefs()
  const updatePrefs = useUpdateCodeEditorPrefs()
  const flowLogsLimit = useFlowLogsLimit()
  const logsClearSeq = useFlowsStore((s) => s.logsClearSeq)
  const logCollapseSeq = useFlowsStore((s) => s.logCollapseSeq)

  const editorRef = useRef<CodeEditorInstance | null>(null)
  const extraLibRef = useRef<{ dispose: () => void } | null>(null)
  const monacoRef = useRef<typeof MonacoEditor | null>(null)
  const historyRef = useRef<string[]>([])
  const historyCursorRef = useRef(-1)
  const runningRef = useRef(false)
  const outputEndRef = useRef<HTMLDivElement>(null)
  const feedScrollRef = useRef<HTMLDivElement>(null)
  const replInputRef = useRef<HTMLInputElement>(null)
  const stickToBottomRef = useRef(true)
  const runRef = useRef(run)
  const evaluateRef = useRef<(source: string) => Promise<void>>(async () => {})

  const [watches, setWatches] = useState<FlowWatchExpression[]>([])
  const [watchValues, setWatchValues] = useState<Record<string, FlowWatchValue>>({})
  const [draft, setDraft] = useState('')
  const [evaluating, setEvaluating] = useState(false)
  const [evalOutput, setEvalOutput] = useState<FeedCell[]>([])
  const [extraHeight, setExtraHeight] = useState(0)

  const pushEvalCells = (cells: FeedCell | FeedCell[]) => {
    const batch = Array.isArray(cells) ? cells : [cells]
    setEvalOutput((prev) => retainLastLogEntries([...prev, ...batch], flowLogsLimit))
  }

  runRef.current = run

  const lineCount = lineCountOf(draft)
  const multiLine = lineCount > 1
  const contentHeight = heightForLines(Math.max(1, lineCount))
  const inputHeight = Math.min(heightForLines(MAX_LINES), contentHeight + extraHeight)
  const canRun = showDebugger && Boolean(run) && !evaluating && draft.trim().length > 0

  const feed = useMemo((): FeedCell[] => {
    const fromLogs = (run?.log ?? []).map(flowLogToCell)
    const merged = [...fromLogs, ...evalOutput]
    // Stable sort by time only — equal timestamps keep emission / append order
    // (for→log can finish many lines in the same ms; sorting by random ids scrambled them).
    merged.sort((a, b) => a.timestamp - b.timestamp)
    return retainLastLogEntries(merged, flowLogsLimit)
  }, [run?.log, evalOutput, flowLogsLimit])

  useEffect(() => {
    setEvalOutput((prev) =>
      flowLogsLimit > 0 && prev.length > flowLogsLimit
        ? retainLastLogEntries(prev, flowLogsLimit)
        : prev
    )
  }, [flowLogsLimit])

  useEffect(() => {
    if (!flowId) {
      setWatches([])
      return
    }
    setWatches(loadWatches(flowId))
  }, [flowId])

  useEffect(() => {
    if (logsClearSeq === 0) return
    setEvalOutput([])
  }, [logsClearSeq])

  const lastFeedId = feed[feed.length - 1]?.id
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when a new feed cell appears
  useLayoutEffect(() => {
    if (!stickToBottomRef.current) return
    const viewport = feedScroller(feedScrollRef.current)
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
      return
    }
    outputEndRef.current?.scrollIntoView({ block: 'end' })
  }, [lastFeedId])

  useEffect(() => {
    const viewport = feedScroller(feedScrollRef.current)
    if (!viewport) return
    const onScroll = () => {
      stickToBottomRef.current =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 48
    }
    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => viewport.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!showDebugger || !run) return
    let cancelled = false
    const refresh = async () => {
      const next: Record<string, FlowWatchValue> = {}
      await Promise.all(
        watches.map(async (watch) => {
          next[watch.id] = await evalExpression(watch.expression, run)
        })
      )
      if (!cancelled) setWatchValues(next)
    }
    void refresh()
    return () => {
      cancelled = true
    }
  }, [showDebugger, run, watches])

  useEffect(() => {
    const monaco = monacoRef.current
    if (!monaco || !run || !showDebugger) return
    const content = buildEvaluateExtraLib(buildRunEvaluateBindings(run))
    try {
      extraLibRef.current?.dispose()
      const ts = (
        monaco.languages as unknown as {
          typescript?: {
            typescriptDefaults: {
              addExtraLib: (content: string, filePath?: string) => { dispose: () => void }
            }
          }
        }
      ).typescript
      extraLibRef.current =
        ts?.typescriptDefaults.addExtraLib(content, 'inmemory://flow-run-console/globals.d.ts') ??
        null
    } catch {
      /* ignore */
    }
  }, [run, showDebugger])

  useEffect(
    () => () => {
      extraLibRef.current?.dispose()
      extraLibRef.current = null
    },
    []
  )

  const pushHistory = (source: string) => {
    const list = historyRef.current
    if (list[0] === source) return
    historyRef.current = [source, ...list].slice(0, 100)
  }

  const evaluate = async (source: string) => {
    const currentRun = runRef.current
    const trimmed = source.trim()
    if (!trimmed || !currentRun || runningRef.current) return
    runningRef.current = true
    setEvaluating(true)
    const now = Date.now()
    pushEvalCells({ id: makeId(), timestamp: now, kind: 'input', source: trimmed })
    pushHistory(trimmed)
    historyCursorRef.current = -1
    setDraft('')

    try {
      const bindings = buildRunEvaluateBindings(currentRun)
      const result = await runEvaluateCode(trimmed, bindings)
      for (const entry of result.logs) {
        pushEvalCells({
          id: makeId(),
          timestamp: Date.now(),
          kind: 'log',
          logLevel:
            entry.level === 'error'
              ? 'error'
              : entry.level === 'warn'
                ? 'warn'
                : entry.level === 'info'
                  ? 'info'
                  : 'log',
          formatted: formatTerminalResult(entry.args.length === 1 ? entry.args[0] : entry.args),
        })
      }
      if (result.ok) {
        pushEvalCells({
          id: makeId(),
          timestamp: Date.now(),
          kind: 'result',
          formatted: formatTerminalResult(result.value),
        })
      } else {
        pushEvalCells({
          id: makeId(),
          timestamp: Date.now(),
          kind: 'error',
          errorMessage: result.error,
          formatted: {
            kind: 'error',
            label: 'Error',
            message: result.error,
            value: result.error,
          },
        })
      }
    } finally {
      runningRef.current = false
      setEvaluating(false)
      queueMicrotask(() => {
        if (mobile) {
          replInputRef.current?.blur()
          return
        }
        editorRef.current?.focus()
      })
    }
  }

  evaluateRef.current = evaluate

  const updateWatches = (next: FlowWatchExpression[]) => {
    if (!flowId) return
    setWatches(next)
    persistWatches(flowId, next)
  }

  const addWatch = (expression = '') => {
    updateWatches([...watches, { id: makeId(), expression }])
  }

  const watchDraft = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      addWatch('')
      if (mobile) setDebugPane('watches')
      return
    }
    addWatch(trimmed)
    setDraft('')
    if (mobile) setDebugPane('watches')
  }

  const beginResize = (clientY: number) => {
    const startY = clientY
    const startExtra = extraHeight
    const maxExtra = heightForLines(MAX_LINES) - contentHeight
    const onMove = (y: number) => {
      const delta = (y - startY) * -1
      setExtraHeight(Math.min(maxExtra, Math.max(0, startExtra + delta)))
    }
    const onMouseMove = (e: globalThis.MouseEvent) => onMove(e.clientY)
    const onUp = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onUp)
  }

  const onMount = (editor: CodeEditorInstance, monaco: typeof MonacoEditor) => {
    editorRef.current = editor
    monacoRef.current = monaco
    try {
      const ts = (
        monaco.languages as unknown as {
          typescript?: {
            typescriptDefaults: {
              addExtraLib: (content: string, filePath?: string) => { dispose: () => void }
            }
          }
        }
      ).typescript
      const current = runRef.current
      const seed = current
        ? buildEvaluateExtraLib(buildRunEvaluateBindings(current))
        : EVALUATE_EXTRALIB
      extraLibRef.current?.dispose()
      extraLibRef.current =
        ts?.typescriptDefaults.addExtraLib(seed, 'inmemory://flow-run-console/globals.d.ts') ?? null
    } catch {
      /* ignore */
    }

    editor.addCommand(
      monaco.KeyCode.Enter,
      () => {
        void evaluateRef.current(editor.getValue())
      },
      '!suggestWidgetVisible'
    )
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
      editor.trigger('keyboard', 'type', { text: '\n' })
    })
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      void evaluateRef.current(editor.getValue())
    })
    editor.addCommand(
      monaco.KeyCode.UpArrow,
      () => {
        const model = editor.getModel()
        const position = editor.getPosition()
        if (!model || !position || position.lineNumber !== 1) {
          editor.trigger('keyboard', 'cursorUp', null)
          return
        }
        const list = historyRef.current
        if (list.length === 0) return
        const next = Math.min(list.length - 1, historyCursorRef.current + 1)
        historyCursorRef.current = next
        const value = list[next] ?? ''
        setDraft(value)
        editor.setValue(value)
        editor.setPosition({ lineNumber: 1, column: value.length + 1 })
      },
      '!suggestWidgetVisible'
    )
    editor.addCommand(
      monaco.KeyCode.DownArrow,
      () => {
        const model = editor.getModel()
        const position = editor.getPosition()
        if (!model || !position || position.lineNumber !== model.getLineCount()) {
          editor.trigger('keyboard', 'cursorDown', null)
          return
        }
        if (historyCursorRef.current <= 0) {
          historyCursorRef.current = -1
          setDraft('')
          editor.setValue('')
          return
        }
        const next = historyCursorRef.current - 1
        historyCursorRef.current = next
        const value = historyRef.current[next] ?? ''
        setDraft(value)
        editor.setValue(value)
        editor.setPosition({ lineNumber: 1, column: value.length + 1 })
      },
      '!suggestWidgetVisible'
    )
  }

  const showWatches = showDebugger && Boolean(flowId)
  const hasFeed = feed.length > 0
  const paneOptions = useMemo(
    (): SegmentedControlOption<DebugPane>[] => [
      { value: 'log', label: t('flows.dockLog') },
      {
        value: 'watches',
        icon: Eye,
        label: (
          <>
            {t('flows.watches')}
            {watches.length > 0 ? (
              <span className="ml-1 font-mono text-[10px] tabular-nums opacity-70">
                {watches.length}
              </span>
            ) : null}
          </>
        ),
      },
    ],
    [t, watches.length]
  )

  const insertChip = (chip: string) => {
    setDraft(chip)
    if (mobile) {
      setDebugPane('log')
      queueMicrotask(() => replInputRef.current?.focus())
      return
    }
    queueMicrotask(() => editorRef.current?.focus())
  }

  const closeLogMenu = useCallback(() => setLogMenu(null), [])

  const copyFeedText = useCallback(
    async (includeTimestamp: boolean) => {
      const text = feed
        .map((cell) => clipboardTextForOutputCell(cell, { includeTimestamp }))
        .join('\n')
      if (!text) return
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        toast.error(t('flows.logsCopyFailed'))
      }
    },
    [feed, t, toast]
  )

  const handleClearLogs = useCallback(() => {
    clearLogs()
    setEvalOutput([])
    closeLogMenu()
  }, [clearLogs, closeLogMenu])

  const handleCollapseLogs = useCallback(() => {
    collapseLogs()
    closeLogMenu()
  }, [collapseLogs, closeLogMenu])

  const scrollFeedToBottom = useCallback(() => {
    const viewport = feedScroller(feedScrollRef.current)
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
      stickToBottomRef.current = true
    }
    closeLogMenu()
  }, [closeLogMenu])

  const debugToolbar = debugging ? (
    <div className="flex min-h-8 shrink-0 items-center gap-1 border-b px-1.5 py-1">
      <div className="min-w-0 flex-1">
        <FlowDebugStatus />
      </div>
      {showDebugger && !mobile ? (
        <div className="flex shrink-0 gap-0.5">
          {EVAL_CHIPS.map((chip) => (
            <Button
              key={chip}
              type="button"
              size="xs"
              variant="outline"
              className="h-5 px-1 font-mono text-[10px]"
              onClick={() => insertChip(chip)}
            >
              {chip}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  ) : null

  const watchesBody =
    watches.length === 0 ? (
      <p
        className={cn(
          'px-1.5 py-1 text-muted-foreground leading-snug',
          mobile ? 'text-xs' : 'text-[11px]'
        )}
      >
        {t('flows.watchEmptyAtBreakpoint')}
      </p>
    ) : (
      <ul>
        {watches.map((watch) => (
          <FlowWatchRow
            key={watch.id}
            watch={watch}
            value={watchValues[watch.id] ?? { status: 'idle' }}
            onChange={(expression) =>
              updateWatches(watches.map((w) => (w.id === watch.id ? { ...w, expression } : w)))
            }
            onRemove={() => updateWatches(watches.filter((w) => w.id !== watch.id))}
          />
        ))}
      </ul>
    )

  const feedBody =
    feed.length === 0 ? (
      <p
        className={cn(
          'px-1.5 py-1 text-muted-foreground leading-snug',
          mobile ? 'text-xs' : 'text-[11px]'
        )}
      >
        {showDebugger ? t('flows.runConsoleIdleAtBreakpoint') : t('flows.noLogYet')}
      </p>
    ) : (
      <ul className={cn('flex flex-col px-0.5 py-0.5', CONSOLE_TEXT)}>
        {feed.map((cell, index) => (
          <FeedRow
            key={`${cell.id}-${logCollapseSeq}`}
            cell={cell}
            isFirstOfRun={cell.kind === 'input' && index > 0}
            isLast={index === feed.length - 1}
          />
        ))}
        <div ref={outputEndRef} aria-hidden />
      </ul>
    )

  const onFeedContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    setLogMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-1 bg-linear-to-b from-muted/20 to-background',
        mobile ? 'flex-col' : ''
      )}
    >
      {mobile ? debugToolbar : null}
      {mobile && showWatches ? (
        <div className="shrink-0 border-border/60 border-b px-1.5 py-1">
          <SegmentedControl
            value={debugPane}
            options={paneOptions}
            onValueChange={setDebugPane}
            fullWidth
            size="sm"
            aria-label={t('flows.runLog')}
          />
        </div>
      ) : null}

      {showWatches ? (
        <div
          className={cn(
            'flex min-h-0 flex-col overflow-hidden',
            mobile
              ? cn('flex-1', debugPane !== 'watches' && 'hidden')
              : 'w-[min(36%,280px)] min-w-40 shrink-0 border-border/60 border-r'
          )}
          hidden={mobile && debugPane !== 'watches'}
        >
          <div
            className={cn(
              'flex shrink-0 items-center gap-1 border-b px-1.5',
              mobile ? 'h-8' : 'h-6'
            )}
          >
            {mobile ? null : <Eye className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />}
            {mobile ? null : (
              <span className="min-w-0 truncate font-medium text-[11px] leading-none">
                {t('flows.watches')}
              </span>
            )}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={cn(
                'ml-auto gap-0.5',
                mobile ? 'h-8 px-2 text-xs' : 'h-5 px-1 text-[11px]'
              )}
              onClick={() => addWatch('')}
            >
              <Plus className={mobile ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
              {t('flows.watchAdd')}
            </Button>
          </div>
          {mobile ? (
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
              {watchesBody}
            </div>
          ) : (
            <ScrollArea className="min-h-0 flex-1">{watchesBody}</ScrollArea>
          )}
        </div>
      ) : null}

      <div
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col',
          mobile && showWatches && debugPane !== 'log' && 'hidden'
        )}
        hidden={mobile && showWatches && debugPane !== 'log'}
      >
        {mobile ? null : debugToolbar}

        {mobile ? (
          <div
            ref={feedScrollRef}
            role="log"
            className="min-h-16 flex-1 touch-pan-y overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]"
            data-flow-log-scroll=""
            onContextMenu={onFeedContextMenu}
            onScroll={(e) => {
              const el = e.currentTarget
              stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
            }}
          >
            {feedBody}
          </div>
        ) : (
          <ScrollArea
            ref={feedScrollRef}
            className="min-h-0 flex-1"
            data-flow-log-scroll=""
            onContextMenu={onFeedContextMenu}
          >
            {feedBody}
          </ScrollArea>
        )}

        <DropdownMenu
          open={logMenu != null}
          onOpenChange={(open) => {
            if (!open) closeLogMenu()
          }}
        >
          <DropdownMenuContent
            style={{
              position: 'fixed',
              left: logMenu?.x ?? 0,
              top: logMenu?.y ?? 0,
            }}
            className="min-w-56 whitespace-nowrap"
            collisionPadding={12}
            avoidCollisions
          >
            <DropdownMenuItem
              disabled={!hasFeed}
              onClick={() => {
                void copyFeedText(true)
                closeLogMenu()
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden />
              {t('flows.copyLogs')}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!hasFeed}
              onClick={() => {
                void copyFeedText(false)
                closeLogMenu()
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden />
              {t('flows.copyLogsPlain')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasFeed} onClick={scrollFeedToBottom}>
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden />
              {t('flows.scrollLogsToBottom')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasFeed} onClick={handleCollapseLogs}>
              <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden />
              {t('flows.collapseLogs')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!hasFeed && !run?.log?.length}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
              onClick={handleClearLogs}
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden />
              {t('flows.clearLogs')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {showDebugger ? (
          mobile ? (
            <div className="shrink-0 border-t px-1.5 py-1">
              <div className="scrollbar-none mb-1 flex touch-pan-x gap-1 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {EVAL_CHIPS.map((chip) => (
                  <Button
                    key={chip}
                    type="button"
                    size="xs"
                    variant={draft === chip ? 'outline' : 'ghost'}
                    className="h-6 shrink-0 px-1.5 font-mono text-[10px]"
                    onClick={() => insertChip(chip)}
                  >
                    {chip}
                  </Button>
                ))}
              </div>
              <div className={cn('flex items-center gap-1', evaluating && 'opacity-80')}>
                <span
                  className="select-none font-mono text-emerald-600 text-sm dark:text-emerald-400"
                  aria-hidden
                >
                  {'>'}
                </span>
                <Input
                  ref={replInputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  enterKeyHint="go"
                  placeholder={t('flows.watchPlaceholder')}
                  aria-label={t('flows.runConsoleHint')}
                  className="h-9 min-w-0 flex-1 font-mono text-sm"
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.shiftKey) return
                    e.preventDefault()
                    if (canRun) void evaluate(draft)
                  }}
                />
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  className="h-9 w-9 shrink-0 p-0"
                  disabled={!draft.trim()}
                  aria-label={t('flows.watch')}
                  onClick={watchDraft}
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="default"
                  className="h-9 shrink-0 gap-1 px-2.5 text-sm"
                  disabled={!canRun}
                  aria-label={t('flows.run')}
                  onClick={() => void evaluate(draft)}
                >
                  {evaluating ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden />
                  )}
                  {t('flows.run')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="shrink-0 overflow-visible border-t">
              <button
                type="button"
                className="group flex h-1.5 w-full cursor-ns-resize items-center justify-center hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                aria-label={t('terminal.resizeInput')}
                onMouseDown={(event) => {
                  event.preventDefault()
                  beginResize(event.clientY)
                }}
              >
                <span
                  className="h-0.5 w-6 rounded-full bg-border transition-colors group-hover:bg-primary/50"
                  aria-hidden
                />
              </button>

              <div className="flex h-6 items-center gap-1 px-1.5">
                <span
                  className="hidden shrink-0 rounded border border-primary/20 bg-primary/5 px-1 py-px font-mono text-[10px] text-primary leading-none sm:inline"
                  aria-hidden
                >
                  js
                </span>
                <div className="min-w-0 flex-1" />
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  className="h-5 gap-0.5 px-1.5 text-[11px]"
                  disabled={!draft.trim()}
                  onClick={watchDraft}
                >
                  <Eye className="h-2.5 w-2.5" />
                  {t('flows.watch')}
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  className="h-5 gap-1 px-2 text-[11px]"
                  disabled={!canRun}
                  onClick={() => void evaluate(draft)}
                >
                  {evaluating ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
                  ) : (
                    <Play className="h-2.5 w-2.5" aria-hidden />
                  )}
                  {t('flows.run')}
                  <kbd className="ml-0.5 hidden rounded bg-primary-foreground/15 px-0.5 font-mono text-[9px] opacity-80 sm:inline">
                    ↵
                  </kbd>
                </Button>
              </div>

              <div
                style={{ height: inputHeight }}
                className={cn(
                  'relative flex overflow-hidden border-border/50 border-t bg-background/40',
                  evaluating && 'opacity-80'
                )}
              >
                <div
                  className={cn(
                    'flex shrink-0 select-none items-center font-mono text-[12px]',
                    multiLine
                      ? 'items-start py-1 pr-0.5 pl-1.5 text-emerald-600 leading-4.5 dark:text-emerald-400'
                      : 'pr-0.5 pl-1.5 text-emerald-600 dark:text-emerald-400'
                  )}
                  aria-hidden
                >
                  {'>'}
                </div>
                <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                  <CodeEditor
                    value={draft}
                    onChange={(value) => setDraft(value ?? '')}
                    language="typescript"
                    height={inputHeight}
                    fontSize={14}
                    lineHeight={LINE_PX}
                    padding={{ top: PAD_Y, bottom: PAD_Y }}
                    showLineNumbers={multiLine}
                    wordBasedSuggestions="off"
                    toolbar={false}
                    path="inmemory://flow-run-console/repl.ts"
                    editorPrefs={prefs}
                    onEditorPrefsChange={updatePrefs}
                    onMount={onMount}
                    className={cn(
                      'min-h-0 flex-1 rounded-none border-0 [&_.monaco-editor]:outline-none',
                      '[&_.monaco-editor_.overflow-guard]:pl-0!',
                      !multiLine &&
                        '[&_.monaco-editor_.margin-view-overlays]:w-0! [&_.monaco-editor_.margin]:w-0!'
                    )}
                  />
                </div>
                {!multiLine ? (
                  <div className="pointer-events-none absolute right-1.5 bottom-0.5 flex items-center gap-0.5 rounded bg-background/70 px-1 py-px text-[9px] text-muted-foreground/80 backdrop-blur-sm">
                    <CornerDownLeft className="h-2 w-2" aria-hidden />
                    {t('terminal.runHint')}
                  </div>
                ) : null}
              </div>
            </div>
          )
        ) : null}
      </div>
    </div>
  )
}
