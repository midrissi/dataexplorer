import { Input, Label, ScrollArea } from '@4d/ui'
import { CodeEditor } from '@4d/ui/code-editor'
import { Loader2 } from 'lucide-react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  BinaryObjectViewer,
  isPrivateBinaryObject,
  PRIVATE_BINARY_OBJECT_KEY,
} from '~/components/BinaryObjectViewer'
import { EntityFormTemplatedAttrField } from '~/components/EntityFormTemplatedAttrField'
import { EntityFormUploadField } from '~/components/EntityFormUploadField'
import { EntityFormValueOrTemplateField } from '~/components/EntityFormValueOrTemplateField'
import { useEditorLabels, useTranslation } from '~/i18n'
import { useCodeEditorPrefs, useUpdateCodeEditorPrefs } from '~/store/settings'

// Object attribute field: JSON code editor, syncs with form data when valid
function EntityFormObjectField({
  attr,
  fieldValue,
  onFieldChange,
  fieldIdPrefix,
}: {
  attr: SchemaAttr
  fieldValue: unknown
  onFieldChange: (field: string, value: unknown) => void
  fieldIdPrefix: string
}) {
  const { t } = useTranslation()
  const editorLabels = useEditorLabels()
  const codeEditorPrefs = useCodeEditorPrefs()
  const updateCodeEditorPrefs = useUpdateCodeEditorPrefs()
  const fieldId = `${fieldIdPrefix}-${attr.name}`
  const valueObj =
    fieldValue !== null && typeof fieldValue === 'object' && !Array.isArray(fieldValue)
      ? fieldValue
      : {}

  const [rawString, setRawString] = useState(() => JSON.stringify(valueObj, null, 2))
  const [parseError, setParseError] = useState<string | null>(null)
  const lastPushedValueRef = useRef<object | null>(null)

  // Sync from parent only when field value is replaced from outside (e.g. new entity loaded).
  // Skip when the update came from our own handleChange so we don't overwrite user typing.
  useEffect(() => {
    const v =
      fieldValue !== null && typeof fieldValue === 'object' && !Array.isArray(fieldValue)
        ? fieldValue
        : {}
    if (v === lastPushedValueRef.current) return
    lastPushedValueRef.current = v
    setRawString(JSON.stringify(v, null, 2))
    setParseError(null)
  }, [fieldValue])

  const handleChange = useCallback(
    (value: string) => {
      setRawString(value)
      try {
        const parsed = JSON.parse(value || '{}')
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          setParseError(t('entity.valueMustBeJsonObject'))
          return
        }
        setParseError(null)
        lastPushedValueRef.current = parsed
        onFieldChange(attr.name, parsed)
      } catch {
        setParseError(t('entity.invalidJson'))
      }
    },
    [attr.name, onFieldChange, t]
  )

  // 4D private binary object: not editable as JSON — show the dedicated viewer.
  if (isPrivateBinaryObject(fieldValue)) {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={fieldId} className="text-sm">
          {attr.name}
        </Label>
        <div id={fieldId}>
          <BinaryObjectViewer base64={fieldValue[PRIVATE_BINARY_OBJECT_KEY]} name={attr.name} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className="text-sm">
        {attr.name}
      </Label>
      <div id={fieldId} className="rounded-md">
        <CodeEditor
          value={rawString}
          onChange={handleChange}
          language="json"
          height="160px"
          showLineNumbers
          highlightActiveLine
          error={!!parseError}
          toolbar
          labels={editorLabels}
          editorPrefs={codeEditorPrefs}
          onEditorPrefsChange={updateCodeEditorPrefs}
        />
      </div>
      {parseError && (
        <p className="text-destructive text-xs" role="alert">
          {parseError}
        </p>
      )}
    </div>
  )
}

function EntityFormDurationField({
  attr,
  fieldValue,
  onFieldChange,
  fieldIdPrefix,
}: {
  attr: SchemaAttr
  fieldValue: unknown
  onFieldChange: (field: string, value: number | null) => void
  fieldIdPrefix: string
}) {
  const { t } = useTranslation()
  const fieldId = `${fieldIdPrefix}-${attr.name}`
  const formatted = durationValueToInputValue(fieldValue)
  const [rawString, setRawString] = useState(formatted)
  const lastPushedRef = useRef<number | null>(null)

  useEffect(() => {
    const same =
      (fieldValue == null && lastPushedRef.current == null) ||
      (typeof fieldValue === 'number' && fieldValue === lastPushedRef.current)
    if (same) return
    lastPushedRef.current =
      typeof fieldValue === 'number' && !Number.isNaN(fieldValue) ? fieldValue : null
    setRawString(durationValueToInputValue(fieldValue))
  }, [fieldValue])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setRawString(next)
    const parsed = parseDurationInput(next)
    if (parsed !== null) {
      lastPushedRef.current = parsed
      onFieldChange(attr.name, parsed)
      // Do not setRawString(formatted) here: it overwrites the user's input while typing
      // (e.g. "1h" → "01:00:00" prevents typing "1h 30m"). Sync from props happens in useEffect.
    } else {
      lastPushedRef.current = null
      onFieldChange(attr.name, null)
    }
  }

  const handleBlur = () => {
    // Normalize display to HH:MM:SS on blur so it matches the saved value
    setRawString(durationValueToInputValue(fieldValue))
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={fieldId} className="text-sm">
        {attr.name}
      </Label>
      <Input
        id={fieldId}
        type="text"
        value={rawString}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={t('entity.durationPlaceholder')}
      />
    </div>
  )
}

