import { cn } from '@4d/ui'

/** Base left padding on every row (depth 0). */
export const EXPLORER_ROW_PAD_PX = 4

/** Chevron / root-file spacer column width (`size-2` = 8px). */
export const EXPLORER_TWISTIE_PX = 8

/** Settings values for `4d.explorer.indentSize`. */
export type ExplorerIndentSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

/** Nest indent step (px) per preset — gap from parent guide to child icons ≈ step − twistie/2. */
export const EXPLORER_INDENT_SIZE_PX: Record<ExplorerIndentSize, number> = {
  xs: 8,
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
}

export const DEFAULT_EXPLORER_INDENT_SIZE: ExplorerIndentSize = 'md'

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
  indentPx: number = EXPLORER_INDENT_SIZE_PX.md
): number {
  return EXPLORER_ROW_PAD_PX + EXPLORER_TWISTIE_PX / 2 + level * indentPx
}

/** Row content inset — one indent step per depth. */
export function explorerRowPaddingLeftPx(
  depth: number,
  indentPx: number = EXPLORER_INDENT_SIZE_PX.md
): number {
  return EXPLORER_ROW_PAD_PX + depth * indentPx
}

export function ExplorerIndentGuides({
  depth,
  enabled,
  indentPx = EXPLORER_INDENT_SIZE_PX.md,
}: {
  depth: number
  enabled: boolean
  indentPx?: number
}) {
  if (!enabled || depth <= 0) return null

  const guides = Array.from({ length: depth }, (_, level) => ({
    left: explorerGuideLeftPx(level, indentPx),
  }))

  return (
    <span className="pointer-events-none absolute inset-y-0 left-0" aria-hidden>
      {guides.map((guide) => (
        <span
          key={guide.left}
          className={cn('absolute inset-y-0 w-px bg-border/80')}
          style={{ left: guide.left }}
        />
      ))}
    </span>
  )
}
