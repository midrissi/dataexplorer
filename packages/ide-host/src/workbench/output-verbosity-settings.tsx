import {
  OUTPUT_VERBOSITY_DESCRIPTIONS,
  OUTPUT_VERBOSITY_LABELS,
  OUTPUT_VERBOSITY_LEVELS,
  OUTPUT_VERBOSITY_PROPERTY,
  type OutputVerbosity,
} from '../services/output-verbosity'
import { configurationStore } from '../services/configuration-store'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import { useEffect, useMemo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useWorkbenchStore } from './workbench-store'

interface VerbosityEntry {
  key: string
  extensionId: string
  displayName: string
  description?: string
}

export function OutputVerbositySettings() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((state) => state.manifests)
  const [, bump] = useState(0)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration(() => bump((value) => value + 1))
  }, [])

  const entries = useMemo<VerbosityEntry[]>(
    () =>
      manifests.flatMap((manifest) => {
        const schema = manifest.contributes.configuration?.properties?.[OUTPUT_VERBOSITY_PROPERTY]
        if (!schema) return []
        return [
          {
            key: `${manifest.id}.${OUTPUT_VERBOSITY_PROPERTY}`,
            extensionId: manifest.id,
            displayName: manifest.displayName,
            description: schema.description,
          },
        ]
      }),
    [manifests],
  )

  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t('output.settingsEmpty')}</p>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">{t('output.settingsTitle')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('output.settingsDescription')}</p>
      </div>
      <div className="space-y-4">
        {entries.map((entry) => (
          <OutputVerbosityField key={entry.key} entry={entry} />
        ))}
      </div>
    </div>
  )
}

function OutputVerbosityField({ entry }: { entry: VerbosityEntry }) {
  const value = configurationStore.get<OutputVerbosity>(entry.key) ?? 'info'

  return (
    <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/10 p-4">
      <label className="text-sm font-medium" htmlFor={entry.key}>
        {entry.displayName}
      </label>
      {entry.description ? (
        <p className="text-xs text-muted-foreground">{entry.description}</p>
      ) : null}
      <Select
        value={value}
        onValueChange={(next) => void configurationStore.update(entry.key, next)}
      >
        <SelectTrigger id={entry.key} className="max-w-md">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OUTPUT_VERBOSITY_LEVELS.map((level) => (
            <SelectItem key={level} value={level}>
              {OUTPUT_VERBOSITY_LABELS[level]} — {OUTPUT_VERBOSITY_DESCRIPTIONS[level]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
