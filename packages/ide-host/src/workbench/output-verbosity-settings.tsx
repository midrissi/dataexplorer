import { ScrollText } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { configurationStore } from '../services/configuration-store'
import {
  OUTPUT_VERBOSITY_DESCRIPTIONS,
  OUTPUT_VERBOSITY_LABELS,
  OUTPUT_VERBOSITY_LEVELS,
  OUTPUT_VERBOSITY_PROPERTY,
  type OutputVerbosity,
} from '../services/output-verbosity'
import {
  type OutputVerbosityLineEntry,
  OutputVerbosityMatrixLine,
} from './output-verbosity-matrix-line'
import { useWorkbenchStore } from './workbench-store'

function levelDotClass(level: OutputVerbosity): string {
  switch (level) {
    case 'off':
      return 'bg-muted-foreground/40'
    case 'info':
      return 'bg-primary'
    case 'verbose':
      return 'bg-warning'
    case 'trace':
      return 'bg-destructive'
  }
}

export function OutputVerbositySettings() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((state) => state.manifests)
  const [, bump] = useState(0)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration(() => bump((value) => value + 1))
  }, [])

  const entries = useMemo<OutputVerbosityLineEntry[]>(
    () =>
      manifests.flatMap((manifest) => {
        const schema = manifest.contributes.configuration?.properties?.[OUTPUT_VERBOSITY_PROPERTY]
        if (!schema) return []
        return [
          {
            key: `${manifest.id}.${OUTPUT_VERBOSITY_PROPERTY}`,
            extensionId: manifest.id,
            displayName: manifest.displayName,
            version: manifest.version,
            description: schema.description,
          },
        ]
      }),
    [manifests]
  )

  if (entries.length === 0) {
    return <p className="text-muted-foreground text-sm">{t('output.settingsEmpty')}</p>
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold text-lg tracking-tight">{t('output.settingsTitle')}</h2>
        <p className="mt-1 max-w-xl text-muted-foreground text-sm leading-relaxed">
          {t('output.settingsDescription')}
        </p>
      </div>

      <div className="overflow-hidden rounded-md border border-border/70 bg-muted/10 shadow-xs">
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <ScrollText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 font-medium text-xs">{t('output.matrixLine')}</p>
          <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {entries.length}
          </span>
        </div>

        <div className="bg-background/40">
          {entries.map((entry) => {
            const value = configurationStore.get<OutputVerbosity>(entry.key) ?? 'info'
            return (
              <OutputVerbosityMatrixLine
                key={entry.key}
                entry={entry}
                value={value}
                onChange={(next) => void configurationStore.update(entry.key, next)}
              />
            )
          })}
        </div>

        <ul className="flex flex-wrap gap-x-3 gap-y-1 border-border/50 border-t bg-muted/15 px-2 py-1.5">
          {OUTPUT_VERBOSITY_LEVELS.map((level) => (
            <li
              key={level}
              className="flex min-w-0 items-center gap-1.5 text-[10px] text-muted-foreground"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${levelDotClass(level)}`}
                aria-hidden
              />
              <span className="font-medium font-mono text-foreground/80 uppercase tracking-wider">
                {OUTPUT_VERBOSITY_LABELS[level]}
              </span>
              <span className="truncate">{OUTPUT_VERBOSITY_DESCRIPTIONS[level]}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
