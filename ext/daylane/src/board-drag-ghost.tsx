import { cn } from '@4d/ui'
import { useEffect, useState } from 'react'
import {
  type BoardPointerDrag,
  peekBoardPointerDrag,
  peekBoardPointerPosition,
  subscribeBoardPointerDrag,
} from './board-pointer-dnd'
import {
  BOARD_LIST_ACCENT_CLASSES,
  type BoardList,
  type BoardListAccent,
  NOTE_COLOR_CLASSES,
  type NoteItem,
} from './notes-document'

const ACCENT_DOT: Record<BoardListAccent, string> = {
  muted: 'bg-muted-foreground/50',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
}

export function BoardDragGhost({ notes, lists }: { notes: NoteItem[]; lists: BoardList[] }) {
  const [drag, setDrag] = useState<BoardPointerDrag | null>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })

  useEffect(() => {
    return subscribeBoardPointerDrag(() => {
      const next = peekBoardPointerDrag()
      setDrag(next)
      if (next) setPos(peekBoardPointerPosition())
    })
  }, [])

  useEffect(() => {
    if (!drag) return
    const onMove = (event: PointerEvent) => {
      setPos({ x: event.clientX, y: event.clientY })
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [drag])

  if (!drag) return null

  if (drag.kind === 'note') {
    const note = notes.find((item) => item.id === drag.id)
    if (!note) return null
    const colors = NOTE_COLOR_CLASSES[note.color]
    return (
      <div
        className="pointer-events-none fixed z-[200] w-40 -translate-x-1/4 -translate-y-1/4"
        style={{ left: pos.x, top: pos.y }}
        aria-hidden
      >
        <div
          className={cn(
            'relative rotate-[-3deg] rounded-md border p-2.5 pt-3 shadow-xl',
            colors.sticker,
            'opacity-95'
          )}
        >
          <span
            className={cn(
              'pointer-events-none absolute top-0 left-1/2 h-1.5 w-[36%] -translate-x-1/2 -translate-y-1/2 rounded-[2px] opacity-90',
              colors.tape
            )}
          />
          <p className="truncate text-xs leading-4 font-semibold">{note.title.trim() || 'Task'}</p>
          {note.body.trim() ? (
            <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-current/60">
              {note.body}
            </p>
          ) : null}
        </div>
      </div>
    )
  }

  const list = lists.find((item) => item.id === drag.id)
  if (!list) return null
  const accent = BOARD_LIST_ACCENT_CLASSES[list.accent]
  return (
    <div
      className="pointer-events-none fixed z-[200] -translate-x-1/4 -translate-y-1/2"
      style={{ left: pos.x, top: pos.y }}
      aria-hidden
    >
      <div
        className={cn(
          'border-border/80 bg-card flex min-w-[9rem] items-center gap-2 rounded-xl border px-3 py-2 shadow-xl',
          'border-t-[3px]',
          accent.accent
        )}
      >
        <span className={cn('size-2 shrink-0 rounded-full', ACCENT_DOT[list.accent])} />
        <div className="min-w-0">
          <p className={cn('truncate text-xs font-semibold', accent.header)}>{list.label}</p>
          <p className="text-muted-foreground truncate text-[10px]">{list.hint || 'List'}</p>
        </div>
      </div>
    </div>
  )
}
