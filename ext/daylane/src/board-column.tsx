import { Button, cn, Input, useConfirm } from '@4d/ui'
import { ChevronDown, ChevronRight, GripVertical, Plus, Trash2 } from 'lucide-react'
import { Fragment, type PointerEvent as ReactPointerEvent, useEffect, useState } from 'react'
import {
  beginBoardPointerDrag,
  DAYLANE_NOTE_ATTR,
  isNoDragPointerTarget,
  peekBoardPointerDrag,
  peekBoardPointerHoverListId,
  peekBoardPointerHoverListIndex,
  peekBoardPointerHoverNoteIndex,
  subscribeBoardPointerDrag,
} from './board-pointer-dnd'
import { localizeBoardList, stickerCountLabel } from './localize-lists'
import { NoteCard } from './note-card'
import { BOARD_LIST_ACCENT_CLASSES, type BoardList, type NoteItem } from './notes-document'
import { useDaylaneT } from './use-daylane-t'

const DRAG_THRESHOLD_PX = 5

function DropGap({ active }: { active: boolean }) {
  return (
    <li
      aria-hidden
      className={cn(
        'pointer-events-none list-none transition-[height,opacity,margin] duration-100',
        active ? 'my-0.5 h-0.5 opacity-100' : 'h-0 opacity-0'
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-colors',
          active ? 'bg-primary' : 'bg-transparent'
        )}
      />
    </li>
  )
}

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
  const [listInsertEdge, setListInsertEdge] = useState<'before' | 'after' | null>(null)
  const [insertNoteIndex, setInsertNoteIndex] = useState<number | null>(null)
  const [draggingSelf, setDraggingSelf] = useState(false)
  const { confirm, ConfirmDialog } = useConfirm()
  const collapsed = Boolean(list.collapsed)

  useEffect(() => {
    return subscribeBoardPointerDrag(() => {
      const drag = peekBoardPointerDrag()
      const hover = peekBoardPointerHoverListId()
      const noteIndex = peekBoardPointerHoverNoteIndex()
      const listInsert = peekBoardPointerHoverListIndex()
      const overThis = hover === list.id
      setNoteDragOver(Boolean(drag?.kind === 'note' && overThis))
      setInsertNoteIndex(drag?.kind === 'note' && overThis ? noteIndex : null)
      if (drag?.kind === 'list' && drag.id !== list.id && listInsert !== null) {
        // listInsert is among columns excluding the dragged list
        const others = listIds.filter((id) => id !== drag.id)
        const othersIndex = others.indexOf(list.id)
        if (othersIndex < 0) {
          setListInsertEdge(null)
        } else if (listInsert === othersIndex) {
          setListInsertEdge('before')
        } else if (listInsert === others.length && othersIndex === others.length - 1) {
          setListInsertEdge('after')
        } else {
          setListInsertEdge(null)
        }
      } else {
        setListInsertEdge(null)
      }
      setDraggingSelf(Boolean(drag?.kind === 'list' && drag.id === list.id))
    })
  }, [list.id, listIds])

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

  const listInsertBefore = listInsertEdge === 'before'
  const listInsertAfter = listInsertEdge === 'after'

  return (
    <div className="relative flex shrink-0">
      {listInsertBefore ? (
        <div
          aria-hidden
          className="absolute top-2 bottom-2 left-0 z-20 w-0.5 -translate-x-1/2 rounded-full bg-sky-500"
        />
      ) : null}
      <section
        aria-label={displayList.label}
        data-daylane-list-id={list.id}
        className={cn(
          'border-border/70 bg-card/50 flex min-h-0 flex-col rounded-2xl border shadow-xs backdrop-blur-sm transition-[box-shadow,width,min-width] duration-200',
          'border-t-[3px]',
          accent.accent,
          collapsed ? 'w-11 min-w-11 flex-none' : 'w-[17rem] max-w-[17rem] min-w-[17rem] shrink-0',
          noteDragOver && 'ring-primary/45 ring-2 ring-inset',
          listInsertEdge && 'ring-2 ring-sky-500/35',
          draggingSelf && 'pointer-events-none opacity-50'
        )}
      >
        <ConfirmDialog />
        <header
          onPointerDown={onListPointerDown}
          className={cn(
            'border-border/50 flex items-center gap-1 border-b px-2 py-2',
            !editingLabel && 'cursor-grab active:cursor-grabbing',
            collapsed && 'flex-col gap-2 px-1.5 py-3',
            listInsertEdge && 'bg-sky-500/10'
          )}
          title={t('board.dragReorder')}
        >
          <span className="text-muted-foreground/50 shrink-0 p-0.5" aria-hidden>
            <GripVertical className="size-3.5" />
          </span>
          <Button
            type="button"
            size="iconXs"
            variant="ghost"
            className="text-muted-foreground shrink-0"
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
                  'origin-center rotate-180 truncate text-[11px] font-semibold tracking-wide [writing-mode:vertical-rl]',
                  accent.header
                )}
              >
                {displayList.label}
              </span>
              <span className="bg-muted/80 text-muted-foreground rounded-md px-1 py-0.5 text-[10px] font-medium tabular-nums">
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
                    className="h-7 px-1.5 text-sm font-semibold"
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
                    <h2 className={cn('text-sm font-semibold tracking-tight', accent.header)}>
                      {displayList.label}
                    </h2>
                    <p className="text-muted-foreground truncate text-[10px]">
                      {displayList.hint || stickerCountLabel(notes.length, t)}
                    </p>
                  </span>
                )}
              </div>
              <span className="bg-muted/80 text-muted-foreground rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums">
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
          <ul className="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto p-3">
            {notes.length === 0 ? (
              <>
                <DropGap active={insertNoteIndex === 0} />
                <li className="border-border/60 bg-muted/20 flex min-h-[17rem] flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-6 text-center">
                  <span
                    className={cn(
                      'size-10 rotate-[-6deg] rounded-md border border-dashed shadow-xs',
                      accent.soft,
                      'border-border/70'
                    )}
                    aria-hidden
                  />
                  <p className="text-muted-foreground text-xs font-medium">
                    {t('board.emptyLane')}
                  </p>
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    className="mt-1"
                    onClick={onAdd}
                  >
                    <Plus className="size-3" aria-hidden />
                    {t('board.addSticker')}
                  </Button>
                </li>
              </>
            ) : (
              <>
                <DropGap active={insertNoteIndex === 0} />
                {notes.map((note, index) => (
                  <Fragment key={note.id}>
                    <li className="px-0.5 py-2.5" {...{ [DAYLANE_NOTE_ATTR]: note.id }}>
                      <NoteCard
                        note={note}
                        listIds={listIds}
                        showTimestamps={showTimestamps}
                        onChange={onChange}
                        onDelete={() => onDelete(note.id)}
                      />
                    </li>
                    <DropGap active={insertNoteIndex === index + 1} />
                  </Fragment>
                ))}
              </>
            )}
          </ul>
        ) : null}
      </section>
      {listInsertAfter ? (
        <div
          aria-hidden
          className="absolute top-2 right-0 bottom-2 z-20 w-0.5 translate-x-1/2 rounded-full bg-sky-500"
        />
      ) : null}
    </div>
  )
}
