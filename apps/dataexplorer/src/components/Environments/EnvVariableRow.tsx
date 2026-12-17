import {
  Button,
  Checkbox,
  cn,
  Input,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@4d/ui'
import { Trash2 } from 'lucide-react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useTranslation } from '~/i18n'
import type { EnvVariable } from '~/lib/env'
import { mobileMenuCollisionProps, mobileMenuContentClass } from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'

function EnvVarFieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
      {children}
    </span>
  )
}

type EnvVarField = 'key' | 'initial' | 'current'

function focusAdjacentEnvVarRow(event: KeyboardEvent<HTMLInputElement>, field: EnvVarField) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const row = event.currentTarget.closest('[data-env-var-row]')
  const list = row?.parentElement
  if (!row || !list) return
  const rows = [...list.querySelectorAll<HTMLElement>(':scope > [data-env-var-row]')]
  const index = rows.indexOf(row as HTMLElement)
  if (index < 0) return
  const next = rows[event.key === 'ArrowUp' ? index - 1 : index + 1]
  if (!next) return
  const target = next.querySelector<HTMLInputElement>(`[data-env-var-field="${field}"]`)
  if (!target) return
  event.preventDefault()
  target.focus()
  const len = target.value.length
  try {
    target.setSelectionRange(len, len)
  } catch {
    // Some input types (e.g. password in older engines) may not support selection.
  }
}

export function EnvVariableRow({
  row,
  onChange,
  onRemove,
  onRemoveExcept,
}: {
  row: EnvVariable
  onChange: (patch: Partial<EnvVariable>) => void
  onRemove: () => void
  onRemoveExcept: () => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const ValueInput = row.type === 'secret' ? PasswordInput : Input
  const fieldClass = mobile
    ? 'h-9 font-mono text-sm'
    : 'h-6 rounded-none border-0 bg-transparent px-1.5 font-mono text-xs shadow-none focus-visible:ring-0'

  const onRemoveClick = (event: { shiftKey: boolean }) => {
    if (event.shiftKey) {
      onRemoveExcept()
      return
    }
    onRemove()
  }

  if (mobile) {
    return (
      <div
        data-env-var-row
        data-env-var-id={row.id}
        className={cn(
          'border-border/50 space-y-2.5 border-b px-3 py-3',
          !row.enabled && 'opacity-55'
        )}
      >
        <div className="flex items-center gap-1.5">
          <Checkbox
            checked={row.enabled}
            onCheckedChange={(checked) => onChange({ enabled: checked === true })}
            aria-label={t('environments.enabled')}
            className="h-5 w-5 shrink-0"
          />
          <Input
            value={row.key}
            onChange={(e) => onChange({ key: e.target.value })}
            onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'key')}
            data-env-var-field="key"
            placeholder={t('environments.variablePlaceholder')}
            aria-label={t('environments.variable')}
            className={cn('min-w-0 flex-1', fieldClass)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive h-9 w-9 shrink-0"
            onClick={onRemoveClick}
            aria-label={t('environments.removeVariable')}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-1">
          <EnvVarFieldLabel>{t('environments.type')}</EnvVarFieldLabel>
          <Select
            value={row.type}
            onValueChange={(type) => onChange({ type: type === 'secret' ? 'secret' : 'default' })}
          >
            <SelectTrigger className="h-9 w-full text-sm" aria-label={t('environments.type')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={mobileMenuContentClass()} {...mobileMenuCollisionProps}>
              <SelectItem className="min-h-12 py-3 text-sm" value="default">
                {t('environments.typeDefault')}
              </SelectItem>
              <SelectItem className="min-h-12 py-3 text-sm" value="secret">
                {t('environments.typeSecret')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <EnvVarFieldLabel>{t('environments.initialValue')}</EnvVarFieldLabel>
          <ValueInput
            value={row.initialValue ?? ''}
            onChange={(e) => {
              const initialValue = e.target.value
              const previousInitial = row.initialValue ?? ''
              const syncCurrent = row.value === previousInitial
              onChange(syncCurrent ? { initialValue, value: initialValue } : { initialValue })
            }}
            onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'initial')}
            data-env-var-field="initial"
            placeholder={t('environments.initialValue')}
            aria-label={t('environments.initialValue')}
            className={cn('w-full', fieldClass)}
          />
        </div>
        <div className="space-y-1">
          <EnvVarFieldLabel>{t('environments.currentValue')}</EnvVarFieldLabel>
          <ValueInput
            value={row.value}
            onChange={(e) => onChange({ value: e.target.value })}
            onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'current')}
            data-env-var-field="current"
            placeholder={t('environments.currentValue')}
            aria-label={t('environments.currentValue')}
            className={cn('w-full', fieldClass)}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      data-env-var-row
      data-env-var-id={row.id}
      className={cn(
        'group border-border/50 grid grid-cols-[1.5rem_minmax(7rem,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_1.75rem] items-center gap-1 border-b px-2 py-1',
        'hover:bg-muted/30',
        !row.enabled && 'opacity-55'
      )}
    >
      <Checkbox
        checked={row.enabled}
        onCheckedChange={(checked) => onChange({ enabled: checked === true })}
        aria-label={t('environments.enabled')}
      />
      <Input
        value={row.key}
        onChange={(e) => onChange({ key: e.target.value })}
        onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'key')}
        data-env-var-field="key"
        placeholder={t('environments.variablePlaceholder')}
        className={fieldClass}
      />
      <ValueInput
        value={row.initialValue ?? ''}
        onChange={(e) => {
          const initialValue = e.target.value
          const previousInitial = row.initialValue ?? ''
          const syncCurrent = row.value === previousInitial
          onChange(syncCurrent ? { initialValue, value: initialValue } : { initialValue })
        }}
        onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'initial')}
        data-env-var-field="initial"
        placeholder={t('environments.initialValue')}
        className={fieldClass}
      />
      <ValueInput
        value={row.value}
        onChange={(e) => onChange({ value: e.target.value })}
        onKeyDown={(e) => focusAdjacentEnvVarRow(e, 'current')}
        data-env-var-field="current"
        placeholder={t('environments.currentValue')}
        className={fieldClass}
      />
      <Select
        value={row.type}
        onValueChange={(type) => onChange({ type: type === 'secret' ? 'secret' : 'default' })}
      >
        <SelectTrigger className="h-6 border-0 bg-transparent px-1 text-[10px] shadow-none focus:ring-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="default">{t('environments.typeDefault')}</SelectItem>
          <SelectItem value="secret">{t('environments.typeSecret')}</SelectItem>
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-destructive h-5 w-5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
        onClick={onRemoveClick}
        aria-label={t('environments.removeVariable')}
      >
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  )
}
