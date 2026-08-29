import type { CodeEditorLineHighlight } from '@4d/ui/code-editor'
import { conflictSideRanges, type MergeConflictRegion } from './merge-conflicts'

export function conflictInlineHighlights(
  conflicts: readonly MergeConflictRegion[]
): CodeEditorLineHighlight[] {
  const highlights: CodeEditorLineHighlight[] = []
  for (const conflict of conflicts) {
    const sides = conflictSideRanges(conflict)
    highlights.push({ ...sides.current, variant: 'current' })
    highlights.push({ ...sides.incoming, variant: 'incoming' })
  }
  return highlights
}

export function conflictDecorationOptions(
  highlight: CodeEditorLineHighlight,
  edge: 'start' | 'end' | 'both' | 'mid'
): {
  isWholeLine: true
  className: string
  linesDecorationsClassName: string
  overviewRuler: { color: string; position: 2 }
} {
  const tone =
    highlight.variant === 'incoming' ? 'ide-merge-block-incoming' : 'ide-merge-block-current'
  const gutter =
    highlight.variant === 'incoming' ? 'ide-merge-gutter-incoming' : 'ide-merge-gutter-current'
  const edges =
    edge === 'both'
      ? 'ide-merge-block-start ide-merge-block-end'
      : edge === 'start'
        ? 'ide-merge-block-start'
        : edge === 'end'
          ? 'ide-merge-block-end'
          : ''
  return {
    isWholeLine: true,
    className: ['ide-merge-block', tone, edges].filter(Boolean).join(' '),
    linesDecorationsClassName: gutter,
    overviewRuler: {
      color: highlight.variant === 'incoming' ? 'var(--success)' : 'var(--primary)',
      position: 2,
    },
  }
}
