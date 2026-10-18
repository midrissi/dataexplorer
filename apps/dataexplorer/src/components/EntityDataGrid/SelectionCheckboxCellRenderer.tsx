import { Checkbox } from '@4d/ui'
import type { ICellRendererParams } from 'ag-grid-community'
import { useRef } from 'react'
import { useTranslation } from '~/i18n'
import type { PageCheckState } from '~/lib/entity-checked-selection'
import { entityCheckedKey } from '~/lib/entity-checked-selection'
import type { Entity } from '~/store'

export type SelectionCheckboxContext = {
  isChecked: (key: string) => boolean
  onToggleChecked: (
    key: string,
    opts?: { shiftKey?: boolean; checked?: boolean; entity?: Entity }
  ) => void
  getPageCheckState: () => PageCheckState
  onSetPageChecked: (checked: boolean) => void
  isPageEmpty: () => boolean
}

export function SelectionCheckboxCellRenderer(props: ICellRendererParams<Entity>) {
  const { t } = useTranslation()
  const shiftRef = useRef(false)
  const entity = props.data
  if (!entity) return null

  const key = entityCheckedKey(entity)
  if (!key) return null

  const ctx = props.context as SelectionCheckboxContext | undefined
  const checked = Boolean(ctx?.isChecked?.(key))

  return (
    <div
      className="flex h-full w-full items-center justify-center"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <Checkbox
        checked={checked}
        aria-label={t('entity.checkRow')}
        onPointerDown={(e) => {
          shiftRef.current = e.shiftKey
          e.stopPropagation()
        }}
        onCheckedChange={(value) => {
          const shiftKey = shiftRef.current
          shiftRef.current = false
          if (shiftKey) {
            ctx?.onToggleChecked?.(key, { shiftKey: true, checked: true, entity })
            return
          }
          ctx?.onToggleChecked?.(key, { checked: value === true, entity })
        }}
      />
    </div>
  )
}
