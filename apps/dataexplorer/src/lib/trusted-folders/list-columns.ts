export const LIST_COLUMN_IDS = ['modified', 'created', 'opened', 'size', 'kind'] as const

export type TrustedFolderListColumn = (typeof LIST_COLUMN_IDS)[number]

export const DEFAULT_LIST_COLUMNS: TrustedFolderListColumn[] = ['modified', 'size', 'kind']

const COLUMN_WIDTH: Record<TrustedFolderListColumn, string> = {
  modified: 'minmax(9.5rem, 11rem)',
  created: 'minmax(9.5rem, 11rem)',
  opened: 'minmax(9.5rem, 11rem)',
  size: '5.75rem',
  kind: '4.5rem',
}

const COLUMN_SET = new Set<string>(LIST_COLUMN_IDS)

export function isListColumn(value: unknown): value is TrustedFolderListColumn {
  return typeof value === 'string' && COLUMN_SET.has(value)
}

export function normalizeListColumns(raw: unknown): TrustedFolderListColumn[] {
  if (!Array.isArray(raw)) return [...DEFAULT_LIST_COLUMNS]
  const selected = new Set(raw.filter(isListColumn))
  return LIST_COLUMN_IDS.filter((id) => selected.has(id))
}

export function listColumnLabelKey(
  id: TrustedFolderListColumn,
  variant: 'header' | 'picker'
): string {
  if (variant === 'picker') {
    if (id === 'modified') return 'trustedFolders.columnModified'
    if (id === 'created') return 'trustedFolders.columnCreated'
    if (id === 'opened') return 'trustedFolders.columnOpened'
    if (id === 'size') return 'trustedFolders.size'
    return 'trustedFolders.kind'
  }
  if (id === 'modified') return 'trustedFolders.modified'
  if (id === 'created') return 'trustedFolders.created'
  if (id === 'opened') return 'trustedFolders.opened'
  if (id === 'size') return 'trustedFolders.size'
  return 'trustedFolders.kind'
}

export function toggleListColumn(
  current: readonly TrustedFolderListColumn[],
  id: TrustedFolderListColumn
): TrustedFolderListColumn[] {
  const selected = new Set(current)
  if (selected.has(id)) selected.delete(id)
  else selected.add(id)
  return LIST_COLUMN_IDS.filter((column) => selected.has(column))
}

export function listGridTemplate(columns: readonly TrustedFolderListColumn[]): string {
  return ['minmax(10rem, 1fr)', ...columns.map((id) => COLUMN_WIDTH[id])].join(' ')
}
