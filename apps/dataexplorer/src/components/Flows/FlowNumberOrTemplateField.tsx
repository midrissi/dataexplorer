import {
  cn,
  Input,
  SegmentedControl,
  type SegmentedControlOption,
  TemplatedTextInput,
} from '@4d/ui'
import { Braces, Hash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTemplatedEnvFieldProps } from '~/components/Environments/use-templated-env-field-props'
import { useTranslation } from '~/i18n'
import {
  type EntityFormFieldMode,
  entityFormValueForMode,
  initialEntityFormFieldMode,
  numberDisplayValue,
  toPickerNumberValue,
} from '~/lib/entity-form-field-mode'
import { inspectorControlClass } from './FlowInspectorSection'

export function FlowNumberOrTemplateField({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  id: string
  label: string
  hint?: string
  value: number | string | undefined
  onChange: (next: number | string) => void
  placeholder?: string
}) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<EntityFormFieldMode>(() => initialEntityFormFieldMode(value))
  const envField = useTemplatedEnvFieldProps({
    field: { name: 'count', type: 'int' },
  })

  const modeOptions = useMemo(
    (): SegmentedControlOption<EntityFormFieldMode>[] => [
      {
        value: 'value',
        label: t('entity.fieldModeNumber'),
        icon: Hash,
        ariaLabel: t('entity.fieldModeNumberAria', { field: label }),
      },
      {
        value: 'template',
        label: t('entity.fieldModeTemplate'),
        icon: Braces,
        ariaLabel: t('entity.fieldModeTemplateAria', { field: label }),
      },
    ],
    [label, t]
  )

  const setModeAndValue = (next: EntityFormFieldMode) => {
    setMode(next)
    const converted = entityFormValueForMode('number', value, next)
    if (converted == null) {
      onChange('')
      return
    }
    if (typeof converted === 'number' || typeof converted === 'string') {
      onChange(converted)
    }
  }

  return (
    <div className="block space-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
          {label}
        </span>
        <SegmentedControl
          size="sm"
          value={mode}
          options={modeOptions}
          onValueChange={setModeAndValue}
          aria-label={t('entity.fieldModeGroupAria', { field: label })}
        />
      </div>
      {mode === 'template' ? (
        <TemplatedTextInput
          id={id}
          inputMode="decimal"
          placeholder={placeholder ?? t('entity.numberOrTemplatePlaceholder')}
          value={numberDisplayValue(value)}
          onChange={(next) => onChange(next)}
          className={cn('font-mono', inspectorControlClass())}
          {...envField}
        />
      ) : (
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          className={inspectorControlClass()}
          placeholder={placeholder}
          value={toPickerNumberValue(value)}
          onChange={(e) => {
            const raw = e.target.value
            if (raw === '') {
              onChange('')
              return
            }
            const n = Number(raw)
            onChange(Number.isFinite(n) ? n : raw)
          }}
        />
      )}
      {hint ? <p className="text-muted-foreground/80 text-[10px] leading-snug">{hint}</p> : null}
    </div>
  )
}
