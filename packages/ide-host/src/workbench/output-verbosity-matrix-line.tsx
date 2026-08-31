import { cn, SegmentedControl } from '@4d/ui'
import { useIdeTranslation } from '../i18n/provider'
import { OUTPUT_VERBOSITY_LEVELS, type OutputVerbosity } from '../services/output-verbosity'
import { SettingFieldLabel, type SettingLayerHint } from './setting-field-label'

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
  hasOverride,
  hint,
  onChange,
  onReset,
  onMoveToParent,
  canMoveToParent,
}: {
  entry: OutputVerbosityLineEntry
  value: OutputVerbosity
  hasOverride: boolean
  hint: SettingLayerHint
  onChange: (next: OutputVerbosity) => void
  onReset: () => void
  onMoveToParent?: () => void
  canMoveToParent?: boolean
}) {
  const { t } = useIdeTranslation()
  const fieldId = `output-verbosity-${entry.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`

  return (
    <div className="group relative flex items-center gap-2 border-border/50 border-b px-2 py-1.5 last:border-b-0 hover:bg-muted/35">
      <span
        className={cn('h-8 w-0.5 shrink-0 self-center rounded-full', accentClass(value))}
        aria-hidden
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <SettingFieldLabel
            fieldId={fieldId}
            title={entry.displayName}
            hasOverride={hasOverride}
            hint={hint}
            onReset={onReset}
            onMoveToParent={onMoveToParent}
            canMoveToParent={canMoveToParent}
            muted={!hasOverride && hint === 'inherited'}
          />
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
            {t(`output.verbosity.${value}`)}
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

      <SegmentedControl
        id={fieldId}
        size="sm"
        value={value}
        aria-label={`${entry.displayName} ${t('output.matrixVerbosity')}`}
        className="shrink-0"
        options={OUTPUT_VERBOSITY_LEVELS.map((level) => ({
          value: level,
          label: t(`output.verbosity.${level}`),
          ariaLabel: `${t(`output.verbosity.${level}`)} — ${t(`output.verbosity.${level}.description`)}`,
        }))}
        onValueChange={(next) => onChange(next)}
      />
    </div>
  )
}
