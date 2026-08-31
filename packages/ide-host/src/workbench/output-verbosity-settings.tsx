import { ScrollText } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { configurationStore } from '../services/configuration-store'
import { resolveContributionLabel, resolveExtensionText } from '../services/extension-i18n'
import {
  OUTPUT_VERBOSITY_LEVELS,
  OUTPUT_VERBOSITY_PROPERTY,
  type OutputVerbosity,
} from '../services/output-verbosity'
import {
  type OutputVerbosityLineEntry,
  OutputVerbosityMatrixLine,
} from './output-verbosity-matrix-line'
import type { SettingLayerHint } from './setting-field-label'
import { SettingsChrome } from './settings-chrome'
import { useSettingsScope } from './settings-scope'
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
  const { t, locale } = useIdeTranslation()
  const { scope } = useSettingsScope()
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
            displayName: resolveExtensionText(manifest.id, manifest.displayName, undefined, locale),
            version: manifest.version,
            description: schema.description
              ? resolveContributionLabel(manifest.id, schema.description, undefined, locale)
              : undefined,
          },
        ]
      }),
    [manifests, locale]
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
                {t(`output.verbosity.${level}`)}
              </span>
              <span className="truncate">{t(`output.verbosity.${level}.description`)}</span>
            </li>
          ))}
        </ul>
      }
    >
      {entries.map((entry) => {
        const inspected = configurationStore.inspect(entry.key)
        const value: OutputVerbosity =
          scope === 'project'
            ? ((inspected.projectValue as OutputVerbosity | undefined) ??
              (inspected.effectiveValue as OutputVerbosity | undefined) ??
              'info')
            : ((inspected.userValue as OutputVerbosity | undefined) ??
              (inspected.defaultValue as OutputVerbosity | undefined) ??
              'info')
        const inherited = scope === 'project' && inspected.projectValue === undefined
        const overriddenByProject = scope === 'user' && inspected.projectValue !== undefined
        const hasOverride =
          scope === 'project'
            ? inspected.projectValue !== undefined
            : inspected.userValue !== undefined
        const hint: SettingLayerHint = overriddenByProject
          ? 'overriddenByProject'
          : inherited
            ? 'inherited'
            : null
        const canMoveToParent = scope === 'project' && hasOverride

        return (
          <OutputVerbosityMatrixLine
            key={entry.key}
            entry={entry}
            value={value}
            hasOverride={hasOverride}
            hint={hint}
            onChange={(next) => void configurationStore.update(entry.key, next, scope)}
            onReset={() => void configurationStore.update(entry.key, undefined, scope)}
            canMoveToParent={canMoveToParent}
            onMoveToParent={
              canMoveToParent
                ? () => {
                    const projectValue = configurationStore.inspect(entry.key).projectValue
                    void (async () => {
                      await configurationStore.update(entry.key, projectValue, 'user')
                      await configurationStore.update(entry.key, undefined, 'project')
                    })()
                  }
                : undefined
            }
          />
        )
      })}
    </SettingsChrome>
  )
}
