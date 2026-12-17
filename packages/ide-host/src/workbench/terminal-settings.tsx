import { Input } from '@4d/ui'
import { Terminal } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { configurationStore } from '../services/configuration-store'
import { SettingFieldLabel, type SettingLayerHint } from './setting-field-label'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'
import { useSettingsScope } from './settings-scope'
import { TERMINAL_SHELL_SETTING } from './terminal'

export function TerminalSettings() {
  const { t } = useIdeTranslation()
  const [, bump] = useState(0)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === TERMINAL_SHELL_SETTING) bump((n) => n + 1)
    })
  }, [])

  return (
    <SettingsChrome
      heading={t('settings.terminal')}
      description={t('settings.terminalDescription')}
      icon={Terminal}
      panelTitle={t('settings.options')}
      count={1}
    >
      <SettingsChromeRow>
        <TerminalShellField />
      </SettingsChromeRow>
    </SettingsChrome>
  )
}

function TerminalShellField() {
  const reactId = useId()
  const fieldId = `terminal-shell-${reactId.replace(/:/g, '')}`
  const { t } = useIdeTranslation()
  const { scope } = useSettingsScope()
  const inspected = configurationStore.inspect(TERMINAL_SHELL_SETTING)
  const value =
    scope === 'project'
      ? inspected.projectValue !== undefined
        ? String(inspected.projectValue ?? '')
        : String(inspected.effectiveValue ?? '')
      : inspected.userValue !== undefined
        ? String(inspected.userValue ?? '')
        : String(inspected.defaultValue ?? '')
  const inherited = scope === 'project' && inspected.projectValue === undefined
  const overriddenByProject = scope === 'user' && inspected.projectValue !== undefined
  const hasOverride =
    scope === 'project' ? inspected.projectValue !== undefined : inspected.userValue !== undefined
  const hint: SettingLayerHint = overriddenByProject
    ? 'overriddenByProject'
    : inherited
      ? 'inherited'
      : null

  const onChange = useCallback(
    (next: string) => {
      void configurationStore.update(TERMINAL_SHELL_SETTING, next, scope)
    },
    [scope]
  )

  const onReset = useCallback(() => {
    void configurationStore.update(TERMINAL_SHELL_SETTING, undefined, scope)
  }, [scope])

  const canMoveToParent = scope === 'project' && hasOverride
  const moveToParent = useCallback(() => {
    const projectValue = configurationStore.inspect(TERMINAL_SHELL_SETTING).projectValue
    void (async () => {
      await configurationStore.update(TERMINAL_SHELL_SETTING, projectValue, 'user')
      await configurationStore.update(TERMINAL_SHELL_SETTING, undefined, 'project')
    })()
  }, [])

  return (
    <div className="space-y-1.5">
      <SettingFieldLabel
        fieldId={fieldId}
        title={t('settings.field.terminal.integrated.shell')}
        hint={hint}
        hasOverride={hasOverride}
        onReset={onReset}
        canMoveToParent={canMoveToParent}
        onMoveToParent={moveToParent}
        muted={inherited}
      />
      <p className="text-muted-foreground text-[10px] leading-snug">
        {t('settings.field.terminal.integrated.shell.description')}
      </p>
      <Input
        id={fieldId}
        value={value}
        placeholder={t('settings.field.terminal.integrated.shell.placeholder')}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 font-mono text-xs"
      />
    </div>
  )
}
