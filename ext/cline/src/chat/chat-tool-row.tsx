import { cn } from '@4d/ui'
import { CheckCircle2, ChevronDown, Loader2, Wrench, XCircle } from 'lucide-react'
import { useMemo } from 'react'
import { ChatToolEditRow } from './chat-tool-edit-row'
import {
  classifyTool,
  parseAskQuestionTool,
  parseCommandTool,
  parseEditTool,
  parseReadTool,
  parseSkillTool,
} from './chat-tool-parse'
import { ChatToolQuestionRow } from './chat-tool-question-row'
import { ChatToolReadRow } from './chat-tool-read-row'
import { ChatToolSkillRow } from './chat-tool-skill-row'
import { ChatToolTerminalRow } from './chat-tool-terminal-row'
import { ChatToolValidateRow } from './chat-tool-validate-row'
import { ModelStepBadge } from './model-step-badge'
import { parseValidate4dmTool } from './parse-validate-4dm'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

function hasInspectableContent(input?: string, output?: string, error?: string): boolean {
  return Boolean(input?.trim() || output?.trim() || error?.trim())
}

function GenericToolRow({
  name,
  summary,
  input,
  output,
  error,
  done,
  inputLabel,
  outputLabel,
  modelId,
  durationMs,
}: {
  name: string
  summary: string
  input?: string
  output?: string
  error?: string
  done: boolean
  inputLabel: string
  outputLabel: string
  modelId?: string
  durationMs?: number
}) {
  const inspectable = hasInspectableContent(input, output, error)
  const { open, setOpen } = useToolRowOpen(done)
  const failed = Boolean(error?.trim())

  return (
    <div
      className={cn(
        'rounded-md border text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5 text-foreground'
          : done
            ? 'border-border/50 bg-muted/10 text-muted-foreground'
            : 'border-primary/30 bg-primary/5 text-foreground'
      )}
    >
      <button
        type="button"
        className={cn(
          'flex w-full items-start gap-1.5 px-2 py-1.5 text-left',
          inspectable ? 'hover:bg-muted/40' : 'cursor-default'
        )}
        aria-expanded={inspectable ? open : undefined}
        disabled={!inspectable}
        onClick={() => {
          if (inspectable) setOpen((value) => !value)
        }}
      >
        {failed ? (
          <XCircle className="mt-0.5 size-3 shrink-0 text-destructive" aria-hidden />
        ) : done ? (
          <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <Loader2 className="mt-0.5 size-3 shrink-0 animate-spin text-primary" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1 font-medium">
            <Wrench className="size-3" aria-hidden />
            <span className="truncate">{name}</span>
            <ModelStepBadge modelId={modelId} />
            <StepDuration durationMs={durationMs} />
          </p>
          {summary && summary !== name && !/^(done|failed)$/i.test(summary) ? (
            <p className="truncate text-muted-foreground">{summary}</p>
          ) : null}
        </div>
        {inspectable ? (
          <ChevronDown
            className={cn(
              'mt-0.5 ml-auto size-3 shrink-0 transition-transform',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        ) : null}
      </button>
      {open && inspectable ? (
        <div className="space-y-1.5 border-border/40 border-t px-2 py-1.5">
          {input?.trim() ? (
            <div>
              <p className="mb-0.5 font-medium text-muted-foreground uppercase tracking-wide">
                {inputLabel}
              </p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-sm bg-background/60 p-1.5 font-mono text-[11px] text-foreground leading-relaxed">
                {input}
              </pre>
            </div>
          ) : null}
          {error?.trim() ? (
            <div>
              <p className="mb-0.5 font-medium text-destructive uppercase tracking-wide">
                {outputLabel}
              </p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-sm bg-background/60 p-1.5 font-mono text-[11px] text-destructive leading-relaxed">
                {error}
              </pre>
            </div>
          ) : output?.trim() ? (
            <div>
              <p className="mb-0.5 font-medium text-muted-foreground uppercase tracking-wide">
                {outputLabel}
              </p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-sm bg-background/60 p-1.5 font-mono text-[11px] text-foreground leading-relaxed">
                {output}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function ChatToolRow({
  name,
  summary,
  input,
  output,
  error,
  done,
  inputLabel,
  outputLabel,
  openFileLabel,
  reviewLabel,
  runningLabel,
  readingLabel,
  filesReadLabel,
  usingSkillLabel,
  skillRequestLabel,
  answerLabel,
  validateOkLabel,
  validateIssuesLabel,
  validateDisconnectedLabel,
  validateFailedLabel,
  validateRunningLabel,
  modelId,
  durationMs,
}: {
  name: string
  summary: string
  input?: string
  output?: string
  error?: string
  done: boolean
  inputLabel: string
  outputLabel: string
  openFileLabel: string
  reviewLabel: string
  runningLabel: string
  readingLabel: string
  filesReadLabel: string
  usingSkillLabel: string
  skillRequestLabel: string
  answerLabel: string
  validateOkLabel: string
  validateIssuesLabel: string
  validateDisconnectedLabel: string
  validateFailedLabel: string
  validateRunningLabel: string
  modelId?: string
  durationMs?: number
}) {
  const kind = useMemo(
    () => classifyTool(name, input, output, summary),
    [input, name, output, summary]
  )
  const failed = Boolean(error?.trim())

  if (kind === 'validate') {
    const parsed = parseValidate4dmTool(input, output, error, summary)
    return (
      <ChatToolValidateRow
        tool={parsed}
        done={done}
        failed={failed || (done && !parsed.ok)}
        openFileLabel={openFileLabel}
        okLabel={validateOkLabel}
        issuesLabel={validateIssuesLabel}
        disconnectedLabel={validateDisconnectedLabel}
        failedLabel={validateFailedLabel}
        validatingLabel={validateRunningLabel}
        modelId={modelId}
        durationMs={durationMs}
      />
    )
  }

  if (kind === 'question') {
    const parsed = parseAskQuestionTool(input, output) ?? {
      kind: 'question' as const,
      question: summary && !/^(done|failed)$/i.test(summary) ? summary : '',
      options: [] as string[],
      answer: output?.trim() || undefined,
    }
    return (
      <ChatToolQuestionRow
        tool={parsed}
        done={done}
        failed={failed}
        error={error}
        answerLabel={answerLabel}
        modelId={modelId}
        durationMs={durationMs}
      />
    )
  }

  if (kind === 'command') {
    const parsed = parseCommandTool(input, output, error)
    if (parsed) {
      return (
        <ChatToolTerminalRow
          tool={parsed}
          done={done}
          failed={failed}
          runningLabel={runningLabel}
          modelId={modelId}
          durationMs={durationMs}
        />
      )
    }
  }

  if (kind === 'read') {
    const parsed = parseReadTool(input, output, error)
    if (parsed) {
      return (
        <ChatToolReadRow
          tool={parsed}
          done={done}
          failed={failed}
          openFileLabel={openFileLabel}
          readingLabel={readingLabel}
          filesReadLabel={filesReadLabel}
          modelId={modelId}
          durationMs={durationMs}
        />
      )
    }
  }

  if (kind === 'edit') {
    const parsed = parseEditTool(name, input, output, summary)
    if (parsed) {
      return (
        <ChatToolEditRow
          tool={parsed}
          done={done}
          failed={failed}
          openFileLabel={openFileLabel}
          reviewLabel={reviewLabel}
          modelId={modelId}
          durationMs={durationMs}
        />
      )
    }
  }

  if (kind === 'skill') {
    const parsed = parseSkillTool(input, output) ?? {
      kind: 'skill' as const,
      name: '',
      args: summary && !/^(done|failed)$/i.test(summary) ? summary : '',
      description: '',
    }
    return (
      <ChatToolSkillRow
        tool={parsed}
        done={done}
        failed={failed}
        error={error}
        usingSkillLabel={usingSkillLabel}
        skillRequestLabel={skillRequestLabel}
        modelId={modelId}
        durationMs={durationMs}
      />
    )
  }

  return (
    <GenericToolRow
      name={name}
      summary={summary}
      input={input}
      output={output}
      error={error}
      done={done}
      inputLabel={inputLabel}
      outputLabel={outputLabel}
      modelId={modelId}
      durationMs={durationMs}
    />
  )
}
