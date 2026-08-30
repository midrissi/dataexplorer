export type NoteColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet'

export type BoardListAccent = 'muted' | 'sky' | 'amber' | 'emerald' | 'rose' | 'violet'

/** Column / lane id (built-in or custom). */
export type NoteColumn = string

export type BoardList = {
  id: string
  label: string
  hint: string
  accent: BoardListAccent
  collapsed?: boolean
  /** When true, stickers here count toward “done” progress. */
  countsAsDone?: boolean
}

export type NoteItem = {
  id: string
  title: string
  body: string
  color: NoteColor
  column: NoteColumn
  /** @deprecated Synced from done-list membership for older readers. */
  done: boolean
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export type NotesDocument = {
  version: 1
  notes: NoteItem[]
  lists: BoardList[]
}

export const NOTE_COLORS: readonly NoteColor[] = ['amber', 'sky', 'emerald', 'rose', 'violet']

export const BOARD_LIST_ACCENTS: readonly BoardListAccent[] = [
  'muted',
  'sky',
  'amber',
  'emerald',
  'rose',
  'violet',
]

export const DEFAULT_BOARD_LISTS: readonly BoardList[] = [
  { id: 'later', label: 'Later', hint: 'Parking lot', accent: 'muted' },
  { id: 'today', label: 'Today', hint: 'Focus list', accent: 'sky' },
  { id: 'doing', label: 'Doing', hint: 'In flight', accent: 'amber' },
  { id: 'done', label: 'Done', hint: 'Shipped', accent: 'emerald', countsAsDone: true },
]

/** @deprecated Prefer `DEFAULT_BOARD_LISTS`. */
export const NOTE_COLUMNS: readonly NoteColumn[] = DEFAULT_BOARD_LISTS.map((list) => list.id)

export const BOARD_LIST_ACCENT_CLASSES: Record<
  BoardListAccent,
  { accent: string; header: string; soft: string }
> = {
  muted: {
    accent: 'border-t-muted-foreground/40',
    header: 'text-muted-foreground',
    soft: 'bg-muted/50',
  },
  sky: {
    accent: 'border-t-sky-500',
    header: 'text-sky-700 dark:text-sky-300',
    soft: 'bg-sky-500/10',
  },
  amber: {
    accent: 'border-t-amber-500',
    header: 'text-amber-700 dark:text-amber-300',
    soft: 'bg-amber-500/10',
  },
  emerald: {
    accent: 'border-t-emerald-500',
    header: 'text-emerald-700 dark:text-emerald-300',
    soft: 'bg-emerald-500/10',
  },
  rose: {
    accent: 'border-t-rose-500',
    header: 'text-rose-700 dark:text-rose-300',
    soft: 'bg-rose-500/10',
  },
  violet: {
    accent: 'border-t-violet-500',
    header: 'text-violet-700 dark:text-violet-300',
    soft: 'bg-violet-500/10',
  },
}

/** @deprecated Prefer `BOARD_LIST_ACCENT_CLASSES` + lists. */
export const NOTE_COLUMN_META: Record<
  string,
  { label: string; hint: string; accent: string; header: string }
> = Object.fromEntries(
  DEFAULT_BOARD_LISTS.map((list) => [
    list.id,
    {
      label: list.label,
      hint: list.hint,
      accent: BOARD_LIST_ACCENT_CLASSES[list.accent].accent,
      header: BOARD_LIST_ACCENT_CLASSES[list.accent].header,
    },
  ])
)

export const NOTE_COLOR_CLASSES: Record<
  NoteColor,
  {
    sticker: string
    tape: string
    accent: string
    swatch: string
    label: string
  }
> = {
  amber: {
    sticker:
      'border-amber-200/90 bg-amber-100 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/85 dark:text-amber-50',
    tape: 'bg-amber-400/80 dark:bg-amber-500/55',
    accent: 'text-amber-800 dark:text-amber-300',
    swatch: 'bg-amber-400 dark:bg-amber-500',
    label: 'Amber',
  },
  sky: {
    sticker:
      'border-sky-200/90 bg-sky-100 text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/85 dark:text-sky-50',
    tape: 'bg-sky-400/80 dark:bg-sky-500/55',
    accent: 'text-sky-800 dark:text-sky-300',
    swatch: 'bg-sky-400 dark:bg-sky-500',
    label: 'Sky',
  },
  emerald: {
    sticker:
      'border-emerald-200/90 bg-emerald-100 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/85 dark:text-emerald-50',
    tape: 'bg-emerald-400/80 dark:bg-emerald-500/55',
    accent: 'text-emerald-800 dark:text-emerald-300',
    swatch: 'bg-emerald-400 dark:bg-emerald-500',
    label: 'Emerald',
  },
  rose: {
    sticker:
      'border-rose-200/90 bg-rose-100 text-rose-950 dark:border-rose-800/60 dark:bg-rose-950/85 dark:text-rose-50',
    tape: 'bg-rose-400/80 dark:bg-rose-500/55',
    accent: 'text-rose-800 dark:text-rose-300',
    swatch: 'bg-rose-400 dark:bg-rose-500',
    label: 'Rose',
  },
  violet: {
    sticker:
      'border-violet-200/90 bg-violet-100 text-violet-950 dark:border-violet-800/60 dark:bg-violet-950/85 dark:text-violet-50',
    tape: 'bg-violet-400/80 dark:bg-violet-500/55',
    accent: 'text-violet-800 dark:text-violet-300',
    swatch: 'bg-violet-400 dark:bg-violet-500',
    label: 'Violet',
  },
}

export function emptyNotesDocument(): NotesDocument {
  return { version: 1, notes: [], lists: DEFAULT_BOARD_LISTS.map(cloneList) }
}

export function cloneList(list: BoardList): BoardList {
  return { ...list }
}

export function resolveLists(
  document: Pick<NotesDocument, 'lists'> | BoardList[] | undefined
): BoardList[] {
  const lists = Array.isArray(document) ? document : document?.lists
  if (lists && lists.length > 0) return lists.map(cloneList)
  return DEFAULT_BOARD_LISTS.map(cloneList)
}

export function randomNoteColor(exclude?: NoteColor): NoteColor {
  const pool = exclude ? NOTE_COLORS.filter((color) => color !== exclude) : [...NOTE_COLORS]
  return pool[Math.floor(Math.random() * pool.length)] ?? 'amber'
}

export function isBuiltinColumn(value: string): boolean {
  return DEFAULT_BOARD_LISTS.some((list) => list.id === value)
}

export function isNoteColumn(value: unknown): value is NoteColumn {
  return typeof value === 'string' && value.length > 0
}

export function isBoardListAccent(value: unknown): value is BoardListAccent {
  return typeof value === 'string' && (BOARD_LIST_ACCENTS as readonly string[]).includes(value)
}

export function columnFromLegacy(done: boolean, pinned: boolean): NoteColumn {
  if (done) return 'done'
  if (pinned) return 'today'
  return 'later'
}

export function listCountsAsDone(list: BoardList | undefined): boolean {
  if (!list) return false
  if (typeof list.countsAsDone === 'boolean') return list.countsAsDone
  return list.id === 'done'
}

export function withColumn(note: NoteItem, column: NoteColumn, lists?: BoardList[]): NoteItem {
  const resolved = resolveLists(lists)
  const list = resolved.find((item) => item.id === column)
  const done = listCountsAsDone(list)
  return {
    ...note,
    column,
    done,
    pinned: column === 'today' ? true : note.pinned && !done,
    updatedAt: new Date().toISOString(),
  }
}

export function createNote(
  partial?: Partial<NoteItem> & { defaultColor?: NoteColor | 'random' }
): NoteItem {
  const now = new Date().toISOString()
  let color: NoteColor
  if (partial?.color && NOTE_COLORS.includes(partial.color)) {
    color = partial.color
  } else if (partial?.defaultColor && partial.defaultColor !== 'random') {
    color = NOTE_COLORS.includes(partial.defaultColor) ? partial.defaultColor : randomNoteColor()
  } else {
    color = randomNoteColor()
  }

  const column: NoteColumn =
    partial?.column && isNoteColumn(partial.column)
      ? partial.column
      : columnFromLegacy(Boolean(partial?.done), Boolean(partial?.pinned))

  const done = column === 'done' || Boolean(partial?.done)

  return {
    id: partial?.id ?? crypto.randomUUID(),
    title: partial?.title ?? 'New task',
    body: partial?.body ?? '',
    color,
    column,
    done,
    pinned: column === 'today' || Boolean(partial?.pinned),
    createdAt: partial?.createdAt ?? now,
    updatedAt: partial?.updatedAt ?? now,
  }
}

export function createBoardList(partial?: Partial<BoardList>): BoardList {
  const accents = BOARD_LIST_ACCENTS.filter((accent) => accent !== 'muted')
  const accent =
    partial?.accent && isBoardListAccent(partial.accent)
      ? partial.accent
      : (accents[Math.floor(Math.random() * accents.length)] ?? 'sky')
  return {
    id: partial?.id ?? `list-${crypto.randomUUID().slice(0, 8)}`,
    label: partial?.label?.trim() || 'New list',
    hint: partial?.hint?.trim() || 'Custom lane',
    accent,
    collapsed: Boolean(partial?.collapsed),
    countsAsDone: Boolean(partial?.countsAsDone),
  }
}

export function parseBoardList(value: unknown): BoardList | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.id !== 'string' || !item.id) return null
  if (typeof item.label !== 'string' || !item.label.trim()) return null
  const accent = isBoardListAccent(item.accent)
    ? item.accent
    : (DEFAULT_BOARD_LISTS.find((list) => list.id === item.id)?.accent ?? 'muted')
  return {
    id: item.id,
    label: item.label.trim(),
    hint: typeof item.hint === 'string' ? item.hint : '',
    accent,
    collapsed: Boolean(item.collapsed),
    countsAsDone: typeof item.countsAsDone === 'boolean' ? item.countsAsDone : item.id === 'done',
  }
}

