import { Button, cn } from '@4d/ui'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileStack,
  Loader2,
  SquareArrowOutUpRight,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { getClineRuntime } from '../runtime-state'
import type { ParsedReadTool, ReadFileSnippet } from './chat-tool-parse'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

async function openFile(path: string): Promise<void> {
  const runtime = getClineRuntime()
  if (!runtime || path === 'file') return
  const absolute = runtime.ctx.project.resolveRelativePath(path) ?? path
  await runtime.ctx.commands.executeCommand('4d.explorer.openFile', absolute)
}

function rangeLabel(file: ReadFileSnippet): string | null {
  if (file.startLine != null && file.endLine != null) {
    return `${file.startLine}–${file.endLine}`
  }
  if (file.lines.length > 0) {
    const first = file.lines[0]?.number
    const last = file.lines[file.lines.length - 1]?.number
    if (first != null && last != null) return `${first}–${last}`
  }
  return null
}

function FileCodePreview({ file }: { file: ReadFileSnippet }) {
  if (file.lines.length === 0) {
    return <p className="text-muted-foreground px-2 py-1.5 text-[11px]">…</p>
  }

  const gutterWidth = Math.max(
    2,
    String(file.lines[file.lines.length - 1]?.number ?? file.lines.length).length
  )

  return (
    <div className="bg-muted/25 max-h-48 overflow-auto font-mono text-[11px] leading-[1.4]">
      {file.lines.map((line) => (
        <div
          key={`${line.number}-${line.text.slice(0, 32)}`}
          className="hover:bg-muted/40 flex gap-2 px-2"
        >
          <span
            className="text-muted-foreground/60 shrink-0 text-right tabular-nums select-none"
            style={{ width: `${gutterWidth + 0.5}ch` }}
          >
            {line.number}
          </span>
          <span className="text-foreground/90 min-w-0 flex-1 break-all whitespace-pre-wrap">
            {line.text || ' '}
          </span>
        </div>
      ))}
    </div>
  )
}

function FileRow({
  file,
  openFileLabel,
  expanded,
  onToggle,
}: {
  file: ReadFileSnippet
  openFileLabel: string
  expanded: boolean
  onToggle: () => void
}) {
  const name = file.path.split('/').pop() ?? file.path
  const range = rangeLabel(file)

  return (
    <div>
      <div className="group flex min-h-7 items-center gap-1 pr-0.5">
        <button
          type="button"
          className="hover:bg-muted/50 flex min-w-0 flex-1 items-center gap-1 px-1.5 py-0.5 text-left"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <ChevronRight
            className={cn(
              'text-muted-foreground/70 size-3 shrink-0 transition-transform',
              expanded && 'rotate-90'
            )}
            aria-hidden
          />
          <span className="text-foreground min-w-0 truncate" title={file.path}>
            {name}
          </span>
          {range ? (
            <span className="text-muted-foreground shrink-0 text-[10px] tabular-nums">{range}</span>
          ) : null}
        </button>
        {file.path !== 'file' ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 w-6 shrink-0 p-0 opacity-60 group-hover:opacity-100"
            aria-label={openFileLabel}
            onClick={() => void openFile(file.path)}
          >
            <SquareArrowOutUpRight className="size-3" aria-hidden />
          </Button>
        ) : null}
      </div>
      {expanded ? (
        <div className="mb-1 ml-4 overflow-hidden rounded-sm">
          <p className="text-muted-foreground truncate px-2 pb-0.5 text-[10px]" title={file.path}>
            {file.path}
          </p>
          <FileCodePreview file={file} />
        </div>
      ) : null}
    </div>
  )
}

export function ChatToolReadRow({
  tool,
  done,
  failed,
  openFileLabel,
  readingLabel,
  filesReadLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedReadTool
  done: boolean
  failed: boolean
  openFileLabel: string
  readingLabel: string
  filesReadLabel: string
  modelId?: string
  durationMs?: number
}) {
  const { open, setOpen } = useToolRowOpen(done)
  const [expandedPath, setExpandedPath] = useState<string | null>(
    !done && tool.files.length === 1 ? (tool.files[0]?.path ?? null) : null
  )

  useEffect(() => {
    if (done) setExpandedPath(null)
  }, [done])
  const count = tool.files.length
  const primary = tool.files[0]
  const primaryName = primary ? (primary.path.split('/').pop() ?? primary.path) : readingLabel
  const previewNames = tool.files
    .slice(0, 3)
    .map((file) => file.path.split('/').pop() ?? file.path)
    .join(', ')

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5'
          : done
            ? 'border-border/50 bg-muted/10'
            : 'border-amber-500/30 bg-amber-500/5'
      )}
    >
      <button
        type="button"
        className="hover:bg-muted/40 flex w-full items-center gap-1.5 px-2 py-1 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {failed ? (
          <XCircle className="text-destructive size-3.5 shrink-0" aria-hidden />
        ) : done ? (
          <CheckCircle2 className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
        ) : (
          <Loader2
            className="size-3.5 shrink-0 animate-spin text-amber-600 dark:text-amber-400"
            aria-hidden
          />
        )}
        <FileStack className="size-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          <span className="text-foreground font-medium">
            {count > 1 ? filesReadLabel.replace('{count}', String(count)) : primaryName}
          </span>
          {count > 1 && previewNames ? (
            <span className="text-muted-foreground"> · {previewNames}</span>
          ) : null}
          {count > 3 ? <span className="text-muted-foreground">…</span> : null}
        </span>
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
      {open ? (
        <div className="border-border/40 border-t py-0.5">
          {!done && tool.files.every((file) => file.lines.length === 0) ? (
            <p className="text-muted-foreground animate-pulse px-2 py-1">{readingLabel}…</p>
          ) : null}
          <div className="divide-border/30 divide-y">
            {tool.files.map((file) => (
              <FileRow
                key={file.path}
                file={file}
                openFileLabel={openFileLabel}
                expanded={expandedPath === file.path}
                onToggle={() =>
                  setExpandedPath((current) => (current === file.path ? null : file.path))
                }
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
