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
import { SettingsChrome } from './settings-chrome'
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
    <SettingsChrome
      heading={t('output.settingsTitle')}
      description={t('output.settingsDescription')}
      icon={ScrollText}
      panelTitle={t('output.matrixLine')}
      count={entries.length}
      footer={
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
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
      }
    >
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
    </SettingsChrome>
  )
}
