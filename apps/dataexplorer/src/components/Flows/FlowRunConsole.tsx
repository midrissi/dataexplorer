import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  ScrollArea,
  useToast,
} from '@4d/ui'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import {
  ArrowDownToLine,
  Copy,
  CornerDownLeft,
  Eraser,
  Eye,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import type * as MonacoEditor from 'monaco-editor'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CopyLineButton } from '~/components/Console/CopyLineButton'
import { ObjectTree } from '~/components/Console/ObjectTree'
import { TerminalOutputRow } from '~/components/Terminal/TerminalOutputRow'
import { TerminalResultCell } from '~/components/Terminal/TerminalResultCell'
import { useTranslation } from '~/i18n'
import {
  buildEvaluateExtraLib,
  buildRunEvaluateBindings,
  EVALUATE_EXTRALIB,
  runEvaluateCode,
} from '~/lib/flows'
import { resolveFlowLogDisplay } from '~/lib/flows/log-display'
import type { FlowRunLogEntry, FlowRunState } from '~/lib/flows/types'
import type { FlowWatchExpression } from '~/lib/flows/ui-state'
import { getFlowsUi, saveFlowsUi } from '~/lib/storage'
import { clipboardTextForOutputCell, formatTerminalResult } from '~/lib/terminal'
import type { TerminalLogLevel } from '~/lib/terminal/execute-snippet'
import { useActiveFlow, useFlowIsRunning, useFlowRun, useFlowsStore } from '~/store/flows'
import { useCodeEditorPrefs, useFlowLogsLimit, useUpdateCodeEditorPrefs } from '~/store/settings'
import type { TerminalOutputCell } from '~/store/terminal'
import { FlowDebugStatus, FlowDebugToolbar } from './FlowDebugToolbar'

const LINE_PX = 18
const PAD_Y = 4
const MAX_LINES = 6
/** Shared mono size for watches + console feed. */
const CONSOLE_TEXT = 'font-mono text-[11px] leading-tight'
/** Fixed height for watch expression label ↔ input swap (avoids layout flicker). */
const WATCH_EXPR_H = 'h-5'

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
}

