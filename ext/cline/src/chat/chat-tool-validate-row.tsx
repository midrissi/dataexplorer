import { dispatchEditorReveal, setPendingEditorReveal } from '@4d/ide-host'
import { cn } from '@4d/ui'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useCallback } from 'react'
import { getClineRuntime } from '../runtime-state'
import { ModelStepBadge } from './model-step-badge'
import {
  fileBasename,
  issueLocationLabel,
  type ParsedValidate4dmTool,
  type ValidateFileResult,
  type ValidateIssue,
} from './parse-validate-4dm'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

async function openIssue(path: string, issue: ValidateIssue): Promise<void> {
  const runtime = getClineRuntime()
  if (!runtime) return
  const absolute = runtime.ctx.project.resolveRelativePath(path) ?? path
  const line = Math.max(1, issue.line ?? 1)
  const column = Math.max(1, issue.column ?? 1)
  setPendingEditorReveal(absolute, line, column)
  await runtime.ctx.commands.executeCommand('4d.explorer.openFile', absolute, { preview: false })
  requestAnimationFrame(() => {
    dispatchEditorReveal(absolute, line, column)
  })
}

function SeverityIcon({ severity }: { severity: ValidateIssue['severity'] }) {
  const className = 'mt-0.5 size-3 shrink-0'
  if (severity === 'warning') {
    return (
      <AlertTriangle className={cn(className, 'text-amber-600 dark:text-amber-400')} aria-hidden />
    )
  }
  if (severity === 'info') {
    return <Info className={cn(className, 'text-sky-600 dark:text-sky-400')} aria-hidden />
  }
  return <AlertCircle className={cn(className, 'text-destructive')} aria-hidden />
}

