import type { ConfigurationPropertySchema } from '@4d/ide-extension-api'
import {
  Button,
  Checkbox,
  cn,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@4d/ui'
import { FolderOpen, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import { translateOr } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
import { configurationStore } from '../services/configuration-store'
import {
  extensionHasMessage,
  resolveContributionLabel,
  resolveExtensionText,
  translateExtensionMessage,
} from '../services/extension-i18n'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'

interface ConfigurationFormProps {
  extensionId: string
  title?: string
  description?: string
  /** When false, omit the page heading (useful when nesting panels). Default true if title set. */
  showHeading?: boolean
  /** Short property names (without extension id prefix) to include. */
  includeKeys?: string[]
  /** Short property names to hide. */
  excludeKeys?: string[]
}

export function ConfigurationForm({
  extensionId,
  title,
  description,
  showHeading,
  includeKeys,
  excludeKeys,
}: ConfigurationFormProps) {
  const { t } = useIdeTranslation()
  const keys = configurationStore
    .listKeys(extensionId)
    .filter((key) => {
      const short = key.slice(extensionId.length + 1)
      if (includeKeys && !includeKeys.includes(short)) return false
      if (excludeKeys?.includes(short)) return false
      return true
    })
    .sort((a, b) => {
      const orderA = configurationStore.getSchema(a)?.order ?? 999
      const orderB = configurationStore.getSchema(b)?.order ?? 999
      if (orderA !== orderB) return orderA - orderB
      return a.localeCompare(b)
    })
  const [, bump] = useState(0)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration(() => bump((n) => n + 1))
  }, [])

  if (keys.length === 0) {
    return <p className="text-muted-foreground text-sm">{t('settings.empty')}</p>
  }

  const headingVisible = showHeading ?? Boolean(title)
  const headingText = title
    ? t(title) !== title
      ? t(title)
      : resolveExtensionText(extensionId, title)
    : undefined
  const descriptionText = description
    ? t(description) !== description
      ? t(description)
      : resolveExtensionText(extensionId, description)
    : undefined

  return (
    <SettingsChrome
      heading={headingVisible ? headingText : undefined}
      description={headingVisible ? descriptionText : undefined}
      icon={SlidersHorizontal}
      panelTitle={t('settings.options')}
      count={keys.length}
    >
      {keys.map((key) => (
        <SettingsChromeRow key={key}>
          <ConfigurationField
            extensionId={extensionId}
            configKey={key}
            label={key.slice(extensionId.length + 1)}
            schema={configurationStore.getSchema(key)}
          />
        </SettingsChromeRow>
      ))}
    </SettingsChrome>
  )
}