function flowLogToCell(entry: FlowRunLogEntry): FeedCell {
  const logLevel = toTerminalLogLevel(entry.level)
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

function FeedRow({ cell, isFirstOfRun }: { cell: FeedCell; isFirstOfRun?: boolean }) {
  if (cell.labelPrefix && cell.formatted) {
    return (
      <li
        className={cn(
          'group flex min-h-6 items-start gap-1.5 px-1.5 py-0.5',
          isFirstOfRun &&
            'mt-1.5 border-border/40 border-t border-dashed first:mt-0 first:border-t-0',
          cell.logLevel === 'error' && 'bg-destructive/5'
        )}
      >
        <time
          dateTime={new Date(cell.timestamp).toISOString()}
          className="shrink-0 pt-0.5 font-mono text-[10px] text-muted-foreground/55 tabular-nums leading-4"
        >
          {formatFeedTimestamp(cell.timestamp)}
        </time>
        <span
          className={cn(
            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm font-semibold text-[10px] leading-none',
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
        <div className="flex min-w-0 flex-1 select-text items-start gap-1.5">
          <span className="shrink-0 pt-0.5 font-mono text-[11px] text-foreground/85 leading-4">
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
  return <TerminalOutputRow cell={cell} isFirstOfRun={isFirstOfRun} />
}

type WatchValue =
  | { status: 'idle' }
  | { status: 'ok'; value: unknown }
  | { status: 'error'; message: string }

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

async function evalExpression(source: string, run: FlowRunState): Promise<WatchValue> {
  const trimmed = source.trim()
  if (!trimmed) return { status: 'idle' }
  const result = await runEvaluateCode(trimmed, buildRunEvaluateBindings(run))
  if (result.ok) return { status: 'ok', value: result.value }
  return { status: 'error', message: result.error }
}

function WatchRow({
  watch,
  value,
  onChange,
  onRemove,
}: {
  watch: FlowWatchExpression
  value: WatchValue
  onChange: (expression: string) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(!watch.expression.trim())
  const [draft, setDraft] = useState(watch.expression)

  useEffect(() => {
    if (!editing) setDraft(watch.expression)
  }, [watch.expression, editing])

  const commit = () => {
    const next = draft.trim()
    if (!next) {
      onRemove()
      return
    }
    onChange(next)
    setEditing(false)
  }

  return (
    <li className="group flex items-start gap-1 border-border/40 border-b px-1.5 py-0.5 last:border-b-0">
      <span
        className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm bg-emerald-500/15 font-semibold text-[10px] text-emerald-700 leading-none dark:text-emerald-400"
        aria-hidden
      >
        ›
      </span>
      <div className="min-w-0 flex-1">
        <div className={cn(WATCH_EXPR_H, 'w-full')}>
          {editing ? (
            <input
              className={cn(
                WATCH_EXPR_H,
                CONSOLE_TEXT,
                'box-border w-full rounded-sm border border-border/70 bg-background px-1 leading-none outline-none focus-visible:ring-1 focus-visible:ring-ring'
              )}
              value={draft}
              placeholder={t('flows.watchPlaceholder')}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commit()
                }
                if (e.key === 'Escape') {
                  if (!watch.expression.trim()) onRemove()
                  else {
                    setDraft(watch.expression)
                    setEditing(false)
                  }
                }
              }}
            />
          ) : (
            <button
              type="button"
              className={cn(
                WATCH_EXPR_H,
                CONSOLE_TEXT,
                'box-border flex w-full items-center truncate rounded-sm border border-transparent px-1 text-left text-foreground leading-none hover:text-primary'
              )}
              onClick={() => setEditing(true)}
              title={watch.expression}
            >
              {watch.expression}
            </button>
          )}
        </div>
        <div className={cn('min-w-0 overflow-x-auto pl-1', CONSOLE_TEXT)}>
          {value.status === 'idle' ? (
            <span className="text-muted-foreground">{t('flows.watchEmpty')}</span>
          ) : null}
          {value.status === 'error' ? (
            <span className="text-destructive">{value.message}</span>
          ) : null}
          {value.status === 'ok' ? (
            <ObjectTree value={value.value} defaultOpen={false} gutter={false} />
          ) : null}
        </div>
      </div>
      <div className="flex h-5 shrink-0 items-center gap-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="h-5 w-5 p-0"
          aria-label={t('flows.watchEdit')}
          onClick={() => setEditing(true)}
        >
          <Pencil className="h-2.5 w-2.5" />
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="h-5 w-5 p-0 text-destructive hover:text-destructive"
          aria-label={t('flows.watchRemove')}
          onClick={onRemove}
        >
          <Trash2 className="h-2.5 w-2.5" />
        </Button>
      </div>
    </li>
  )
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
  const atBreakpoint = run?.status === 'paused' && run.pauseReason === 'breakpoint'
  const showDebugger = atBreakpoint
  const [showProgress, setShowProgress] = useState(false)
  const runStartedAt = run?.startedAt
  const [logMenu, setLogMenu] = useState<{ x: number; y: number } | null>(null)

  // Reveal run progress after 2s so short runs do not flash the bar; breakpoints always show it.
  useEffect(() => {
    if (atBreakpoint) {
      setShowProgress(true)
      return
    }
    if (!debugging || runStartedAt == null) {
      setShowProgress(false)
      return
    }
    const elapsed = Date.now() - runStartedAt
    if (elapsed >= 2000) {
      setShowProgress(true)
      return
    }
    setShowProgress(false)
    const timer = window.setTimeout(() => setShowProgress(true), 2000 - elapsed)
    return () => window.clearTimeout(timer)
  }, [atBreakpoint, debugging, runStartedAt])
  const flow = useActiveFlow()
  const flowId = flow?.id
  const prefs = useCodeEditorPrefs()
  const updatePrefs = useUpdateCodeEditorPrefs()
  const flowLogsLimit = useFlowLogsLimit()
  const logsClearSeq = useFlowsStore((s) => s.logsClearSeq)

  const editorRef = useRef<CodeEditorInstance | null>(null)
  const extraLibRef = useRef<{ dispose: () => void } | null>(null)
  const monacoRef = useRef<typeof MonacoEditor | null>(null)
  const historyRef = useRef<string[]>([])
  const historyCursorRef = useRef(-1)
  const runningRef = useRef(false)
  const outputEndRef = useRef<HTMLDivElement>(null)
  const feedScrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const runRef = useRef(run)
  const evaluateRef = useRef<(source: string) => Promise<void>>(async () => {})

  const [watches, setWatches] = useState<FlowWatchExpression[]>([])
  const [watchValues, setWatchValues] = useState<Record<string, WatchValue>>({})
  const [draft, setDraft] = useState('')
  const [evaluating, setEvaluating] = useState(false)
  const [evalOutput, setEvalOutput] = useState<FeedCell[]>([])
  const [extraHeight, setExtraHeight] = useState(0)

  const pushEvalCells = (cells: FeedCell | FeedCell[]) => {
    const batch = Array.isArray(cells) ? cells : [cells]
    setEvalOutput((prev) => [...prev, ...batch].slice(-flowLogsLimit))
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
    return merged.slice(-flowLogsLimit)
  }, [run?.log, evalOutput, flowLogsLimit])

  useEffect(() => {
    setEvalOutput((prev) => (prev.length > flowLogsLimit ? prev.slice(-flowLogsLimit) : prev))
  }, [flowLogsLimit])

  useEffect(() => {
    if (!flowId) {
      setWatches([])
      return
    }
    setWatches(loadWatches(flowId))
  }, [flowId])

  useEffect(() => {
    setEvalOutput([])
    historyRef.current = []
    historyCursorRef.current = -1
    setDraft('')
  }, [])

  useEffect(() => {
    if (logsClearSeq === 0) return
    setEvalOutput([])
  }, [logsClearSeq])

  const lastFeedId = feed[feed.length - 1]?.id
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when a new feed cell appears
  useLayoutEffect(() => {
    if (!stickToBottomRef.current) return
    const viewport = feedScrollRef.current?.querySelector(
      '[data-radix-scroll-area-viewport]'
    ) as HTMLElement | null
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
      return
    }
    outputEndRef.current?.scrollIntoView({ block: 'end' })
  }, [lastFeedId])

  useEffect(() => {
    const viewport = feedScrollRef.current?.querySelector(
      '[data-radix-scroll-area-viewport]'
    ) as HTMLElement | null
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
      const next: Record<string, WatchValue> = {}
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
      queueMicrotask(() => editorRef.current?.focus())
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
      return
    }
    addWatch(trimmed)
    setDraft('')
  }

  const beginResize = (clientY: number) => {
    const startY = clientY
    const startExtra = extraHeight
    const maxExtra = heightForLines(MAX_LINES) - contentHeight
    const onMove = (y: number) => {
      const delta = (y - startY) * -1
      setExtraHeight(Math.min(maxExtra, Math.max(0, startExtra + delta)))
    }
    const onMouseMove = (e: MouseEvent) => onMove(e.clientY)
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

  const scrollFeedToBottom = useCallback(() => {
    const viewport = feedScrollRef.current?.querySelector(
      '[data-radix-scroll-area-viewport]'
    ) as HTMLElement | null
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
      stickToBottomRef.current = true
    }
    closeLogMenu()
  }, [closeLogMenu])

  return (
    <div className="flex h-full min-h-0 flex-1 bg-linear-to-b from-muted/20 to-background">
      {showWatches ? (
        <div className="flex w-[min(36%,280px)] min-w-40 shrink-0 flex-col border-border/60 border-r">
          <div className="flex h-6 shrink-0 items-center gap-1 border-b px-1.5">
            <Eye className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 truncate font-medium text-[11px] leading-none">
              {t('flows.watches')}
            </span>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="ml-auto h-5 gap-0.5 px-1 text-[11px]"
              onClick={() => addWatch('')}
            >
              <Plus className="h-2.5 w-2.5" />
              {t('flows.watchAdd')}
            </Button>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            {watches.length === 0 ? (
              <p className="px-1.5 py-1 text-[11px] text-muted-foreground leading-snug">
                {t('flows.watchEmptyAtBreakpoint')}
              </p>
            ) : (
              <ul>
                {watches.map((watch) => (
                  <WatchRow
                    key={watch.id}
                    watch={watch}
                    value={watchValues[watch.id] ?? { status: 'idle' }}
                    onChange={(expression) =>
                      updateWatches(
                        watches.map((w) => (w.id === watch.id ? { ...w, expression } : w))
                      )
                    }
                    onRemove={() => updateWatches(watches.filter((w) => w.id !== watch.id))}
                  />
                ))}
              </ul>
            )}
          </ScrollArea>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {showProgress ? (
          <div
            className={cn(
              'relative flex min-h-8 shrink-0 items-center border-b px-1.5 py-1',
              showDebugger && 'pr-1.5'
            )}
          >
            <div className={cn('min-w-0 flex-1', showDebugger && 'pr-20')}>
              <FlowDebugStatus />
            </div>
            {showDebugger ? (
              <>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="pointer-events-auto">
                    <FlowDebugToolbar />
                  </div>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  {['inputs.in', 'vars', 'nodes'].map((chip) => (
                    <Button
                      key={chip}
                      type="button"
                      size="xs"
                      variant="outline"
                      className="h-5 px-1 font-mono text-[10px]"
                      onClick={() => {
                        setDraft(chip)
                        queueMicrotask(() => editorRef.current?.focus())
                      }}
                    >
                      {chip}
                    </Button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <ScrollArea
          ref={feedScrollRef}
          className="min-h-0 flex-1"
          onContextMenu={(e) => {
            e.preventDefault()
            setLogMenu({ x: e.clientX, y: e.clientY })
          }}
        >
          {feed.length === 0 ? (
            <p className="px-1.5 py-1 text-[11px] text-muted-foreground leading-snug">
              {showDebugger ? t('flows.runConsoleIdleAtBreakpoint') : t('flows.noLogYet')}
            </p>
          ) : (
            <ul className={cn('flex flex-col px-0.5 py-0.5', CONSOLE_TEXT)}>
              {feed.map((cell, index) => (
                <FeedRow
                  key={cell.id}
                  cell={cell}
                  isFirstOfRun={cell.kind === 'input' && index > 0}
                />
              ))}
              <div ref={outputEndRef} aria-hidden />
            </ul>
          )}
        </ScrollArea>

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
        ) : null}
      </div>
    </div>
  )
}
