import {
  Button,
  cn,
  Input,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronLeft, ChevronRight, GripVertical, Trash2 } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, useEffect, useState } from 'react'
import {
  beginBoardPointerDrag,
  isNoDragPointerTarget,
  peekBoardPointerDrag,
  subscribeBoardPointerDrag,
} from './board-pointer-dnd'
import { NoteColorPalette } from './note-color-palette'
import {
  NOTE_COLOR_CLASSES,
  type NoteColumn,
  type NoteItem,
  stickerTiltDegrees,
  withColumn,
} from './notes-document'
import { useDaylaneT } from './use-daylane-t'

const DRAG_THRESHOLD_PX = 5

export function NoteCard({
  note,
  listIds,
  showTimestamps,
  onChange,
  onDelete,
}: {
  note: NoteItem
  listIds: string[]
  showTimestamps: boolean
  onChange: (next: NoteItem) => void
  onDelete: () => void
}) {
  const t = useDaylaneT()
  const colors = NOTE_COLOR_CLASSES[note.color]
  const updated = formatTimestamp(note.updatedAt)
  const columnIndex = listIds.indexOf(note.column)
  const canMoveLeft = columnIndex > 0
  const canMoveRight = columnIndex >= 0 && columnIndex < listIds.length - 1
  const done = note.done
  const tilt = stickerTiltDegrees(note.id)
  const [editingTitle, setEditingTitle] = useState(false)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    return subscribeBoardPointerDrag(() => {
      const drag = peekBoardPointerDrag()
      setDragging(drag?.kind === 'note' && drag.id === note.id)
    })
  }, [note.id])

  const move = (column: NoteColumn) => onChange(withColumn(note, column))

  const onPointerDown = (event: ReactPointerEvent) => {
    if (editingTitle || event.button !== 0 || isNoDragPointerTarget(event.target)) return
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
      beginBoardPointerDrag({ kind: 'note', id: note.id }, moveEvent.clientX, moveEvent.clientY)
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
    <div className="relative w-full" style={{ transform: `rotate(${tilt}deg)` }}>
      <article
        onPointerDown={onPointerDown}
        className={cn(
          'group relative flex aspect-square w-full flex-col overflow-hidden rounded-md border p-2.5 pt-3.5 shadow-md',
          'cursor-grab transition-[box-shadow,opacity] duration-200 hover:z-10 hover:shadow-lg active:cursor-grabbing',
          colors.sticker,
          done && 'opacity-75',
          dragging && 'ring-primary/40 pointer-events-none opacity-40 ring-2'
        )}
        title={t('card.dragHint')}
      >
        <span
          className={cn(
            'pointer-events-none absolute top-0 left-1/2 h-2 w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-[2px] opacity-90 shadow-sm',
            colors.tape
          )}
          aria-hidden
        />

        <div className="mb-1.5 flex items-start gap-0.5">
          <span className="mt-0.5 shrink-0 p-0.5 text-current/35" aria-hidden>
            <GripVertical className="size-3.5" />
          </span>

          {editingTitle ? (
            <Input
              autoFocus
              data-no-drag="true"
              value={note.title}
              onChange={(event) =>
                onChange({
                  ...note,
                  title: event.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              onFocus={(event) => event.currentTarget.select()}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === 'Escape') {
                  event.preventDefault()
                  setEditingTitle(false)
                }
              }}
              onPointerDown={(event) => event.stopPropagation()}
              className={cn(
                'h-7 min-w-0 flex-1 border-transparent bg-transparent px-1 text-sm font-semibold shadow-none',
                'placeholder:text-current/40 focus-visible:border-current/20 focus-visible:bg-black/5 focus-visible:ring-0 dark:focus-visible:bg-white/5',
                done && 'text-current/55 line-through'
              )}
              aria-label={t('card.titleAria')}
              placeholder={t('card.title')}
            />
          ) : (
            // biome-ignore lint/a11y/noStaticElementInteractions: double-click to rename
            <span
              className={cn(
                'min-w-0 flex-1 cursor-grab truncate px-1 py-1 text-left text-sm leading-5 font-semibold active:cursor-grabbing',
                done && 'text-current/55 line-through'
              )}
              onDoubleClick={(event) => {
                event.stopPropagation()
                setEditingTitle(true)
              }}
            >
              {note.title.trim() || t('card.title')}
            </span>
          )}

          <TooltipProvider delayDuration={350}>
            <div className="flex shrink-0 items-center" data-no-drag="true">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconXs"
                    className="hover:text-destructive text-current/45 hover:bg-black/5 dark:hover:bg-white/10"
                    aria-label={t('card.deleteAria')}
                    data-no-drag="true"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={onDelete}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('card.deleteConfirm')}</TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
        </div>

        <Textarea
          data-no-drag="true"
          value={note.body}
          onChange={(event) =>
            onChange({
              ...note,
              body: event.target.value,
              updatedAt: new Date().toISOString(),
            })
          }
          onFocus={(event) => event.currentTarget.select()}
          onPointerDown={(event) => event.stopPropagation()}
          placeholder={t('card.notesPlaceholder')}
          rows={3}
          className={cn(
            'min-h-0 flex-1 resize-none border-transparent bg-transparent px-1 text-xs leading-relaxed shadow-none',
            'cursor-text placeholder:text-current/35 focus-visible:border-current/15 focus-visible:bg-black/5 focus-visible:ring-0 dark:focus-visible:bg-white/5'
          )}
          aria-label={t('card.notesAria')}
        />

        <div
          className="mt-1.5 flex flex-col gap-1 border-t border-current/10 pt-1.5"
          data-no-drag="true"
        >
          <div className="flex items-center justify-between gap-1">
            <NoteColorPalette
              value={note.color}
              onChange={(color) =>
                onChange({
                  ...note,
                  color,
                  updatedAt: new Date().toISOString(),
                })
              }
            />
            <div className="flex items-center">
              <Button
                type="button"
                variant="ghost"
                size="iconXs"
                className="text-current/50 hover:bg-black/5 dark:hover:bg-white/10"
                disabled={!canMoveLeft}
                aria-label={t('card.prevListAria')}
                onClick={() => {
                  if (!canMoveLeft) return
                  const prev = listIds[columnIndex - 1]
                  if (prev) move(prev)
                }}
              >
                <ChevronLeft className="size-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="iconXs"
                className="text-current/50 hover:bg-black/5 dark:hover:bg-white/10"
                disabled={!canMoveRight}
                aria-label={t('card.nextListAria')}
                onClick={() => {
                  if (!canMoveRight) return
                  const next = listIds[columnIndex + 1]
                  if (next) move(next)
                }}
              >
                <ChevronRight className="size-3.5" aria-hidden />
              </Button>
            </div>
          </div>
          {showTimestamps && updated ? (
            <time className="text-[10px] text-current/45 tabular-nums" dateTime={note.updatedAt}>
              {updated}
            </time>
          ) : null}
        </div>
      </article>
    </div>
  )
}

function formatTimestamp(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
