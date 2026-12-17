import type { ConfigurationPropertySchema } from '@4d/ide-extension-api'
import {
  associationLinesFromPairs,
  Button,
  Checkbox,
  cn,
  Input,
  PasswordInput,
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
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { translateOr } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { humanizeSettingLabel } from '../lib/humanize-setting-label'
import { useNativeBridge } from '../providers/native-bridge-context'
import { configurationStore } from '../services/configuration-store'
import { listLanguages } from '../services/editor-registry'
import {
  extensionHasMessage,
  resolveContributionLabel,
  resolveExtensionText,
  translateExtensionMessage,
} from '../services/extension-i18n'
import { SettingFieldLabel, type SettingLayerHint } from './setting-field-label'
import { SettingsChrome, SettingsChromeRow } from './settings-chrome'
import { useSettingsScope } from './settings-scope'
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
  const { scope } = useSettingsScope()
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
  const { t } = useIdeTranslation()

  const onChange = useCallback(
    (next: unknown) => {
      void configurationStore.update(configKey, next, scope)
    },
    [configKey, scope]
  )

  const clearOverride = useCallback(() => {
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

  if (!schema) return null

  const humanized = humanizeSettingLabel(label)
  const configKeyName = `config.${label}`
  const title = extensionHasMessage(extensionId, configKeyName)
    ? translateExtensionMessage(extensionId, configKeyName)
    : schema.description && extensionHasMessage(extensionId, schema.description)
      ? translateExtensionMessage(extensionId, schema.description)
      : translateOr(`settings.field.${configKey}`, humanized)
  const rawDescription = schema.description
    ? resolveContributionLabel(
        extensionId,
        schema.description,
        `settings.field.${configKey}.description`
      )
    : undefined
  // Avoid repeating the same label under the title (common when description is a short i18n key).
  const description =
    rawDescription && rawDescription.trim().toLocaleLowerCase() !== title.trim().toLocaleLowerCase()
      ? rawDescription
      : undefined

  const headerProps = {
    fieldId,
    title,
    description,
    hasOverride,
    hint: layerHint,
    onReset: clearOverride,
    onMoveToParent: moveToParent,
    canMoveToParent,
    muted: inherited,
  }

  let control: ReactNode = null

  if (schema.editor === 'executable-path') {
    control = (
      <ExecutablePathField {...headerProps} value={String(value ?? '')} onChange={onChange} />
    )
  } else if (schema.editor === 'file-associations') {
    control = (
      <FileAssociationsField
        {...headerProps}
        value={value}
        schemaDefault={schema.default}
        onChange={onChange}
      />
    )
  } else if (schema.type === 'array') {
    const items = Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === 'string')
      : Array.isArray(schema.default)
        ? schema.default.filter((entry): entry is string => typeof entry === 'string')
        : []
    const descriptionId = description ? `${fieldId}-desc` : undefined
    control = (
      <div className="space-y-1.5">
        <FieldHeader {...headerProps} descriptionId={descriptionId} />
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
  } else if (schema.type === 'boolean') {
    const descriptionId = description ? `${fieldId}-desc` : undefined
    control = (
      <div className="flex items-start gap-2.5">
        <Checkbox
          id={fieldId}
          checked={Boolean(value)}
          onCheckedChange={(checked) => onChange(checked === true)}
          className="mt-0.5"
          aria-describedby={descriptionId}
        />
        <div className="min-w-0 space-y-0.5">
          <SettingFieldLabel
            fieldId={fieldId}
            title={title}
            hasOverride={hasOverride}
            hint={layerHint}
            onReset={clearOverride}
            onMoveToParent={moveToParent}
            canMoveToParent={canMoveToParent}
            muted={inherited}
          />
          {description ? (
            <p id={descriptionId} className="text-muted-foreground text-[10px] leading-snug">
              {description}
            </p>
          ) : null}
        </div>
      </div>
    )
  } else if (schema.enum) {
    control = (
      <div className="space-y-1.5">
        <FieldHeader {...headerProps} />
        <Select value={String(value ?? schema.default ?? '')} onValueChange={onChange}>
          <SelectTrigger id={fieldId} className={cn('max-w-md', inherited && 'opacity-80')}>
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
  } else if (
    schema.type === 'string' &&
    (schema.secret === true || /(api[_-]?key|password|secret|token|credential)/i.test(label))
  ) {
    control = (
      <div className="space-y-1.5">
        <FieldHeader {...headerProps} />
        <PasswordInput
          id={fieldId}
          className={cn('max-w-md', inherited && 'opacity-80')}
          value={String(value ?? schema.default ?? '')}
          autoComplete="off"
          showPasswordLabel={t('extensions.showSecret')}
          hidePasswordLabel={t('extensions.hideSecret')}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    )
  } else {
    control = (
      <div className="space-y-1.5">
        <FieldHeader {...headerProps} />
        <Input
          id={fieldId}
          className={cn('max-w-md', inherited && 'opacity-80')}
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

  return control
}

function FieldHeader({
  fieldId,
  title,
  description,
  descriptionId,
  hasOverride,
  hint,
  onReset,
  onMoveToParent,
  canMoveToParent,
  muted,
}: {
  fieldId: string
  title: string
  description?: string
  descriptionId?: string
  hasOverride: boolean
  hint: SettingLayerHint
  onReset: () => void
  onMoveToParent?: () => void
  canMoveToParent?: boolean
  muted?: boolean
}) {
  return (
    <>
      <SettingFieldLabel
        fieldId={fieldId}
        title={title}
        hasOverride={hasOverride}
        hint={hint}
        onReset={onReset}
        onMoveToParent={onMoveToParent}
        canMoveToParent={canMoveToParent}
        muted={muted}
      />
      {description ? (
        <p id={descriptionId} className="text-muted-foreground text-[10px] leading-snug">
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
  hasOverride,
  hint,
  onReset,
  onMoveToParent,
  canMoveToParent,
  muted,
}: {
  fieldId: string
  title: string
  description?: string
  value: unknown
  schemaDefault: unknown
  onChange: (next: unknown) => void
  hasOverride: boolean
  hint: SettingLayerHint
  onReset: () => void
  onMoveToParent?: () => void
  canMoveToParent?: boolean
  muted?: boolean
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
        hasOverride={hasOverride}
        hint={hint}
        onReset={onReset}
        onMoveToParent={onMoveToParent}
        canMoveToParent={canMoveToParent}
        muted={muted}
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
  hasOverride,
  hint,
  onReset,
  onMoveToParent,
  canMoveToParent,
  muted,
}: {
  fieldId: string
  title: string
  description?: string
  value: string
  onChange: (next: string) => void
  hasOverride: boolean
  hint: SettingLayerHint
  onReset: () => void
  onMoveToParent?: () => void
  canMoveToParent?: boolean
  muted?: boolean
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
      <FieldHeader
        fieldId={fieldId}
        title={title}
        description={description}
        hasOverride={hasOverride}
        hint={hint}
        onReset={onReset}
        onMoveToParent={onMoveToParent}
        canMoveToParent={canMoveToParent}
        muted={muted}
      />
      <div
        ref={dropRef}
        className={cn(
          'flex max-w-2xl gap-2 rounded-md transition-[box-shadow,background-color]',
          dragOver && 'bg-primary/5 ring-primary/35 ring-offset-background ring-2 ring-offset-1'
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
