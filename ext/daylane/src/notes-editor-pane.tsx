import type { EditorPaneProps } from '@4d/ide-extension-api'
import { configurationStore, useSyncedEditorViewState } from '@4d/ide-host'
import { Button, cn, useConfirm } from '@4d/ui'
import { Columns3, Plus, StickyNote } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { BoardColumn } from './board-column'
import { BoardDragGhost } from './board-drag-ghost'
import {
  endBoardPointerDrag,
  listDropTargetFromPoint,
  noteDropTargetFromPoint,
  peekBoardPointerDrag,
  setBoardPointerHoverTargets,
  setBoardPointerPosition,
} from './board-pointer-dnd'
import { localizeBoardLists } from './localize-lists'
import {
  type BoardList,
  createBoardList,
  createNote,
  moveNoteToColumnAt,
  type NoteColor,
  type NoteColumn,
  type NoteItem,
  type NotesDocument,
  notesByColumn,
  notesSummary,
  parseNotesDocument,
  progressPercent,
  reorderListsAt,
  resolveLists,
  serializeNotesDocument,
} from './notes-document'
import { NotesEditorHeader } from './notes-editor-header'
import { useDaylaneT } from './use-daylane-t'

type ColorPreference = NoteColor | 'random'

interface NotesViewState {
  selectedNoteId?: string | null
}

