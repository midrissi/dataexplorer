import {
  Checkbox,
  DatePicker,
  Input,
  Label,
  SegmentedControl,
  type SegmentedControlOption,
  TemplatedTextInput,
} from '@4d/ui'
import { Braces, CalendarDays, Hash, ToggleLeft } from 'lucide-react'
import { useMemo } from 'react'
import { useTemplatedEnvFieldProps } from '~/components/Environments/use-templated-env-field-props'
import { getIntlLocale, useTranslation } from '~/i18n'
import {
  boolDisplayValue,
  dateDisplayValue,
  type EntityFormFieldMode,
  type EntityFormSwitchableKind,
  numberDisplayValue,
  toPickerBoolValue,
  toPickerDateValue,
  toPickerNumberValue,
} from '~/lib/entity-form-field-mode'
import type { EnvTemplateThis } from '~/lib/env/this-context'

function fieldKind(attrType: string): Exclude<EntityFormSwitchableKind, 'file'> {
  if (attrType === 'bool') return 'bool'
  if (attrType === 'date') return 'date'
  return 'number'
}

export function EntityFormValueOrTemplateField({
  attrName,
  attrType,
  fieldId,
  fieldValue,
  thisRoot,
  mode,
  onModeChange,
  onFieldChange,
}: {
  attrName: string
  attrType: string
  fieldId: string
  fieldValue: unknown
  thisRoot: EnvTemplateThis
  mode: EntityFormFieldMode
  onModeChange: (next: EntityFormFieldMode, applyToAll: boolean) => void
  onFieldChange: (field: string, value: unknown) => void
}) {
  const { t, language } = useTranslation()
  const kind = fieldKind(attrType)
  const fieldEnv = useTemplatedEnvFieldProps({
    thisRoot,
    field: { name: attrName, type: attrType },
  })

  const datePickerLabels = useMemo(
    () => ({
      placeholder: t('entity.datePickerPlaceholder'),
      clear: t('entity.datePickerClear'),
      today: t('entity.datePickerToday'),
      previousMonth: t('entity.datePickerPreviousMonth'),
      nextMonth: t('entity.datePickerNextMonth'),
      month: t('entity.datePickerMonth'),
      year: t('entity.datePickerYear'),
      openCalendar: t('entity.datePickerOpen', { field: attrName }),
    }),
    [attrName, t]
  )

  const modeOptions = useMemo((): SegmentedControlOption<EntityFormFieldMode>[] => {
    const templateOption = {
      value: 'template' as const,
      label: t('entity.fieldModeTemplate'),
      icon: Braces,
      ariaLabel: t('entity.fieldModeTemplateAria', { field: attrName }),
    }
    if (kind === 'date') {
      return [
        {
          value: 'value',
          label: t('entity.fieldModeDate'),
          icon: CalendarDays,
          ariaLabel: t('entity.fieldModeDateAria', { field: attrName }),
        },
        templateOption,
      ]
    }
    if (kind === 'bool') {
      return [
        {
          value: 'value',
          label: t('entity.fieldModeBool'),
          icon: ToggleLeft,
          ariaLabel: t('entity.fieldModeBoolAria', { field: attrName }),
        },
        templateOption,
      ]
    }
    return [
      {
        value: 'value',
        label: t('entity.fieldModeNumber'),
        icon: Hash,
        ariaLabel: t('entity.fieldModeNumberAria', { field: attrName }),
      },
      templateOption,
    ]
  }, [attrName, kind, t])

  const templateValue =
    kind === 'date'
      ? dateDisplayValue(fieldValue)
      : kind === 'bool'
        ? boolDisplayValue(fieldValue)
        : numberDisplayValue(fieldValue)

  const templatePlaceholder =
    kind === 'date'
      ? t('entity.dateOrTemplatePlaceholder')
      : kind === 'bool'
        ? t('entity.boolOrTemplatePlaceholder')
        : t('entity.numberOrTemplatePlaceholder')

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={fieldId} className="text-sm">
          {attrName}
        </Label>
        <SegmentedControl
          value={mode}
          options={modeOptions}
          onValueChange={(next, event) => onModeChange(next, event.shiftKey)}
          aria-label={t('entity.fieldModeGroupAria', { field: attrName })}
          title={t('entity.fieldModeShiftClickHint')}
        />
      </div>
      {mode === 'template' ? (
        <TemplatedTextInput
          id={fieldId}
          inputMode={kind === 'number' ? 'decimal' : undefined}
          placeholder={templatePlaceholder}
          value={templateValue}
          onChange={(value) => onFieldChange(attrName, value === '' ? null : value)}
          {...fieldEnv}
        />
      ) : kind === 'date' ? (
        <DatePicker
          id={fieldId}
          value={toPickerDateValue(fieldValue) || null}
          onChange={(next) => onFieldChange(attrName, next)}
          locale={getIntlLocale(language)}
          labels={datePickerLabels}
          aria-label={attrName}
        />
      ) : kind === 'bool' ? (
        <div className="flex items-center pt-0.5">
          <Checkbox
            id={fieldId}
            checked={toPickerBoolValue(fieldValue)}
            onCheckedChange={(checked) => onFieldChange(attrName, checked === true)}
            aria-label={attrName}
          />
        </div>
      ) : (
        <Input
          id={fieldId}
          type="number"
          inputMode="decimal"
          value={toPickerNumberValue(fieldValue)}
          onChange={(e) => {
            const raw = e.target.value
            onFieldChange(attrName, raw === '' ? null : raw)
          }}
        />
      )}
    </div>
  )
}
