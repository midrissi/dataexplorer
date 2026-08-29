import { cn, SegmentedControl, Tooltip, TooltipContent, TooltipTrigger } from '@4d/ui'
import {
  OUTPUT_VERBOSITY_DESCRIPTIONS,
  OUTPUT_VERBOSITY_LABELS,
  OUTPUT_VERBOSITY_LEVELS,
  type OutputVerbosity,
} from '../services/output-verbosity'

export interface OutputVerbosityLineEntry {
  key: string
  extensionId: string
  displayName: string
  version?: string
  description?: string
}

function accentClass(level: OutputVerbosity): string {
  switch (level) {
    case 'off':
      return 'bg-muted-foreground/35'
    case 'info':
      return 'bg-primary'
    case 'verbose':
      return 'bg-warning'
    case 'trace':
      return 'bg-destructive'
  }
}

function levelBadgeClass(level: OutputVerbosity): string {
  switch (level) {
    case 'off':
      return 'border-border/70 bg-muted/60 text-muted-foreground'
    case 'info':
      return 'border-primary/30 bg-primary/10 text-primary'
    case 'verbose':
      return 'border-warning/30 bg-warning/10 text-warning'
    case 'trace':
      return 'border-destructive/30 bg-destructive/10 text-destructive'
  }
}

export function OutputVerbosityMatrixLine({
  entry,
  value,
  onChange,
}: {
  entry: OutputVerbosityLineEntry
  value: OutputVerbosity
  onChange: (next: OutputVerbosity) => void
}) {
  return (
    <div className="group relative flex items-center gap-2 border-border/50 border-b px-2 py-1.5 last:border-b-0 hover:bg-muted/35">
      <span
        className={cn('h-8 w-0.5 shrink-0 self-center rounded-full', accentClass(value))}
        aria-hidden
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="truncate font-medium font-sans text-[11px] text-foreground">
            {entry.displayName}
          </span>
          {entry.version ? (
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
              v{entry.version}
            </span>
          ) : null}
          <span
            className={cn(
              'inline-flex h-4 shrink-0 items-center justify-center rounded border px-1 font-semibold text-[9px] uppercase leading-none tracking-wide',
              levelBadgeClass(value)
            )}
          >
            {OUTPUT_VERBOSITY_LABELS[value]}
          </span>
        </div>
        {entry.description ? (
          <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground leading-snug">
            {entry.description}
          </p>
        ) : (
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground/70">
            {entry.extensionId}
          </p>
        )}
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <div className="shrink-0">
            <SegmentedControl
              size="sm"
              value={value}
              aria-label={`${entry.displayName} verbosity`}
              options={OUTPUT_VERBOSITY_LEVELS.map((level) => ({
                value: level,
                label: OUTPUT_VERBOSITY_LABELS[level],
                ariaLabel: `${OUTPUT_VERBOSITY_LABELS[level]} — ${OUTPUT_VERBOSITY_DESCRIPTIONS[level]}`,
              }))}
              onValueChange={(next) => onChange(next)}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          {OUTPUT_VERBOSITY_DESCRIPTIONS[value]}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