import { ErrorList } from '~/components/ErrorList'
import { api } from '~/lib/api'
import { durationValueToInputValue, parseDurationInput } from '~/lib/duration'
import {
  type EntityFormFieldMode,
  entityFormValueForMode,
  initialEntityFormFieldMode,
  isSwitchableEntityAttrType,
  shouldSyncEntityFormFromProps,
  switchableEntityAttrKind,
} from '~/lib/entity-form-field-mode'
import { isNumberAttrType, prepareEntityFormData } from '~/lib/env/coerce-entity-data'

export type EntityFormMode = 'create' | 'edit'

export type SchemaAttr = {
  name: string
  type: string
  kind: string
  readOnly?: boolean
  autosequence?: boolean
}

function getDisplayableAttributes(
  schema: { key: string | undefined; attributes: SchemaAttr[] } | null,
  mode: EntityFormMode
): SchemaAttr[] {
  if (!schema) return []
  const systemFields = new Set(['__TIMESTAMP', '__KEY', '__STAMP', '__DATACLASS'])
  const primaryKey = schema.key
  return schema.attributes.filter((attr) => {
    if (systemFields.has(attr.name)) return false
    // Show primary key only when creating; hide when editing (cannot change)
    if (mode === 'edit' && attr.name === primaryKey) return false
    if (attr.kind === 'relatedEntity' || attr.kind === 'relatedEntities') return false
    if (attr.readOnly) return false
    return true
  })
}

export interface EntityFormProps {
  dataclassName: string
  initialData: Record<string, unknown>
  mode: EntityFormMode
  /** For edit mode: entity ID (e.g. for file upload context). Optional for create. */
  entityId?: string | null
  onSubmit: (data: Record<string, unknown>) => Promise<void>
  /** Live field updates (e.g. persist generate/create config without an Apply click). */
  onValuesChange?: (data: Record<string, unknown>) => void
  /** Scroll height for form area (e.g. "300px"). Default "300px". */
  scrollHeight?: string
  /** Prefix for field ids (for a11y). Default "entity-form". */
  fieldIdPrefix?: string
  /** Called when submit starts or finishes so parent can show loading state. */
  onSubmittingChange?: (submitting: boolean) => void
  /** Called when canSubmit changes (e.g. form has no fields in form mode). */
  onCanSubmitChange?: (canSubmit: boolean) => void
  /** When true, focus the first non-autosequence field once the form has fields (e.g. when modal opens). */
  autoFocusFirstField?: boolean
  /** When false, do not render inline error (e.g. when parent shows error in a banner). Default true. */
  showError?: boolean
}

export interface EntityFormHandle {
  submit: () => Promise<void>
  getFormData: () => Record<string, unknown>
  /** Focus the first focusable field (input, textarea, select, or checkbox). */
  focusFirstField: () => void
}