export function parseNotesDocument(
  raw: string
): { ok: true; document: NotesDocument } | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, document: emptyNotesDocument() }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: 'Invalid JSON' }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Notes document must be an object' }
  }

  const record = parsed as Record<string, unknown>
  if (record.version !== 1) {
    return { ok: false, error: 'Unsupported notes version (expected 1)' }
  }
  if (!Array.isArray(record.notes)) {
    return { ok: false, error: 'Missing notes array' }
  }

  const listsFromDoc = Array.isArray(record.lists)
    ? record.lists.map(parseBoardList).filter((list): list is BoardList => list != null)
    : []
  const lists = listsFromDoc.length > 0 ? listsFromDoc : DEFAULT_BOARD_LISTS.map(cloneList)
  const listIds = new Set(lists.map((list) => list.id))
  const fallbackColumn = lists[0]?.id ?? 'later'

  const notes: NoteItem[] = []
  for (const entry of record.notes) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const color = NOTE_COLORS.includes(item.color as NoteColor)
      ? (item.color as NoteColor)
      : 'amber'
    const done = Boolean(item.done)
    const pinned = Boolean(item.pinned)
    let column = isNoteColumn(item.column) ? item.column : columnFromLegacy(done, pinned)
    if (!listIds.has(column)) column = fallbackColumn
    const list = lists.find((entryList) => entryList.id === column)
    notes.push({
      id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
      title: typeof item.title === 'string' ? item.title : 'Untitled',
      body: typeof item.body === 'string' ? item.body : '',
      color,
      column,
      done: listCountsAsDone(list),
      pinned: column === 'today' || pinned,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    })
  }

  return { ok: true, document: { version: 1, notes, lists } }
}

