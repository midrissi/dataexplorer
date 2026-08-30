import { Button, cn, Input, useConfirm } from '@4d/ui'
import { ChevronDown, ChevronRight, GripVertical, Plus, Trash2 } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, useEffect, useState } from 'react'
import {
  beginBoardPointerDrag,
  isNoDragPointerTarget,
  peekBoardPointerDrag,
  peekBoardPointerHoverListId,
  subscribeBoardPointerDrag,
} from './board-pointer-dnd'
import { localizeBoardList, stickerCountLabel } from './localize-lists'
import { NoteCard } from './note-card'
import { BOARD_LIST_ACCENT_CLASSES, type BoardList, type NoteItem } from './notes-document'
import { useDaylaneT } from './use-daylane-t'

const DRAG_THRESHOLD_PX = 5

export function BoardColumn({
  list,
  notes,
  showTimestamps,
  canRemove,
  listIds,
  onAdd,
  onChange,
  onDelete,
  onToggleCollapsed,
  onRename,
  onRemoveList,
}: {
  list: BoardList
  notes: NoteItem[]
  showTimestamps: boolean
  canRemove: boolean
  listIds: string[]
  onAdd: () => void
  onChange: (next: NoteItem) => void
  onDelete: (id: string) => void
  onToggleCollapsed: () => void
  onRename: (label: string) => void
  onRemoveList: () => void
}) {
  const t = useDaylaneT()
  const displayList = localizeBoardList(list, t)
  const accent = BOARD_LIST_ACCENT_CLASSES[list.accent]
  const [editingLabel, setEditingLabel] = useState(false)
  const [noteDragOver, setNoteDragOver] = useState(false)
  const [listDragOver, setListDragOver] = useState(false)
  const [draggingSelf, setDraggingSelf] = useState(false)
  const { confirm, ConfirmDialog } = useConfirm()
  const collapsed = Boolean(list.collapsed)

  useEffect(() => {
    return subscribeBoardPointerDrag(() => {
      const drag = peekBoardPointerDrag()
      const hover = peekBoardPointerHoverListId()
      setNoteDragOver(Boolean(drag?.kind === 'note' && hover === list.id))
      setListDragOver(Boolean(drag?.kind === 'list' && drag.id !== list.id && hover === list.id))
      setDraggingSelf(Boolean(drag?.kind === 'list' && drag.id === list.id))
    })
  }, [list.id])

  const removeList = async () => {
    const ok = await confirm({
      title: t('board.removeListTitle'),
      description:
        notes.length > 0
          ? t('board.removeListWithNotes', {
              label: displayList.label,
              count: String(notes.length),
              plural: notes.length === 1 ? '' : 's',
            })
          : t('board.removeListEmpty', { label: displayList.label }),
      confirmText: t('board.removeConfirm'),
      cancelText: t('sidebar.cancel'),
      variant: 'destructive',
    })
    if (ok) onRemoveList()
  }

  const onListPointerDown = (event: ReactPointerEvent) => {
    if (editingLabel || event.button !== 0 || isNoDragPointerTarget(event.target)) return
    event.preventDefault()
    const startX = event.clientX
    const startY = event.clientY
    let started = false

    const onMove = (moveEvent: PointerEvent) => {
      if (started) return
      const dx = moveEvent.clientX - startX
      const dy = moveEvent.clientY - startY
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
      started = true
      moveEvent.preventDefault()
      beginBoardPointerDrag({ kind: 'list', id: list.id }, moveEvent.clientX, moveEvent.clientY)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  return (
    <section
      aria-label={displayList.label}
      data-daylane-list-id={list.id}
      className={cn(
        'flex min-h-0 flex-col rounded-2xl border border-border/70 bg-card/50 shadow-xs backdrop-blur-sm transition-[box-shadow,width,min-width] duration-200',
        'border-t-[3px]',
        accent.accent,
        collapsed ? 'w-11 min-w-11 flex-none' : 'w-[17rem] min-w-[17rem] max-w-[17rem] shrink-0',
        noteDragOver && 'ring-2 ring-primary/45 ring-inset',
        listDragOver && 'ring-2 ring-sky-500/50 ring-offset-1 ring-offset-background',
        draggingSelf && 'pointer-events-none opacity-50'
      )}
    >
      <ConfirmDialog />
      <header
        onPointerDown={onListPointerDown}
        className={cn(
          'flex items-center gap-1 border-border/50 border-b px-2 py-2',
          !editingLabel && 'cursor-grab active:cursor-grabbing',
          collapsed && 'flex-col gap-2 px-1.5 py-3',
          listDragOver && 'bg-sky-500/10'
        )}
        title={t('board.dragReorder')}
      >
        <span className="shrink-0 p-0.5 text-muted-foreground/50" aria-hidden>
          <GripVertical className="size-3.5" />
        </span>
        <Button
          type="button"
          size="iconXs"
          variant="ghost"
          className="shrink-0 text-muted-foreground"
          data-no-drag="true"
          aria-expanded={!collapsed}
          aria-label={
            collapsed
              ? t('board.expandAria', { label: displayList.label })
              : t('board.collapseAria', { label: displayList.label })
          }
          onClick={onToggleCollapsed}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {collapsed ? (
            <ChevronRight className="size-3.5" aria-hidden />
          ) : (
            <ChevronDown className="size-3.5" aria-hidden />
          )}
        </Button>

        {collapsed ? (
          <div className="flex min-h-0 flex-1 flex-col items-center gap-2">
            <span
              className={cn(
                'origin-center rotate-180 truncate font-semibold text-[11px] tracking-wide [writing-mode:vertical-rl]',
                accent.header
              )}
            >
              {displayList.label}
            </span>
            <span className="rounded-md bg-muted/80 px-1 py-0.5 font-medium text-[10px] text-muted-foreground tabular-nums">
              {notes.length}
            </span>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              {editingLabel ? (
                <Input
                  autoFocus
                  data-no-drag="true"
                  defaultValue={displayList.label}
                  aria-label={t('board.listNameAria')}
                  className="h-7 px-1.5 font-semibold text-sm"
                  onFocus={(event) => event.currentTarget.select()}
                  onBlur={(event) => {
                    setEditingLabel(false)
                    onRename(event.currentTarget.value)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur()
                    }
                    if (event.key === 'Escape') {
                      setEditingLabel(false)
                    }
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                />
              ) : (
                // biome-ignore lint/a11y/noStaticElementInteractions: double-click rename
                <span
                  className="block w-full cursor-grab truncate text-left active:cursor-grabbing"
                  onDoubleClick={(event) => {
                    event.stopPropagation()
                    setEditingLabel(true)
                  }}
                  title={t('board.dragRename')}
                >
                  <h2 className={cn('font-semibold text-sm tracking-tight', accent.header)}>
                    {displayList.label}
                  </h2>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {displayList.hint || stickerCountLabel(notes.length, t)}
                  </p>
                </span>
              )}
            </div>
            <span className="rounded-md bg-muted/80 px-1.5 py-0.5 font-medium text-[11px] text-muted-foreground tabular-nums">
              {notes.length}
            </span>
            <Button
              type="button"
              size="iconXs"
              variant="ghost"
              className="text-muted-foreground"
              data-no-drag="true"
              aria-label={t('board.addTaskAria', { label: displayList.label })}
              onClick={onAdd}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <Plus className="size-3.5" aria-hidden />
            </Button>
            {canRemove ? (
              <Button
                type="button"
                size="iconXs"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                data-no-drag="true"
                aria-label={t('board.removeListTitle')}
                onClick={() => void removeList()}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </Button>
            ) : null}
          </>
        )}
      </header>

      {!collapsed ? (
        <ul className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-3">
          {notes.length === 0 ? (
            <li className="flex min-h-[17rem] flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border/60 border-dashed bg-muted/20 px-3 py-6 text-center">
              <span
                className={cn(
                  'size-10 rotate-[-6deg] rounded-md border border-dashed shadow-xs',
                  accent.soft,
                  'border-border/70'
                )}
                aria-hidden
              />
              <p className="font-medium text-muted-foreground text-xs">{t('board.emptyLane')}</p>
              <Button type="button" size="xs" variant="secondary" className="mt-1" onClick={onAdd}>
                <Plus className="size-3" aria-hidden />
                {t('board.addSticker')}
              </Button>
            </li>
          ) : (
            notes.map((note) => (
              <li key={note.id} className="px-0.5 py-0.5">
                <NoteCard
                  note={note}
                  listIds={listIds}
                  showTimestamps={showTimestamps}
                  onChange={onChange}
                  onDelete={() => onDelete(note.id)}
                />
              </li>
            ))
          )}
        </ul>
      ) : null}
    </section>
  )
}