function ConfigurationField({
  extensionId,
  configKey,
  label,
  schema,
}: {
  extensionId: string
  configKey: string
  label: string
  schema: ConfigurationPropertySchema | undefined
}) {
  const reactId = useId()
  const fieldId = `setting-${configKey.replace(/[^a-zA-Z0-9_-]/g, '-')}-${reactId.replace(/:/g, '')}`
  const value = configurationStore.get(configKey)

  const onChange = useCallback(
    (next: unknown) => {
      void configurationStore.update(configKey, next)
    },
    [configKey]
  )

  if (!schema) return null

  const humanized = label.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())
  const configKeyName = `config.${label}`
  const title = extensionHasMessage(extensionId, configKeyName)
    ? translateExtensionMessage(extensionId, configKeyName)
    : translateOr(`settings.field.${configKey}`, humanized)
  const description = schema.description
    ? resolveContributionLabel(
        extensionId,
        schema.description,
        `settings.field.${configKey}.description`
      )
    : undefined

  if (schema.editor === 'executable-path') {
    return (
      <ExecutablePathField
        fieldId={fieldId}
        title={title}
        description={description}
        value={String(value ?? '')}
        onChange={onChange}
      />
    )
  }

  if (schema.type === 'array') {
    const lines = Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === 'string').join('\n')
      : Array.isArray(schema.default)
        ? schema.default.filter((entry): entry is string => typeof entry === 'string').join('\n')
        : ''
    return (
      <div className="space-y-1.5">
        <FieldHeader fieldId={fieldId} title={title} description={description} />
        <Textarea
          id={fieldId}
          className="max-w-2xl font-mono text-xs"
          rows={5}
          spellCheck={false}
          value={lines}
          placeholder={'**/.git/**\n**/node_modules/**'}
          onChange={(event) => {
            const patterns = event.target.value
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
            onChange(patterns)
          }}
        />
      </div>
    )
  }

  if (schema.type === 'boolean') {
    const descriptionId = description ? `${fieldId}-desc` : undefined
    return (
      <div className="flex items-start gap-2.5">
        <Checkbox
          id={fieldId}
          checked={Boolean(value)}
          onCheckedChange={(checked) => onChange(checked === true)}
          className="mt-0.5"
          aria-describedby={descriptionId}
        />
        <div className="min-w-0 space-y-0.5">
          <Label htmlFor={fieldId} className="font-medium text-[11px] leading-normal">
            {title}
          </Label>
          {description ? (
            <p id={descriptionId} className="text-[10px] text-muted-foreground leading-snug">
              {description}
            </p>
          ) : null}
        </div>
      </div>
    )
  }

  if (schema.enum) {
    return (
      <div className="space-y-1.5">
        <FieldHeader fieldId={fieldId} title={title} description={description} />
        <Select value={String(value ?? schema.default ?? '')} onValueChange={onChange}>
          <SelectTrigger id={fieldId} className="max-w-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {schema.enum.map((option, index) => (
              <SelectItem key={String(option)} value={String(option)}>
                {schema.enumLabels?.[index]
                  ? resolveContributionLabel(extensionId, schema.enumLabels[index])
                  : String(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldHeader fieldId={fieldId} title={title} description={description} />
      <Input
        id={fieldId}
        className="max-w-md"
        type={schema.type === 'number' ? 'number' : 'text'}
        value={String(value ?? schema.default ?? '')}
        onChange={(event) => {
          const raw = event.target.value
          onChange(schema.type === 'number' ? Number(raw) : raw)
        }}
      />
    </div>
  )
}

function FieldHeader({
  fieldId,
  title,
  description,
}: {
  fieldId: string
  title: string
  description?: string
}) {
  return (
    <>
      <Label htmlFor={fieldId} className="font-medium text-[11px]">
        {title}
      </Label>
      {description ? (
        <p className="text-[10px] text-muted-foreground leading-snug">{description}</p>
      ) : null}
    </>
  )
}

function ExecutablePathField({
  fieldId,
  title,
  description,
  value,
  onChange,
}: {
  fieldId: string
  title: string
  description?: string
  value: string
  onChange: (next: string) => void
}) {
  const { t } = useIdeTranslation()
  const bridge = useNativeBridge()
  const [valid, setValid] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (!bridge) {
      setValid(value.trim().length === 0 ? true : null)
      return
    }

    let cancelled = false
    const timer = setTimeout(() => {
      setChecking(true)
      void bridge.validateTool4dPath(value).then((result) => {
        if (!cancelled) {
          setValid(result)
          setChecking(false)
        }
      })
    }, 250)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [bridge, value])

  const showError = valid === false

  const browse = () => {
    if (!bridge) return
    void bridge.pickTool4dFile().then((picked) => {
      if (picked) onChange(picked)
    })
  }

  return (
    <div className="space-y-1.5">
      <FieldHeader fieldId={fieldId} title={title} description={description} />
      <div className="flex max-w-2xl gap-2">
        <Input
          id={fieldId}
          className={cn(showError && 'border-destructive focus-visible:ring-destructive')}
          value={value}
          aria-invalid={showError}
          aria-describedby={showError ? 'tool4d-path-error' : undefined}
          placeholder="/Applications/4D.app or tool4d.app"
          onChange={(event) => onChange(event.target.value)}
        />
        <Button type="button" variant="outline" size="sm" onClick={browse} disabled={!bridge}>
          <FolderOpen className="mr-1.5 size-3.5" />
          {t('settings.browse')}
        </Button>
      </div>
      {showError ? (
        <p id="tool4d-path-error" role="alert" className="text-destructive text-xs">
          {t('settings.invalidTool4dPath')}
        </p>
      ) : checking ? (
        <p className="text-muted-foreground text-xs">{t('settings.validatingPath')}</p>
      ) : value.trim() && valid ? (
        <p className="text-muted-foreground text-xs">{t('settings.validTool4dPath')}</p>
      ) : null}
    </div>
  )
}