export function NotesEditorPane({
  document,
  onChange,
  viewState,
  onViewStateChange,
  history,
}: EditorPaneProps) {
  const saved = viewState as NotesViewState | undefined
  const [draft, setDraft] = useState<NotesDocument | null>(() => {
    const parsed = parseNotesDocument(document.content)
    return parsed.ok ? parsed.document : null
  })
  const [parseError, setParseError] = useState<string | null>(() => {
    const parsed = parseNotesDocument(document.content)
    return parsed.ok ? null : parsed.error
  })
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => saved?.selectedNoteId ?? null
  )
  const selectedNoteIdRef = useRef(selectedNoteId)
  selectedNoteIdRef.current = selectedNoteId
  const [showTimestamps, setShowTimestamps] = useState(
    () => configurationStore.get<boolean>('user.daylane.showTimestamps') !== false
  )
  const [confirmDelete, setConfirmDelete] = useState(
    () => configurationStore.get<boolean>('user.daylane.confirmDelete') !== false
  )
  const [colorPreference, setColorPreference] = useState<ColorPreference>(() =>
    readColorPreference()
  )
  const { confirm, ConfirmDialog } = useConfirm()
  const t = useDaylaneT()

  useSyncedEditorViewState<NotesViewState>(history, viewState, (state) => {
    setSelectedNoteId(state?.selectedNoteId ?? null)
  })

  useEffect(() => {
    const parsed = parseNotesDocument(document.content)
    if (parsed.ok) {
      setDraft(parsed.document)
      setParseError(null)
    } else {
      setDraft(null)
      setParseError(parsed.error)
    }
  }, [document.content])

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === 'user.daylane.showTimestamps') {
        setShowTimestamps(event.value !== false)
      }
      if (event.key === 'user.daylane.confirmDelete') {
        setConfirmDelete(event.value !== false)
      }
      if (event.key === 'user.daylane.defaultColor') {
        setColorPreference(readColorPreference())
      }
    })
  }, [])

  const boardDropRef = useRef<{
    dropNote: (noteId: string, column: NoteColumn, index: number) => void
    dropList: (fromListId: string, toIndex: number) => void
  }>({
    dropNote: () => {},
    dropList: () => {},
  })
  const listOrderRef = useRef<string[]>([])

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = peekBoardPointerDrag()
      if (!drag) return
      setBoardPointerPosition(event.clientX, event.clientY)
      if (drag.kind === 'note') {
        const target = noteDropTargetFromPoint(event.clientX, event.clientY, drag.id)
        setBoardPointerHoverTargets({
          listId: target?.listId ?? null,
          noteIndex: target?.index ?? null,
          listIndex: null,
        })
        return
      }
      const target = listDropTargetFromPoint(
        event.clientX,
        event.clientY,
        drag.id,
        listOrderRef.current
      )
      setBoardPointerHoverTargets({
        listId: null,
        noteIndex: null,
        listIndex: target?.index ?? null,
      })
    }

    const onUp = (event: PointerEvent) => {
      const drag = peekBoardPointerDrag()
      if (!drag) return
      if (drag.kind === 'note') {
        const target = noteDropTargetFromPoint(event.clientX, event.clientY, drag.id)
        endBoardPointerDrag()
        if (!target) return
        boardDropRef.current.dropNote(drag.id, target.listId, target.index)
        return
      }
      const target = listDropTargetFromPoint(
        event.clientX,
        event.clientY,
        drag.id,
        listOrderRef.current
      )
      endBoardPointerDrag()
      if (!target) return
      boardDropRef.current.dropList(drag.id, target.index)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])

  if (parseError || !draft) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="font-medium text-destructive text-sm" role="alert">
          Could not open board: {parseError ?? 'Unknown error'}
        </p>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            const empty: NotesDocument = {
              version: 1,
              notes: [],
              lists: resolveLists(undefined),
            }
            setDraft(empty)
            setParseError(null)
            onChange(serializeNotesDocument(empty))
          }}
        >
          Reset board
        </Button>
      </div>
    )
  }

  const notes = draft.notes
  const lists = resolveLists(draft)
  const displayLists = localizeBoardLists(lists, t)
  const summary = notesSummary(notes, lists)
  const progress = progressPercent(notes, lists)
  const columns = notesByColumn(notes, lists)
  const listIds = lists.map((list) => list.id)
  listOrderRef.current = listIds
  const countsByList = Object.fromEntries(
    lists.map((list) => [list.id, columns[list.id]?.length ?? 0])
  )

  const persistViewState = (patch: Partial<NotesViewState>) => {
    onViewStateChange?.({
      selectedNoteId:
        patch.selectedNoteId !== undefined ? patch.selectedNoteId : selectedNoteIdRef.current,
    } satisfies NotesViewState)
  }

  const selectNote = (id: string | null) => {
    setSelectedNoteId(id)
    persistViewState({ selectedNoteId: id })
  }

  const commit = (next: NotesDocument, options?: { coalesce?: string }) => {
    const normalized: NotesDocument = {
      version: 1,
      notes: next.notes,
      lists: resolveLists(next),
    }
    setDraft(normalized)
    persistViewState({})
    onChange(serializeNotesDocument(normalized), options)
  }

  const commitNotes = (nextNotes: NoteItem[], options?: { coalesce?: string }) => {
    commit({ ...draft, notes: nextNotes }, options)
  }

  const commitLists = (nextLists: BoardList[]) => {
    commit({ ...draft, lists: nextLists })
  }

  const addNote = (column: NoteColumn = 'today') => {
    const target = listIds.includes(column) ? column : (listIds[0] ?? 'today')
    const note = createNote({
      defaultColor: colorPreference,
      title: 'New task',
      column: target,
    })
    selectNote(note.id)
    commitNotes([note, ...notes])
  }

  const updateNote = (id: string, next: NoteItem) => {
    const prev = notes.find((note) => note.id === id)
    const titleOnly =
      prev != null &&
      prev.title !== next.title &&
      prev.column === next.column &&
      prev.color === next.color &&
      prev.done === next.done &&
      prev.body === next.body &&
      prev.pinned === next.pinned
    selectNote(id)
    commitNotes(
      notes.map((note) => (note.id === id ? next : note)),
      titleOnly ? { coalesce: `note:${id}` } : undefined
    )
  }

  const deleteNote = async (id: string) => {
    const note = notes.find((item) => item.id === id)
    if (!note) return
    if (confirmDelete) {
      const ok = await confirm({
        title: t('card.deleteTitle'),
        description: t('card.deleteDescription', {
          title: note.title.trim() || t('card.title'),
        }),
        confirmText: t('card.deleteConfirm'),
        cancelText: t('sidebar.cancel'),
        variant: 'destructive',
      })
      if (!ok) return
    }
    commitNotes(notes.filter((item) => item.id !== id))
  }

  const dropNote = (noteId: string, column: NoteColumn, index: number) => {
    if (noteId.startsWith('list:')) return
    const note = notes.find((item) => item.id === noteId)
    if (!note) return
    const next = moveNoteToColumnAt(notes, noteId, column, index, lists)
    if (next === notes) return
    selectNote(noteId)
    commitNotes(next)
  }

  const dropList = (fromListId: string, toIndex: number) => {
    const next = reorderListsAt(lists, fromListId, toIndex)
    if (next === lists) return
    const unchanged =
      next.length === lists.length && next.every((list, i) => list.id === lists[i]?.id)
    if (unchanged) return
    commitLists(next)
  }

  boardDropRef.current = { dropNote, dropList }

  const addList = () => {
    commitLists([...lists, createBoardList({ label: t('lists.newLabel') })])
  }

  const toggleCollapsed = (listId: string) => {
    commitLists(
      lists.map((list) => (list.id === listId ? { ...list, collapsed: !list.collapsed } : list))
    )
  }

  const renameList = (listId: string, label: string) => {
    const next = label.trim()
    if (!next) return
    commitLists(lists.map((list) => (list.id === listId ? { ...list, label: next } : list)))
  }

  const removeList = (listId: string) => {
    if (lists.length <= 1) return
    commit({
      ...draft,
      lists: lists.filter((list) => list.id !== listId),
      notes: notes.filter((note) => note.column !== listId),
    })
  }

  return (
    <div className="flex h-full flex-col bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-muted/40 via-background to-muted/20">
      <ConfirmDialog />
      <BoardDragGhost notes={notes} lists={lists} />
      <NotesEditorHeader
        lists={displayLists}
        countsByList={countsByList}
        summary={summary}
        progress={progress}
        t={t}
      />

      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden p-3 md:p-4">
        {notes.length === 0 && lists.every((list) => !columns[list.id]?.length) ? (
          <div className="relative flex h-full flex-col items-center justify-center gap-4 overflow-hidden text-center">
            <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden>
              <span className="absolute top-[18%] left-[12%] size-16 rotate-[-8deg] rounded-md border border-amber-200/80 bg-amber-100/80 shadow-md dark:border-amber-800/40 dark:bg-amber-950/50" />
              <span className="absolute top-[28%] right-[14%] size-14 rotate-[7deg] rounded-md border border-sky-200/80 bg-sky-100/80 shadow-md dark:border-sky-800/40 dark:bg-sky-950/50" />
              <span className="absolute bottom-[22%] left-[22%] size-12 rotate-[4deg] rounded-md border border-rose-200/80 bg-rose-100/70 shadow-md dark:border-rose-800/40 dark:bg-rose-950/40" />
            </div>
            <div className="relative flex size-16 items-center justify-center rounded-2xl border border-sky-200/80 bg-sky-100 text-sky-800 shadow-lg dark:border-sky-800/50 dark:bg-sky-950/70 dark:text-sky-200">
              <StickyNote className="size-7" aria-hidden />
            </div>
            <div className="relative space-y-1.5">
              <p className="font-semibold text-base tracking-tight">{t('board.emptyTitle')}</p>
              <p className="mx-auto max-w-sm text-muted-foreground text-xs leading-relaxed">
                {t('board.emptyBody')}
              </p>
            </div>
            <div className="relative flex flex-wrap items-center justify-center gap-2">
              <Button type="button" size="sm" className="gap-1.5" onClick={() => addNote('today')}>
                <Plus className="size-3.5" aria-hidden />
                {t('board.startToday')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={addList}
              >
                <Columns3 className="size-3.5" aria-hidden />
                {t('board.addList')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-w-max gap-3 pb-1 md:gap-3.5">
            {lists.map((list) => (
              <BoardColumn
                key={list.id}
                list={list}
                notes={columns[list.id] ?? []}
                showTimestamps={showTimestamps}
                canRemove={lists.length > 1}
                listIds={listIds}
                onAdd={() => addNote(list.id)}
                onChange={(next) => updateNote(next.id, next)}
                onDelete={(id) => void deleteNote(id)}
                onToggleCollapsed={() => toggleCollapsed(list.id)}
                onRename={(label) => renameList(list.id, label)}
                onRemoveList={() => removeList(list.id)}
              />
            ))}
            <button
              type="button"
              onClick={addList}
              className={cn(
                'flex min-h-[12rem] w-12 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-border/60 border-dashed',
                'bg-muted/15 text-muted-foreground transition-colors',
                'hover:border-primary/40 hover:bg-primary/5 hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
              aria-label={t('board.addListAria')}
              title={t('board.addListAria')}
            >
              <Plus className="size-4" aria-hidden />
              <span className="origin-center rotate-180 font-medium text-[10px] tracking-wide [writing-mode:vertical-rl]">
                {t('board.addList')}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function readColorPreference(): ColorPreference {
  const value = configurationStore.get<string>('user.daylane.defaultColor')
  if (
    value === 'amber' ||
    value === 'sky' ||
    value === 'emerald' ||
    value === 'rose' ||
    value === 'violet' ||
    value === 'random'
  ) {
    return value
  }
  return 'random'
}