export const EntityForm = forwardRef<EntityFormHandle, EntityFormProps>(function EntityForm(
  {
    dataclassName,
    initialData,
    mode,
    entityId: _entityId,
    onSubmit,
    onValuesChange,
    scrollHeight = '300px',
    fieldIdPrefix = 'entity-form',
    onSubmittingChange,
    onCanSubmitChange,
    autoFocusFirstField = false,
    showError = true,
  },
  ref
) {
  const { t } = useTranslation()
  const [formData, setFormData] = useState<Record<string, unknown>>(initialData)
  const [schema, setSchema] = useState<Awaited<ReturnType<typeof api.getDataclassSchema>> | null>(
    null
  )
  const [schemaLoading, setSchemaLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const hasAutoFocusedRef = useRef(false)
  const formDataRef = useRef(formData)
  formDataRef.current = formData
  const onValuesChangeRef = useRef(onValuesChange)
  onValuesChangeRef.current = onValuesChange

  // Sync from initialData when it changes (e.g. dialog opened with new data)
  const [dataVersion, setDataVersion] = useState(0)

  useEffect(() => {
    if (!dataclassName) {
      setSchema(null)
      return
    }
    setSchemaLoading(true)
    api
      .getDataclassSchema(dataclassName)
      .then((s) => {
        setSchema(s)
        setSchemaLoading(false)
      })
      .catch(() => {
        setSchema(null)
        setSchemaLoading(false)
      })
  }, [dataclassName])

  const displayableAttributes = useMemo(
    () => getDisplayableAttributes(schema, mode),
    [schema, mode]
  )
  const switchableAttributes = useMemo(
    () => displayableAttributes.filter((attr) => isSwitchableEntityAttrType(attr.type)),
    [displayableAttributes]
  )

  const [fieldModes, setFieldModes] = useState<Record<string, EntityFormFieldMode>>({})
  const displayableAttributesRef = useRef(displayableAttributes)
  displayableAttributesRef.current = displayableAttributes

  const emitValues = useCallback((next: Record<string, unknown>) => {
    onValuesChangeRef.current?.(prepareEntityFormData(next, displayableAttributesRef.current))
  }, [])

  // Replace local state only when the parent loaded a different entity/config —
  // not when it echoed a live persist of the same fields (avoids cursor loss).
  useEffect(() => {
    const current = formDataRef.current
    if (!shouldSyncEntityFormFromProps(current, initialData, displayableAttributesRef.current)) {
      setFieldModes((prev) => {
        if (switchableAttributes.length === 0) return prev
        const next = { ...prev }
        let changed = false
        for (const attr of switchableAttributes) {
          if (next[attr.name] != null) continue
          next[attr.name] = initialEntityFormFieldMode(initialData[attr.name])
          changed = true
        }
        return changed ? next : prev
      })
      return
    }
    formDataRef.current = initialData
    setFormData(initialData)
    setError(null)
    setDataVersion((version) => version + 1)
    setFieldModes(() => {
      const next: Record<string, EntityFormFieldMode> = {}
      for (const attr of switchableAttributes) {
        next[attr.name] = initialEntityFormFieldMode(initialData[attr.name])
      }
      return next
    })
  }, [initialData, switchableAttributes])

  useEffect(() => {
    return () => {
      const emit = onValuesChangeRef.current
      if (!emit) return
      emit(prepareEntityFormData(formDataRef.current, displayableAttributesRef.current))
    }
  }, [])

  const canSubmit = displayableAttributes.length > 0
  useEffect(() => {
    onCanSubmitChange?.(canSubmit)
  }, [canSubmit, onCanSubmitChange])

  const handleFormFieldChange = useCallback(
    (field: string, value: unknown) => {
      const next = { ...formDataRef.current, [field]: value }
      formDataRef.current = next
      setFormData(next)
      emitValues(next)
    },
    [emitValues]
  )

  const handleFieldModeChange = useCallback(
    (attrName: string, nextMode: EntityFormFieldMode, applyToAll: boolean) => {
      const current = fieldModes[attrName] ?? 'value'
      if (!applyToAll && nextMode === current) return
      const targets = applyToAll
        ? switchableAttributes
        : switchableAttributes.filter((attr) => attr.name === attrName)
      if (targets.length === 0) return
      setFieldModes((prev) => {
        const next = { ...prev }
        for (const attr of targets) next[attr.name] = nextMode
        return next
      })
      const next = { ...formDataRef.current }
      for (const attr of targets) {
        const kind = switchableEntityAttrKind(attr.type)
        if (!kind) continue
        next[attr.name] = entityFormValueForMode(kind, next[attr.name], nextMode)
      }
      formDataRef.current = next
      setFormData(next)
      emitValues(next)
    },
    [emitValues, fieldModes, switchableAttributes]
  )

  const submit = useCallback(async () => {
    setError(null)
    onSubmittingChange?.(true)
    try {
      const prepared = prepareEntityFormData(formData, displayableAttributes)
      await onSubmit(prepared)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'create'
            ? t('entity.failedToCreateEntity')
            : t('entity.failedToSave')
      )
    } finally {
      onSubmittingChange?.(false)
    }
  }, [displayableAttributes, formData, onSubmit, mode, onSubmittingChange, t])

  const getFormData = useCallback(
    () => prepareEntityFormData(formData, displayableAttributes),
    [displayableAttributes, formData]
  )

  const focusFirstField = useCallback(() => {
    const form = formRef.current
    if (!form || displayableAttributes.length === 0) return
    const firstNonAutosequence = displayableAttributes.find((attr) => !attr.autosequence)
    const attr = firstNonAutosequence ?? displayableAttributes[0]
    const fieldId = `${fieldIdPrefix}-${attr.name}`
    const el = form.querySelector(`[id="${fieldId}"]`) as HTMLElement | null
    if (!el) return
    // If the element is a container (e.g. object field wrapper), focus first focusable descendant
    const focusable =
      el.tagName === 'DIV' || el.tagName === 'SPAN'
        ? ((el.querySelector(
            'textarea, input:not([type="hidden"]), [contenteditable="true"]'
          ) as HTMLElement | null) ?? el)
        : el
    if (focusable?.focus) focusable.focus()
  }, [displayableAttributes, fieldIdPrefix])

  // Auto-focus first non-autosequence field when form becomes ready (e.g. modal opened)
  useEffect(() => {
    if (
      !autoFocusFirstField ||
      hasAutoFocusedRef.current ||
      displayableAttributes.length === 0 ||
      schemaLoading
    )
      return
    hasAutoFocusedRef.current = true
    const t = setTimeout(() => focusFirstField(), 0)
    return () => clearTimeout(t)
  }, [autoFocusFirstField, displayableAttributes.length, schemaLoading, focusFirstField])

  useImperativeHandle(
    ref,
    () => ({
      submit,
      getFormData,
      focusFirstField,
    }),
    [submit, getFormData, focusFirstField]
  )

  const renderFormField = (attr: SchemaAttr) => {
    const fieldValue = formData[attr.name]
    const fieldId = `${fieldIdPrefix}-${attr.name}`

    if (attr.type === 'image' || attr.type === 'blob') {
      return (
        <EntityFormUploadField
          key={attr.name}
          attr={attr}
          fieldValue={fieldValue}
          thisRoot={formData}
          mode={fieldModes[attr.name] ?? initialEntityFormFieldMode(fieldValue)}
          onModeChange={(next, applyToAll) => handleFieldModeChange(attr.name, next, applyToAll)}
          onFieldChange={handleFormFieldChange}
          fieldIdPrefix={fieldIdPrefix}
        />
      )
    }

    if (attr.type === 'bool' || isNumberAttrType(attr.type) || attr.type === 'date') {
      return (
        <EntityFormValueOrTemplateField
          key={`${attr.name}-${dataVersion}`}
          attrName={attr.name}
          attrType={attr.type}
          fieldId={fieldId}
          fieldValue={fieldValue}
          thisRoot={formData}
          mode={fieldModes[attr.name] ?? initialEntityFormFieldMode(fieldValue)}
          onModeChange={(next, applyToAll) => handleFieldModeChange(attr.name, next, applyToAll)}
          onFieldChange={handleFormFieldChange}
        />
      )
    }

    if (attr.type === 'duration') {
      return (
        <EntityFormDurationField
          key={attr.name}
          attr={attr}
          fieldValue={fieldValue}
          onFieldChange={handleFormFieldChange}
          fieldIdPrefix={fieldIdPrefix}
        />
      )
    }

    if (attr.type === 'object') {
      return (
        <EntityFormObjectField
          key={attr.name}
          attr={attr}
          fieldValue={fieldValue}
          onFieldChange={handleFormFieldChange}
          fieldIdPrefix={fieldIdPrefix}
        />
      )
    }

    return (
      <EntityFormTemplatedAttrField
        key={attr.name}
        attrName={attr.name}
        attrType={attr.type}
        fieldId={fieldId}
        fieldValue={fieldValue}
        thisRoot={formData}
        onFieldChange={handleFormFieldChange}
      />
    )
  }

  const isFillHeight = scrollHeight === '100%'
  const rootClassName = isFillHeight ? 'flex h-full min-h-0 flex-col py-4' : 'py-4'
  const contentStyle = isFillHeight ? undefined : { height: scrollHeight }
  const contentClassName = isFillHeight ? 'h-full min-h-0 flex-1' : ''

  const handleFormSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (canSubmit) void submit()
    },
    [canSubmit, submit]
  )

  return (
    <form ref={formRef} className={rootClassName} onSubmit={handleFormSubmit}>
      {/* Hidden submit so Enter in any input submits the form (implicit submission) */}
      <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>
        Submit
      </button>
      {schemaLoading ? (
        <div
          className={`flex items-center justify-center ${contentClassName}`}
          style={contentStyle}
        >
          <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        </div>
      ) : displayableAttributes.length === 0 ? (
        <div
          className={`text-muted-foreground flex items-center justify-center text-sm ${contentClassName}`}
          style={contentStyle}
        >
          {schema ? t('entity.noEditableFields') : t('entity.loadingSchema')}
        </div>
      ) : (
        <ScrollArea
          className={contentClassName}
          style={isFillHeight ? { minHeight: 0 } : { height: scrollHeight }}
        >
          <div className="space-y-4 pr-4">
            {displayableAttributes.map((attr) => renderFormField(attr))}
          </div>
        </ScrollArea>
      )}
      {showError && error && <ErrorList error={error} variant="inline" />}
    </form>
  )
})
