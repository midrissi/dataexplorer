/** Shared list / edit column geometry for HTTP handlers rows. */
export const HTTP_HANDLERS_ROW = 'flex h-10 items-center gap-1.5 overflow-hidden pr-1.5 pl-2'

/** Grip + index badge. */
export const HTTP_HANDLERS_INDEX = 'flex w-9 shrink-0 items-center justify-start gap-0.5'

export const HTTP_HANDLERS_GRID =
  'grid h-8 min-w-0 flex-1 grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_10.5rem] items-center gap-x-3 overflow-hidden'

export const HTTP_HANDLERS_ACTIONS = 'flex h-8 w-[6.5rem] shrink-0 items-center justify-end'

/** Compact controls — room for mono descenders (y, g, …). */
export const HTTP_HANDLERS_CONTROL =
  'h-7 min-h-7 max-h-7 px-1.5 py-0 font-mono text-[11px] leading-4 [&_svg]:size-3'

/** Fixed slot so Regex never shifts between view / edit. */
export const HTTP_HANDLERS_REGEX_SLOT =
  'inline-flex h-8 w-[2.25rem] shrink-0 items-center justify-center'

export const HTTP_HANDLERS_VERBS =
  'flex h-8 min-w-0 items-center gap-1 overflow-hidden [min-inline-size:0]'

/** View-mode mono labels — leading must clear descenders under truncate. */
export const HTTP_HANDLERS_TEXT = 'min-w-0 truncate font-mono text-[11px] leading-4'
