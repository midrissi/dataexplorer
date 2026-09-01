import { cn } from '@4d/ui'
import { CheckCircle2, ChevronDown, Loader2, TerminalSquare, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CommandBlock, ParsedCommandTool } from './chat-tool-parse'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'
import { useToolRowOpen } from './use-tool-row-open'

/** Theme-aware coloring for common shell outputs (ls / git status). */
function colorizeOutputLine(line: string): ReactNode {
  if (!line) return '\n'

  // git status -sb header
  if (/^##\s/.test(line)) {
    return <span className="text-emerald-700 dark:text-emerald-400">{line}</span>
  }

  // git short status: XY path
  const gitMatch = line.match(/^([ MADRCU?!]{1,2})\s+(.*)$/)
  if (gitMatch) {
    const code = gitMatch[1] ?? ''
    const path = gitMatch[2] ?? ''
    const dirty = /[MADRC]/.test(code.replace(/\s/g, ''))
    const untracked = code.includes('?')
    return (
      <>
        <span
          className={cn(
            untracked
              ? 'text-destructive'
              : dirty
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-300'
          )}
        >
          {code}
        </span>
        <span className="text-foreground"> {path}</span>
      </>
    )
  }

  // ls -la style
  if (/^[dl\-bcsp][-rwxsStT]{9}/.test(line)) {
    const nameStart = line.lastIndexOf(' ')
    if (nameStart > 0) {
      const meta = line.slice(0, nameStart + 1)
      const name = line.slice(nameStart + 1)
      const nameClass = line.startsWith('d')
        ? 'font-medium text-sky-700 dark:text-sky-400'
        : line.startsWith('l')
          ? 'text-cyan-700 dark:text-cyan-300'
          : 'text-foreground'
      return (
        <>
          <span className="text-muted-foreground">{meta}</span>
          <span className={nameClass}>{name}</span>
        </>
      )
    }
  }

  return <span className="text-muted-foreground">{line}</span>
}

function TerminalBlock({ block, failed }: { block: CommandBlock; failed: boolean }) {
  const lines = block.output ? block.output.replace(/\n$/, '').split('\n') : []
  const promptClass = failed ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'
  return (
    <div className="space-y-0.5">
      <p className="whitespace-pre-wrap break-all text-foreground">
        <span className={cn('select-none', promptClass)}>$ </span>
        {block.command}
      </p>
      {lines.length > 0 ? (
        <pre className="whitespace-pre-wrap break-all leading-relaxed">
          {lines.map((line) => (
            <span key={`${block.command}-${line}`} className="block">
              {failed ? (
                <span className="text-destructive">{line || ' '}</span>
              ) : (
                colorizeOutputLine(line)
              )}
            </span>
          ))}
        </pre>
      ) : null}
    </div>
  )
}

export function ChatToolTerminalRow({
  tool,
  done,
  failed,
  runningLabel,
  modelId,
  durationMs,
}: {
  tool: ParsedCommandTool
  done: boolean
  failed: boolean
  runningLabel: string
  modelId?: string
  durationMs?: number
}) {
  const { open, setOpen } = useToolRowOpen(done)
  const headline = tool.blocks[0]?.command ?? tool.commands[0] ?? runningLabel
  const blocks =
    tool.blocks.length > 0
      ? tool.blocks
      : tool.commands.map((command) => ({ command, output: tool.output }))
  const okAccent = 'text-emerald-700 dark:text-emerald-400'

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border font-mono text-[11px]',
        failed
          ? 'border-destructive/40 bg-destructive/5'
          : done
            ? 'border-border/50 bg-muted/10'
            : 'border-emerald-500/35 bg-emerald-500/5'
      )}
    >
      <button
        type="button"
        className="flex w-full items-center gap-1.5 px-2 py-1 text-left hover:bg-muted/40"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {failed ? (
          <XCircle className="size-3.5 shrink-0 text-destructive" aria-hidden />
        ) : done ? (
          <CheckCircle2 className={cn('size-3.5 shrink-0', okAccent)} aria-hidden />
        ) : (
          <Loader2 className={cn('size-3.5 shrink-0 animate-spin', okAccent)} aria-hidden />
        )}
        <TerminalSquare
          className={cn('size-3.5 shrink-0', failed ? 'text-destructive/80' : okAccent)}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-foreground">
          <span className={failed ? 'text-destructive/80' : okAccent}>$</span> {headline}
          {blocks.length > 1 ? (
            <span className="text-muted-foreground"> (+{blocks.length - 1})</span>
          ) : null}
        </span>
        <ModelStepBadge modelId={modelId} />
        <StepDuration durationMs={durationMs} />
        <ChevronDown
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180'
          )}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="max-h-64 space-y-2.5 overflow-auto border-border/40 border-t px-2 py-1.5">
          {tool.cwd ? (
            <p className="truncate text-[10px] text-muted-foreground">cwd {tool.cwd}</p>
          ) : null}
          {blocks.map((block) => (
            <TerminalBlock
              key={`${block.command}-${block.output.slice(0, 48)}`}
              block={block}
              failed={failed}
            />
          ))}
          {!done && blocks.every((block) => !block.output.trim()) ? (
            <p className="animate-pulse text-muted-foreground">{runningLabel}…</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
