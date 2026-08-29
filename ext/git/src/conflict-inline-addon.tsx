import type { TextEditorAddonProps } from '@4d/ide-host'
import { useWorkbenchStore } from '@4d/ide-host'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useEffect, useMemo } from 'react'
import { ConflictInlineActions } from './conflict-inline-actions'
import { conflictDecorationOptions, conflictInlineHighlights } from './conflict-inline-highlights'
import { ConflictMergeButton } from './conflict-merge-button'
import { type ConflictChoice, parseMergeConflicts, replaceConflict } from './merge-conflicts'
import { MergeHunkOverlay } from './merge-hunk-overlay'
import { useEditorHunkTops } from './use-editor-hunk-tops'
import { useGitT } from './use-git-t'

export function GitConflictInlineAddon({ document, onChange, editor }: TextEditorAddonProps) {
  const t = useGitT()
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const conflicts = useMemo(() => parseMergeConflicts(document.content), [document.content])
  const highlights = useMemo(() => conflictInlineHighlights(conflicts), [conflicts])
  const startLines = useMemo(() => conflicts.map((conflict) => conflict.startLine), [conflicts])
  const tops = useEditorHunkTops(editor, startLines)

  useEffect(() => {
    if (!editor) return
    const decorations = highlights.flatMap((highlight) => {
      const start = Math.max(1, highlight.startLine + 1)
      const end = Math.max(start, highlight.endLine + 1)
      const items: Parameters<CodeEditorInstance['deltaDecorations']>[1] = []
      for (let line = start; line <= end; line++) {
        const edge =
          start === end ? 'both' : line === start ? 'start' : line === end ? 'end' : 'mid'
        items.push({
          range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
          options: conflictDecorationOptions(highlight, edge),
        })
      }
      return items
    })
    const ids = editor.deltaDecorations([], decorations)
    return () => {
      editor.deltaDecorations(ids, [])
    }
  }, [editor, highlights])

  if (conflicts.length === 0) return null

  const resolve = (index: number, choice: ConflictChoice) => {
    const conflict = conflicts[index]
    if (!conflict) return
    onChange(replaceConflict(document.content, conflict, choice))
  }

  const openMerge = () => {
    void executeCommand('4d.git.openMerge', document.uri.path)
  }

  const openCompare = () => {
    void executeCommand('4d.git.compareConflict', document.uri.path)
  }

  return (
    <>
      {conflicts.map((conflict, index) => {
        const top = tops[index]
        if (top == null) return null
        return (
          <MergeHunkOverlay
            key={`${conflict.startLine}-${conflict.endLine}`}
            top={top}
            tone="plain"
          >
            <ConflictInlineActions
              acceptCurrentLabel={t('ui.mergeAcceptCurrentChange')}
              acceptIncomingLabel={t('ui.mergeAcceptIncomingChange')}
              acceptBothLabel={t('ui.mergeAcceptBothChanges')}
              compareLabel={t('ui.mergeCompareChanges')}
              onAcceptCurrent={() => resolve(index, 'current')}
              onAcceptIncoming={() => resolve(index, 'incoming')}
              onAcceptBoth={() => resolve(index, 'both')}
              onCompare={openCompare}
            />
          </MergeHunkOverlay>
        )
      })}
      <ConflictMergeButton label={t('ui.mergeResolveInEditor')} onClick={openMerge} />
    </>
  )
}