export function serializeNotesDocument(document: NotesDocument): string {
  const lists = resolveLists(document)
  return `${JSON.stringify({ version: 1, lists, notes: document.notes }, null, 2)}\n`
}

export function sortNotesInColumn(notes: NoteItem[]): NoteItem[] {
  // Document order is authoritative (manual drag reorder). Keep a stable copy.
  return [...notes]
}

/** @deprecated Prefer column-aware grouping; kept for status-bar counts. */
export function sortNotes(notes: NoteItem[], lists?: BoardList[]): NoteItem[] {
  const order = resolveLists(lists).map((list) => list.id)
  return [...notes].sort((a, b) => {
    const ai = order.indexOf(a.column)
    const bi = order.indexOf(b.column)
    if (ai !== bi) return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi)
    return 0
  })
}

export function notesByColumn(notes: NoteItem[], lists?: BoardList[]): Record<string, NoteItem[]> {
  const resolved = resolveLists(lists)
  const buckets: Record<string, NoteItem[]> = {}
  for (const list of resolved) buckets[list.id] = []
  const fallback = resolved[0]?.id
  for (const note of notes) {
    const key = buckets[note.column] ? note.column : fallback
    if (!key) continue
    buckets[key].push(note)
  }
  return buckets
}

/**
 * Move a note into `toColumn` at `toIndex` among that column’s notes.
 * Rebuilds the flat `notes` array as list-order then in-column order.
 */
