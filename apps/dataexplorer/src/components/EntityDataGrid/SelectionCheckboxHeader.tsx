import { Checkbox } from '@4d/ui'
import type { IHeaderParams } from 'ag-grid-community'
import { useTranslation } from '~/i18n'
import type { SelectionCheckboxContext } from './SelectionCheckboxCellRenderer'

export function SelectionCheckboxHeader(props: IHeaderParams) {
  const { t } = useTranslation()
  const ctx = props.context as SelectionCheckboxContext | undefined
  if (!ctx?.getPageCheckState || !ctx.onSetPageChecked) return null

  const pageCheckState = ctx.getPageCheckState()
  const disabled = ctx.isPageEmpty?.() ?? false

  return (
    <div className="flex h-full w-full items-center justify-center">
      <Checkbox
        checked={pageCheckState}
        disabled={disabled}
        aria-label={t('entity.checkAllOnPage')}
        onCheckedChange={(value) => {
          ctx.onSetPageChecked(value === true)
        }}
      />
    </div>
  )
}
