/** Base left padding on every row (depth 0). */
export const EXPLORER_ROW_PAD_PX = 4

/** Chevron column width — matches git SCM tree (`size-4` = 16px). */
export const EXPLORER_TWISTIE_PX = 16

/** Tailwind `gap-0.5` between twistie and icon. */
export const EXPLORER_ROW_GAP_PX = 2

/** Nested file icons line up under the parent folder icon (twistie + gap). */
export const EXPLORER_ICON_ALIGN_INDENT_PX = EXPLORER_TWISTIE_PX + EXPLORER_ROW_GAP_PX

/** Fixed row height — matches git SCM tree (`min-h-6`). */
export const EXPLORER_ROW_HEIGHT_PX = 24

/** Settings values for `4d.explorer.indentSize`. */
export type ExplorerIndentSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

/**
 * Nest indent step (px) per preset.
 * Extra small (default) is ~18px so file icons sit under the parent folder icon.
 */
export const EXPLORER_INDENT_SIZE_PX: Record<ExplorerIndentSize, number> = {
  xs: EXPLORER_ICON_ALIGN_INDENT_PX,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 32,
}

export const DEFAULT_EXPLORER_INDENT_SIZE: ExplorerIndentSize = 'xs'

export function resolveExplorerIndentSize(value: unknown): ExplorerIndentSize {
  if (value === 'xs' || value === 'sm' || value === 'md' || value === 'lg' || value === 'xl') {
    return value
  }
  return DEFAULT_EXPLORER_INDENT_SIZE
}

export function explorerIndentPx(size: ExplorerIndentSize = DEFAULT_EXPLORER_INDENT_SIZE): number {
  return EXPLORER_INDENT_SIZE_PX[size]
}

/**
 * Guide X for depth level `level` (0 = under the root row’s twistie).
 * Centered on that level’s chevron column.
 */
export function explorerGuideLeftPx(
  level: number,
  indentPx: number = EXPLORER_INDENT_SIZE_PX.xs
): number {
  return EXPLORER_ROW_PAD_PX + EXPLORER_TWISTIE_PX / 2 + level * indentPx
}

/** Row content inset — one indent step per depth. */
export function explorerRowPaddingLeftPx(
  depth: number,
  indentPx: number = EXPLORER_INDENT_SIZE_PX.xs
): number {
  return EXPLORER_ROW_PAD_PX + depth * indentPx
}

export function ExplorerIndentGuides({
  depth,
  enabled,
  indentPx = EXPLORER_INDENT_SIZE_PX.xs,
}: {
  depth: number
  enabled: boolean
  indentPx?: number
}) {
  if (!enabled || depth <= 0) return null

  return (
    <span className="pointer-events-none absolute inset-y-0 left-0" aria-hidden>
      {Array.from({ length: depth }, (_, level) => {
        const left = explorerGuideLeftPx(level, indentPx)
        return <span key={left} className="absolute inset-y-0 w-px bg-border/80" style={{ left }} />
      })}
    </span>
  )
}