export function moveNoteToColumnAt(
  notes: NoteItem[],
  noteId: string,
  toColumn: NoteColumn,
  toIndex: number,
  lists?: BoardList[]
): NoteItem[] {
  const resolved = resolveLists(lists)
  const note = notes.find((item) => item.id === noteId)
  if (!note) return notes
  if (!resolved.some((list) => list.id === toColumn)) return notes

  const moved = note.column === toColumn ? note : withColumn(note, toColumn, resolved)
  const without = notes.filter((item) => item.id !== noteId)
  const buckets = notesByColumn(without, resolved)
  const target = [...(buckets[toColumn] ?? [])]
  const clamped = Math.max(0, Math.min(toIndex, target.length))
  // No-op when already at this index in the same column
  if (note.column === toColumn) {
    const currentIndex = (notesByColumn(notes, resolved)[toColumn] ?? []).findIndex(
      (item) => item.id === noteId
    )
    if (currentIndex === clamped) return notes
  }
  target.splice(clamped, 0, moved)
  buckets[toColumn] = target

  const next: NoteItem[] = []
  for (const list of resolved) {
    next.push(...(buckets[list.id] ?? []))
  }
  // Preserve any notes that somehow lacked a list bucket
  for (const item of without) {
    if (!next.some((n) => n.id === item.id)) next.push(item)
  }
  return next
}

export function notesSummary(
  notes: NoteItem[],
  lists?: BoardList[]
): {
  total: number
  open: number
  done: number
  today: number
  doing: number
} {
  const resolved = resolveLists(lists)
  const doneIds = new Set(resolved.filter(listCountsAsDone).map((list) => list.id))
  let open = 0
  let done = 0
  let today = 0
  let doing = 0
  for (const note of notes) {
    if (doneIds.has(note.column)) done += 1
    else open += 1
    if (note.column === 'today') today += 1
    if (note.column === 'doing') doing += 1
  }
  return { total: notes.length, open, done, today, doing }
}

export function progressPercent(notes: NoteItem[], lists?: BoardList[]): number {
  if (notes.length === 0) return 0
  const summary = notesSummary(notes, lists)
  return Math.round((summary.done / notes.length) * 100)
}

export function reorderLists(lists: BoardList[], fromId: string, toId: string): BoardList[] {
  if (fromId === toId) return lists
  const from = lists.findIndex((list) => list.id === fromId)
  const to = lists.findIndex((list) => list.id === toId)
  if (from < 0 || to < 0) return lists
  return reorderListsAt(lists, fromId, to)
}

/** Move list `fromId` so it lands at `toIndex` in the resulting array. */
export function reorderListsAt(lists: BoardList[], fromId: string, toIndex: number): BoardList[] {
  const from = lists.findIndex((list) => list.id === fromId)
  if (from < 0) return lists
  const next = [...lists]
  const [moved] = next.splice(from, 1)
  if (!moved) return lists
  const clamped = Math.max(0, Math.min(toIndex, next.length))
  next.splice(clamped, 0, moved)
  return next
}

/** Stable slight tilt for sticker personality (−2.5° … 2.5°). */
export function stickerTiltDegrees(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return ((hash % 11) - 5) * 0.5
}
