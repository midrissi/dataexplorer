import { Button } from '@4d/ui'
import {
  CodeEditor,
  type CodeEditorInstance,
  type CodeEditorLineHighlight,
} from '@4d/ui/code-editor'
import { Check } from 'lucide-react'
import { useCallback, useState } from 'react'
import { MergeHunkOverlay } from './merge-hunk-overlay'
import { MergeResultHeader } from './merge-result-header'
import { useEditorHunkTop } from './use-editor-hunk-top'

export function MergeResultPane({
  title,
  path,
  remainingLabel,
  statusLabel,
  value,
  languageId,
  modelPath,
  undoLabel,
  completeLabel,
  canUndo,
  completeDisabled,
  resolved,
  highlights,
  revealLine,
  revealKey,
  onUndo,
  onComplete,
  onChange,
  onEditor,
}: {
  title: string
  path: string
  remainingLabel: string
  statusLabel: string
  value: string
  languageId: string
  modelPath: string
  undoLabel: string
  completeLabel: string
  canUndo: boolean
  completeDisabled: boolean
  resolved: boolean
  highlights: CodeEditorLineHighlight[]
  revealLine: number | null
  revealKey: number
  onUndo: () => void
  onComplete: () => void
  onChange: (value: string) => void
  onEditor?: (editor: CodeEditorInstance | null) => void
}) {
  const [editor, setEditor] = useState<CodeEditorInstance | null>(null)
  const overlayTop = useEditorHunkTop(editor, revealLine)

  const handleMount = useCallback(
    (instance: CodeEditorInstance) => {
      setEditor(instance)
      onEditor?.(instance)
    },
    [onEditor]
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <MergeResultHeader
        title={title}
        path={path}
        remainingLabel={remainingLabel}
        undoLabel={undoLabel}
        canUndo={canUndo}
        remainingUrgent={!resolved}
        onUndo={onUndo}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <CodeEditor
          value={value}
          onChange={onChange}
          language={languageId}
          path={modelPath}
          height="100%"
          minHeight={0}
          showLineNumbers
          toolbar={false}
          className="rounded-none border-0"
          lineHighlights={highlights}
          revealLine={revealLine}
          revealKey={revealKey}
          onMount={handleMount}
        />
        {overlayTop == null || resolved ? null : (
          <MergeHunkOverlay top={overlayTop}>
            <p className="text-[11px] text-warning">{statusLabel}</p>
          </MergeHunkOverlay>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-end px-3">
          <Button
            type="button"
            size="sm"
            className="pointer-events-auto h-8 gap-1.5 px-3 text-[11px] shadow-sm"
            disabled={completeDisabled}
            onClick={onComplete}
          >
            <Check className="size-3.5" aria-hidden />
            {completeLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
