import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import type { ICellRendererParams } from 'ag-grid-community'
import { Copy, GitBranch, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { Entity } from '~/store'

export function ActionsCellRenderer(
  props: ICellRendererParams & {
    readonlyMode: boolean
    onCopyJson?: (entity: Entity) => void
    onDuplicate?: (entity: Entity) => void
    onDelete?: (entity: Entity) => void
    onOpenRelations?: (entity: Entity) => void
    duplicateShortcut?: string
    deleteShortcut?: string
  }
) {
  const { t } = useTranslation()
  const entity = props.data as Entity
  if (!entity) return null

  const canCopy = Boolean(props.onCopyJson)
  const canRelations = Boolean(props.onOpenRelations)
  const canDuplicate = Boolean(props.onDuplicate) && !props.readonlyMode
  const canDelete = Boolean(props.onDelete) && !props.readonlyMode
  if (!canCopy && !canRelations && !canDuplicate && !canDelete) return null

  const duplicateLabel = props.duplicateShortcut
    ? `${t('entity.duplicate')} (${props.duplicateShortcut})`
    : t('entity.duplicate')
  const deleteLabel = props.deleteShortcut
    ? `${t('entity.delete')} (${props.deleteShortcut})`
    : t('entity.delete')

  return (
    <div className="relative z-1 flex h-full w-full items-center justify-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground h-7 w-7"
            aria-label={t('entity.rowActions')}
            title={t('entity.rowActions')}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {canRelations ? (
            <DropdownMenuItem className="gap-2" onClick={() => props.onOpenRelations?.(entity)}>
              <GitBranch className="text-muted-foreground h-3.5 w-3.5" aria-hidden />
              {t('entity.showInOrbit')}
            </DropdownMenuItem>
          ) : null}
          {canCopy ? (
            <DropdownMenuItem className="gap-2" onClick={() => props.onCopyJson?.(entity)}>
              <Copy className="text-muted-foreground h-3.5 w-3.5" aria-hidden />
              {t('entity.copyJson')}
            </DropdownMenuItem>
          ) : null}
          {canDuplicate || canDelete ? <DropdownMenuSeparator /> : null}
          {canDuplicate ? (
            <DropdownMenuItem className="gap-2" onClick={() => props.onDuplicate?.(entity)}>
              <Plus className="text-muted-foreground h-3.5 w-3.5" aria-hidden />
              {duplicateLabel}
            </DropdownMenuItem>
          ) : null}
          {canDelete ? (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive gap-2"
              onClick={() => props.onDelete?.(entity)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              {deleteLabel}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
