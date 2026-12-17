import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import { Palette } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { configurationStore } from '../services/configuration-store'
import { SettingFieldLabel, type SettingLayerHint } from './setting-field-label'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'
import { useSettingsScope } from './settings-scope'

const APPEARANCE_KEYS = ['workbench.themeMode', 'workbench.colorTheme', 'workbench.locale'] as const

export function AppearanceSettings() {
  const { t } = useIdeTranslation()
  const [, bump] = useState(0)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (APPEARANCE_KEYS.includes(event.key as (typeof APPEARANCE_KEYS)[number])) {
        bump((n) => n + 1)
      }
    })
  }, [])

  return (
    <SettingsChrome
      heading={t('settings.appearance')}
      description={t('settings.appearanceDescription')}
      icon={Palette}
      panelTitle={t('settings.options')}
      count={APPEARANCE_KEYS.length}
    >
      {APPEARANCE_KEYS.map((key) => (
        <SettingsChromeRow key={key}>
          <AppearanceField configKey={key} />
        </SettingsChromeRow>
      ))}
    </SettingsChrome>
  )
}

function AppearanceField({ configKey }: { configKey: string }) {
  const reactId = useId()
  const fieldId = `appearance-${configKey}-${reactId.replace(/:/g, '')}`
  const { t } = useIdeTranslation()
  const { scope } = useSettingsScope()
  const schema = configurationStore.getSchema(configKey)
  const inspected = configurationStore.inspect(configKey)
  const value =
    scope === 'project'
      ? inspected.projectValue !== undefined
        ? inspected.projectValue
        : inspected.effectiveValue
      : inspected.userValue !== undefined
        ? inspected.userValue
        : inspected.defaultValue
  const inherited = scope === 'project' && inspected.projectValue === undefined
  const overriddenByProject = scope === 'user' && inspected.projectValue !== undefined
  const hasOverride =
    scope === 'project' ? inspected.projectValue !== undefined : inspected.userValue !== undefined
  const layerHint: SettingLayerHint = overriddenByProject
    ? 'overriddenByProject'
    : inherited
      ? 'inherited'
      : null

  const onChange = useCallback(
    (next: string) => {
      void configurationStore.update(configKey, next, scope)
    },
    [configKey, scope]
  )

  const onReset = useCallback(() => {
    void configurationStore.update(configKey, undefined, scope)
  }, [configKey, scope])

  const canMoveToParent = scope === 'project' && hasOverride
  const moveToParent = useCallback(() => {
    const projectValue = configurationStore.inspect(configKey).projectValue
    void (async () => {
      await configurationStore.update(configKey, projectValue, 'user')
      await configurationStore.update(configKey, undefined, 'project')
    })()
  }, [configKey])

  if (!schema?.enum) return null

  const titleKey =
    configKey === 'workbench.themeMode'
      ? 'settings.field.workbench.themeMode'
      : configKey === 'workbench.colorTheme'
        ? 'settings.field.workbench.colorTheme'
        : 'settings.field.workbench.locale'
  const descriptionKey = `${titleKey}.description`

  return (
    <div className="space-y-1.5">
      <SettingFieldLabel
        fieldId={fieldId}
        title={t(titleKey)}
        hasOverride={hasOverride}
        hint={layerHint}
        onReset={onReset}
        onMoveToParent={moveToParent}
        canMoveToParent={canMoveToParent}
        muted={inherited}
      />
      <p className="text-muted-foreground text-[10px] leading-snug">{t(descriptionKey)}</p>
      <Select value={String(value ?? schema.default ?? '')} onValueChange={onChange}>
        <SelectTrigger id={fieldId} className={inherited ? 'max-w-md opacity-80' : 'max-w-md'}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {schema.enum.map((option, index) => {
            const label = schema.enumLabels?.[index]
            const text =
              typeof label === 'string' && label.startsWith('settings.')
                ? t(label)
                : (label ?? String(option))
            return (
              <SelectItem key={String(option)} value={String(option)}>
                {text}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </div>
  )
}
