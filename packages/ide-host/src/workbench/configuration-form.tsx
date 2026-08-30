import type { ConfigurationPropertySchema } from '@4d/ide-extension-api'
import {
  associationLinesFromPairs,
  Button,
  Checkbox,
  cn,
  Input,
  Label,
  pairsFromAssociationLines,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StringListEditor,
  StringPairListEditor,
} from '@4d/ui'
import { FolderOpen, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { translateOr } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { useNativeBridge } from '../providers/native-bridge-context'
import { configurationStore } from '../services/configuration-store'
import { listLanguages } from '../services/editor-registry'
import {
  extensionHasMessage,
  resolveContributionLabel,
  resolveExtensionText,
  translateExtensionMessage,
} from '../services/extension-i18n'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'
import { useWorkbenchStore } from './workbench-store'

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
  const { t } = useIdeTranslation()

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

  if (schema.editor === 'file-associations') {
    return (
      <FileAssociationsField
        fieldId={fieldId}
        title={title}
        description={description}
        value={value}
        schemaDefault={schema.default}
        onChange={onChange}
      />
    )
  }

  if (schema.type === 'array') {
    const items = Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === 'string')
      : Array.isArray(schema.default)
        ? schema.default.filter((entry): entry is string => typeof entry === 'string')
        : []
    const descriptionId = description ? `${fieldId}-desc` : undefined
    return (
      <div className="space-y-1.5">
        <FieldHeader
          fieldId={fieldId}
          title={title}
          description={description}
          descriptionId={descriptionId}
        />
        <StringListEditor
          id={fieldId}
          value={items}
          onChange={onChange}
          placeholder={'**/.git/**'}
          addLabel={t('settings.addItem')}
          removeLabel={t('settings.removeItem')}
          aria-label={title}
          aria-describedby={descriptionId}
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
                  ? resolveContributionLabel(
                      extensionId,
                      schema.enumLabels[index],
                      schema.enumLabels[index]
                    )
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
  descriptionId,
}: {
  fieldId: string
  title: string
  description?: string
  descriptionId?: string
}) {
  return (
    <>
      <Label htmlFor={fieldId} className="font-medium text-[11px]">
        {title}
      </Label>
      {description ? (
        <p id={descriptionId} className="text-[10px] text-muted-foreground leading-snug">
          {description}
        </p>
      ) : null}
    </>
  )
}

function asStringArray(value: unknown, fallback: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === 'string')
  }
  if (Array.isArray(fallback)) {
    return fallback.filter((entry): entry is string => typeof entry === 'string')
  }
  return []
}

function FileAssociationsField({
  fieldId,
  title,
  description,
  value,
  schemaDefault,
  onChange,
}: {
  fieldId: string
  title: string
  description?: string
  value: unknown
  schemaDefault: unknown
  onChange: (next: unknown) => void
}) {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const languages = useMemo(() => listLanguages(manifests), [manifests])
  const suggestions = useMemo(
    () => languages.map((language) => ({ id: language.id, label: language.label })),
    [languages]
  )
  const lines = asStringArray(value, schemaDefault)
  const pairs = useMemo(() => pairsFromAssociationLines(lines), [lines])
  const descriptionId = description ? `${fieldId}-desc` : undefined

  return (
    <div className="space-y-1.5">
      <FieldHeader
        fieldId={fieldId}
        title={title}
        description={description}
        descriptionId={descriptionId}
      />
      <StringPairListEditor
        id={fieldId}
        value={pairs}
        onChange={(next) => onChange(associationLinesFromPairs(next))}
        valueSuggestions={suggestions}
        keyPlaceholder="*.4DProject"
        valuePlaceholder="json"
        keyColumnLabel={t('settings.fileAssociation.path')}
        valueColumnLabel={t('settings.fileAssociation.language')}
        addLabel={t('settings.addItem')}
        removeLabel={t('settings.removeItem')}
        aria-label={title}
        aria-describedby={descriptionId}
      />
    </div>
  )
}

function pointInRect(x: number, y: number, rect: DOMRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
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
  const dropRef = useRef<HTMLDivElement>(null)
  const [dragOver, setDragOver] = useState(false)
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

  useEffect(() => {
    if (!bridge?.subscribeNativeFileDrop) return
    return bridge.subscribeNativeFileDrop((event) => {
      const el = dropRef.current
      if (!el) return
      if (event.type === 'leave') {
        setDragOver(false)
        return
      }
      const over = pointInRect(event.x, event.y, el.getBoundingClientRect())
      if (event.type === 'enter' || event.type === 'over') {
        setDragOver(over)
        return
      }
      setDragOver(false)
      if (!over) return
      const path = event.paths[0]
      if (path) onChange(path)
    })
  }, [bridge, onChange])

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
      <div
        ref={dropRef}
        className={cn(
          'flex max-w-2xl gap-2 rounded-md transition-[box-shadow,background-color]',
          dragOver && 'bg-primary/5 ring-2 ring-primary/35 ring-offset-1 ring-offset-background'
        )}
      >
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