function FileIssues({ file, openFileLabel }: { file: ValidateFileResult; openFileLabel: string }) {
  if (file.ok && file.issues.length === 0) {
    return (
      <div className="text-muted-foreground flex items-center gap-1.5 px-1.5 py-1 text-[11px]">
        <CheckCircle2
          className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden
        />
        <span className="text-foreground min-w-0 truncate font-medium" title={file.path}>
          {fileBasename(file.path)}
        </span>
        <span className="text-muted-foreground">ok</span>
      </div>
    )
  }

  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5 px-1.5 pt-1 text-[11px]">
        <span className="text-foreground min-w-0 truncate font-medium" title={file.path}>
          {fileBasename(file.path)}
        </span>
        <span className="text-muted-foreground shrink-0 tabular-nums">{file.issues.length}</span>
      </div>
      <ul className="space-y-0.5">
        {file.issues.map((issue) => {
          const location = issueLocationLabel(issue)
          return (
            <li
              key={`${issue.severity}:${issue.line ?? 'x'}:${issue.column ?? 'x'}:${issue.message}`}
            >
              <button
                type="button"
                className="hover:bg-muted/50 flex w-full items-start gap-1.5 rounded-sm px-1.5 py-1 text-left text-[11px] transition-colors"
                aria-label={openFileLabel}
                onClick={() => void openIssue(file.path, issue)}
              >
                <SeverityIcon severity={issue.severity} />
                <span className="text-foreground min-w-0 flex-1 leading-snug break-words">
                  {issue.message}
                </span>
                {location ? (
                  <span className="text-muted-foreground shrink-0 tabular-nums">{location}</span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function summaryText(
  tool: ParsedValidate4dmTool,
  labels: {
    ok: string
    issues: string
    disconnected: string
    failed: string
    validating: string
  },
  done: boolean
): string {
  if (!done) {
    const [pendingPath] = tool.pendingPaths
    if (tool.pendingPaths.length === 1 && pendingPath) {
      return `${labels.validating} · ${fileBasename(pendingPath)}`
    }
    if (tool.pendingPaths.length > 1) {
      return `${labels.validating} · ${tool.pendingPaths.length}`
    }
    return labels.validating
  }
  if (!tool.lspConnected) return labels.disconnected
  if (tool.ok) return labels.ok
  if (tool.errorCount > 0 || tool.warningCount > 0) {
    return labels.issues
      .replace('{errors}', String(tool.errorCount))
      .replace('{warnings}', String(tool.warningCount))
  }
  if (tool.errorMessage) return tool.errorMessage
  return labels.failed
}

export function ChatToolValidateRow({
  tool,
  done,
  failed,
  openFileLabel,
  okLabel,
  issuesLabel,
  disconnectedLabel,
  failedLabel,
  validatingLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedValidate4dmTool
  done: boolean
  failed: boolean
  openFileLabel: string
  okLabel: string
  issuesLabel: string
  disconnectedLabel: string
  failedLabel: string
  validatingLabel: string
  modelId?: string
  durationMs?: number
}) {
  const showFailed = failed || (done && !tool.ok)
  const { open, setOpen } = useToolRowOpen(done)

  const summary = summaryText(
    tool,
    {
      ok: okLabel,
      issues: issuesLabel,
      disconnected: disconnectedLabel,
      failed: failedLabel,
      validating: validatingLabel,
    },
    done
  )

  const hasBody =
    tool.files.length > 0 || Boolean(tool.errorMessage) || tool.pendingPaths.length > 0

  const toggle = useCallback(() => {
    if (hasBody) setOpen((value) => !value)
  }, [hasBody, setOpen])

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border text-[11px] transition-colors',
        showFailed
          ? 'border-destructive/35 bg-destructive/5 text-foreground'
          : done
            ? 'border-border/50 bg-muted/10 text-muted-foreground'
            : 'border-primary/30 bg-primary/5 text-foreground'
      )}
    >
      <button
        type="button"
        className={cn(
          'flex w-full items-start gap-1.5 px-2 py-1.5 text-left',
          hasBody ? 'hover:bg-muted/40' : 'cursor-default'
        )}
        aria-expanded={hasBody ? open : undefined}
        disabled={!hasBody}
        onClick={toggle}
      >
        {showFailed ? (
          <XCircle className="text-destructive mt-0.5 size-3 shrink-0" aria-hidden />
        ) : done ? (
          <CheckCircle2
            className="mt-0.5 size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden
          />
        ) : (
          <Loader2 className="text-primary mt-0.5 size-3 shrink-0 animate-spin" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-foreground flex flex-wrap items-center gap-1 font-medium">
            <ShieldCheck className="size-3 shrink-0" aria-hidden />
            <span>validate_4dm</span>
            <ModelStepBadge modelId={modelId} />
            <StepDuration durationMs={durationMs} />
          </p>
          <p className={cn('truncate', showFailed ? 'text-destructive' : 'text-muted-foreground')}>
            {summary}
          </p>
        </div>
        {hasBody ? (
          <ChevronDown
            className={cn(
              'mt-0.5 ml-auto size-3 shrink-0 transition-transform',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        ) : null}
      </button>

      {open && hasBody ? (
        <div className="border-border/40 bg-background/40 space-y-1 border-t px-1.5 py-1.5">
          {tool.errorMessage && tool.files.length === 0 ? (
            <p className="text-destructive px-1.5 py-1 leading-snug" role="alert">
              {tool.errorMessage}
            </p>
          ) : null}
          {!tool.lspConnected ? (
            <p className="px-1.5 py-1 leading-snug text-amber-700 dark:text-amber-400" role="alert">
              {disconnectedLabel}
            </p>
          ) : null}
          {tool.files.map((file) => (
            <FileIssues key={file.path} file={file} openFileLabel={openFileLabel} />
          ))}
          {tool.files.length === 0 && tool.pendingPaths.length > 0 && !tool.errorMessage ? (
            <ul className="text-muted-foreground space-y-0.5 px-1.5 py-0.5">
              {tool.pendingPaths.map((path) => (
                <li key={path} className="truncate" title={path}>
                  {fileBasename(path)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
