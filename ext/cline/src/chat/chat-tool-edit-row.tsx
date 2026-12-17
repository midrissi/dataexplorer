import { createUri } from '@4d/ide-extension-api'
import { Button, cn } from '@4d/ui'
import { CheckCircle2, ChevronDown, Loader2, SquareArrowOutUpRight, XCircle } from 'lucide-react'
import { useMemo } from 'react'
import { REVIEW_EDITOR_ID } from '../manifest'
import { getClineRuntime } from '../runtime-state'
import type { DiffLine, ParsedEditTool } from './chat-tool-parse'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

function fileExtBadge(path: string): string {
  const base = path.split('/').pop() ?? path
  const ext = base.includes('.') ? (base.split('.').pop() ?? '').slice(0, 4).toUpperCase() : 'FILE'
  return ext || 'FILE'
}

function DiffPreview({ lines }: { lines: DiffLine[] }) {
  const numbered = useMemo(() => lines.some((line) => line.lineNumber != null), [lines])
  const gutterWidth = useMemo(() => {
    if (!numbered) return 2
    const max = lines.reduce((acc, line) => Math.max(acc, line.lineNumber ?? 0), 0)
    return Math.max(2, String(max).length)
  }, [lines, numbered])

  return (
    <div className="border-border/60 overflow-hidden rounded-sm border bg-[#0d1117]/[0.03] dark:bg-[#0d1117]/80">
      <div className="max-h-56 overflow-auto font-mono text-[11px] leading-[1.45]">
        {lines.map((line) => (
          <div
            key={`${line.type}-${line.lineNumber ?? 'x'}-${line.text}`}
            className={cn(
              'flex min-h-[1.45em] items-start',
              line.type === 'add' &&
                'bg-emerald-500/15 text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-100',
              line.type === 'del' &&
                'bg-red-500/15 text-red-950 dark:bg-red-500/20 dark:text-red-100',
              line.type === 'context' && 'text-foreground/85'
            )}
          >
            <span
              className={cn(
                'border-border/20 text-muted-foreground/55 shrink-0 border-r px-1.5 py-px text-right tabular-nums select-none',
                numbered ? 'w-[calc(var(--gutter)+1.5rem)]' : 'w-5'
              )}
              style={{ ['--gutter' as string]: `${gutterWidth}ch` }}
            >
              {numbered ? (line.lineNumber ?? '') : ''}
            </span>
            <span
              className={cn(
                'w-4 shrink-0 py-px text-center tabular-nums select-none',
                line.type === 'add' && 'text-emerald-600 dark:text-emerald-400',
                line.type === 'del' && 'text-red-600 dark:text-red-400',
                line.type === 'context' && 'text-transparent'
              )}
            >
              {line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '}
            </span>
            <span className="min-w-0 flex-1 py-px pr-2 break-all whitespace-pre-wrap">
              {line.text || ' '}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

async function openFile(path: string): Promise<void> {
  const runtime = getClineRuntime()
  if (!runtime) return
  const absolute = runtime.ctx.project.resolveRelativePath(path) ?? path
  await runtime.ctx.commands.executeCommand('4d.explorer.openFile', absolute)
}

async function openReview(edit: ParsedEditTool): Promise<void> {
  const runtime = getClineRuntime()
  if (!runtime) return
  let original = edit.original ?? ''
  if (!original && edit.path) {
    const absolute = runtime.ctx.project.resolveRelativePath(edit.path)
    if (absolute && (await runtime.ctx.fs.exists(absolute))) {
      original = await runtime.ctx.fs.readTextFile(absolute)
    }
  }
  const proposed =
    edit.proposed ??
    (edit.action === 'delete'
      ? ''
      : edit.lines
          .filter((line) => line.type !== 'del')
          .map((line) => line.text)
          .join('\n'))
  const uri = createUri(`cline-review://${edit.path}`)
  await runtime.ctx.window.openEditor(uri, {
    editorId: REVIEW_EDITOR_ID,
    content: JSON.stringify({
      path: edit.path,
      original,
      proposed,
    }),
    label: `Review: ${edit.path}`,
    preview: true,
  })
}

export function ChatToolEditRow({
  tool,
  done,
  failed,
  openFileLabel,
  reviewLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedEditTool
  done: boolean
  failed: boolean
  openFileLabel: string
  reviewLabel: string
  modelId?: string
  durationMs?: number
}) {
  const { open, setOpen } = useToolRowOpen(done)
  const fileName = tool.path.split('/').pop() ?? tool.path
  const ext = fileExtBadge(tool.path)

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5'
          : done
            ? 'border-border/60 bg-card/40'
            : 'border-sky-500/35 bg-sky-500/5'
      )}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          className="hover:bg-muted/40 flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-left"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {failed ? (
            <XCircle className="text-destructive size-3.5 shrink-0" aria-hidden />
          ) : done ? (
            <CheckCircle2 className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
          ) : (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-sky-600" aria-hidden />
          )}
          <span
            className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-[3px] bg-sky-600/90 px-1 text-[8px] leading-none font-semibold tracking-wide text-white uppercase"
            aria-hidden
          >
            {ext}
          </span>
          <span className="text-foreground min-w-0 flex-1 truncate font-medium" title={tool.path}>
            {fileName}
          </span>
          {tool.additions || tool.deletions ? (
            <span className="shrink-0 font-mono text-[10px] tabular-nums">
              {tool.additions ? (
                <span className="text-emerald-600 dark:text-emerald-400">+{tool.additions}</span>
              ) : null}
              {tool.additions && tool.deletions ? ' ' : null}
              {tool.deletions ? (
                <span className="text-red-600 dark:text-red-400">−{tool.deletions}</span>
              ) : null}
            </span>
          ) : null}
          <ModelStepBadge modelId={modelId} />
          <StepDuration durationMs={durationMs} />
          <ChevronDown
            className={cn(
              'text-muted-foreground size-3.5 shrink-0 transition-transform',
              open && 'rotate-180'
            )}
            aria-hidden
          />
        </button>
      </div>
      {open ? (
        <div className="border-border/40 space-y-1.5 border-t px-2 py-1.5">
          <p className="text-muted-foreground truncate text-[10px]" title={tool.path}>
            {tool.path}
          </p>
          <DiffPreview lines={tool.lines} />
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-6 gap-1 px-2 text-[10px]"
              onClick={() => void openFile(tool.path)}
            >
              <SquareArrowOutUpRight className="size-3" aria-hidden />
              {openFileLabel}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-6 px-2 text-[10px]"
              onClick={() => void openReview(tool)}
            >
              {reviewLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
