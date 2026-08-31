import type { ViewPaneProps } from '@4d/ide-extension-api'
import { Button, ScrollArea, SegmentedControl, Textarea, cn } from '@4d/ui'
import { Bot, SendHorizontal, Square } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AgentMode, SidecarServerMessage } from './protocol'
import { getClineRuntime, readClineConfig } from './runtime-state'
import { useClineT } from './use-cline-t'

type ChatLine = { id: string; role: 'user' | 'assistant' | 'system'; text: string }

const MODES: AgentMode[] = ['act', 'plan', 'yolo', 'zen']

export function ClineSidebarView(_props: ViewPaneProps) {
  const t = useClineT()
  const runtime = getClineRuntime()
  const [mode, setMode] = useState<AgentMode>('act')
  const [input, setInput] = useState('')
  const [lines, setLines] = useState<ChatLine[]>([])
  const [status, setStatus] = useState(t('ui.starting'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingApproval, setPendingApproval] = useState<Extract<
    SidecarServerMessage,
    { type: 'approvalNeeded' }
  > | null>(null)
  const draftRef = useRef('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!runtime) {
      setError(t('ui.desktopOnly'))
      return
    }
    return runtime.client.subscribe((message) => {
      if (message.type === 'status') setStatus(message.text)
      if (message.type === 'error') {
        setError(message.message)
        setBusy(false)
      }
      if (message.type === 'assistantDelta') {
        draftRef.current += message.text
        setLines((prev) => {
          const last = prev.at(-1)
          if (last?.role === 'assistant' && last.id === 'streaming') {
            return [...prev.slice(0, -1), { ...last, text: draftRef.current }]
          }
          return [...prev, { id: 'streaming', role: 'assistant', text: draftRef.current }]
        })
      }
      if (message.type === 'assistantDone') {
        draftRef.current = ''
        setBusy(false)
        setLines((prev) => {
          const without = prev.filter((line) => line.id !== 'streaming')
          return [
            ...without,
            { id: `a-${Date.now()}`, role: 'assistant', text: message.text },
          ]
        })
      }
      if (message.type === 'approvalNeeded') setPendingApproval(message)
      if (message.type === 'runCommandMirror') {
        void runtime.mirrorCommand(message.command)
      }
      if (message.type === 'hostTool') {
        void runtime.handleHostTool(message)
      }
    })
  }, [runtime, t])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [lines, pendingApproval])

  const modeOptions = useMemo(
    () =>
      MODES.map((value) => ({
        value,
        label: t(`ui.mode.${value}`),
      })),
    [t]
  )

  const send = async () => {
    if (!runtime || !input.trim() || busy) return
    setError(null)
    const prompt = input.trim()
    setInput('')
    setLines((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: prompt }])
    setBusy(true)
    draftRef.current = ''
    try {
      const project = runtime.ctx.workspace.getProject()
      if (!project) throw new Error('Open a project first')
      await runtime.client.ensureStarted({
        workspaceRoot: project.rootPath,
        ...readClineConfig(),
        mode,
      })
      setStatus(t('ui.ready'))
      runtime.client.send({ type: 'chat', prompt, mode })
    } catch (err) {
      setBusy(false)
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2 border-border border-b bg-muted/15 p-2">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Bot className="size-3.5" aria-hidden />
          <span className="font-medium text-[10px] uppercase tracking-wider">{t('ui.mode')}</span>
          <span className="ml-auto text-[10px]">{status}</span>
        </div>
        <SegmentedControl
          size="sm"
          fullWidth
          value={mode}
          options={modeOptions}
          onValueChange={(next) => setMode(next)}
          aria-label={t('ui.mode')}
        />
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-2">
          {lines.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">{t('ui.empty')}</p>
          ) : (
            lines.map((line) => (
              <div
                key={line.id}
                className={cn(
                  'rounded border px-2 py-1.5 text-[11px] leading-relaxed',
                  line.role === 'user'
                    ? 'border-primary/25 bg-primary/10'
                    : 'border-border/60 bg-muted/20'
                )}
              >
                <pre className="whitespace-pre-wrap font-sans">{line.text}</pre>
              </div>
            ))
          )}
          {pendingApproval ? (
            <div className="space-y-2 rounded border border-amber-500/40 bg-amber-500/10 p-2">
              <p className="font-medium text-[11px]">{pendingApproval.summary}</p>
              {(pendingApproval.files?.length ?? 0) > 0 ? (
                <p className="text-[10px] text-muted-foreground">
                  {t('ui.pendingEdits')}: {pendingApproval.files!.map((f) => f.path).join(', ')}
                </p>
              ) : null}
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  className="h-7 text-[11px]"
                  onClick={() => {
                    runtime?.client.send({
                      type: 'approval',
                      requestId: pendingApproval.requestId,
                      approved: true,
                      acceptedPaths: pendingApproval.files?.map((f) => f.path),
                    })
                    void runtime?.openReviewFiles(pendingApproval.files ?? [])
                    setPendingApproval(null)
                  }}
                >
                  {t('ui.approve')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() => {
                    runtime?.client.send({
                      type: 'approval',
                      requestId: pendingApproval.requestId,
                      approved: false,
                    })
                    setPendingApproval(null)
                  }}
                >
                  {t('ui.reject')}
                </Button>
              </div>
            </div>
          ) : null}
          {error ? (
            <p className="text-[10px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="shrink-0 space-y-1.5 border-border border-t p-2">
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t('ui.placeholder')}
          className="min-h-[3.5rem] resize-none bg-background text-xs"
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault()
              void send()
            }
          }}
        />
        <div className="flex gap-1.5">
          <Button
            type="button"
            size="sm"
            className="h-8 flex-1 gap-1"
            disabled={busy || !input.trim()}
            onClick={() => void send()}
          >
            <SendHorizontal className="size-3.5" aria-hidden />
            {t('ui.send')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8"
            disabled={!busy}
            onClick={() => {
              try {
                runtime?.client.send({ type: 'abort' })
              } catch {
                /* ignore */
              }
              setBusy(false)
            }}
          >
            <Square className="size-3.5" aria-hidden />
            {t('ui.stop')}
          </Button>
        </div>
      </div>
    </div>
  )
}
