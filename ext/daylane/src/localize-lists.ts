import type { BoardList } from './notes-document'
import type { DaylaneT } from './use-daylane-t'

/** English defaults baked into new boards — localize at display when unchanged. */
const DEFAULT_EN_LABELS: Record<string, string> = {
  later: 'Later',
  today: 'Today',
  doing: 'Doing',
  done: 'Done',
}

const DEFAULT_EN_HINTS: Record<string, string> = {
  later: 'Parking lot',
  today: 'Focus list',
  doing: 'In flight',
  done: 'Shipped',
}

export function localizeBoardList(list: BoardList, t: DaylaneT): BoardList {
  const enLabel = DEFAULT_EN_LABELS[list.id]
  const enHint = DEFAULT_EN_HINTS[list.id]
  if (!enLabel) return list
  return {
    ...list,
    label: list.label === enLabel ? t(`lists.${list.id}.label`) : list.label,
    hint: list.hint && enHint && list.hint === enHint ? t(`lists.${list.id}.hint`) : list.hint,
  }
}

export function localizeBoardLists(lists: BoardList[], t: DaylaneT): BoardList[] {
  return lists.map((list) => localizeBoardList(list, t))
}

export function stickerCountLabel(count: number, t: DaylaneT): string {
  return count === 1
    ? t('lists.stickerCount', { count: String(count) })
    : t('lists.stickerCountPlural', { count: String(count) })
}
