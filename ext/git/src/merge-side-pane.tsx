import {
  CodeEditor,
  type CodeEditorInstance,
  type CodeEditorLineHighlight,
} from '@4d/ui/code-editor'
import { useCallback, useState } from 'react'
import { MergeAcceptLinks } from './merge-accept-links'
import { MergeHunkOverlay } from './merge-hunk-overlay'
import { MergeSideHeader } from './merge-side-header'
import { useEditorHunkTop } from './use-editor-hunk-top'

export function MergeSidePane({
  title,
  hash,
  gitRef,
  value,
  languageId,
  path,
  highlights,
  revealLine,
  revealKey,
  acceptLabel,
  ignoreLabel,
  accepted,
  onAccept,
  onIgnore,
  onEditor,
}: {
  title: string
  hash?: string
  gitRef?: string
  value: string
  languageId: string
  path: string
  highlights: CodeEditorLineHighlight[]
  revealLine: number | null
  revealKey: number
  acceptLabel: string
  ignoreLabel: string
  accepted: boolean
  onAccept: () => void
  onIgnore: () => void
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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <MergeSideHeader title={title} hash={hash} gitRef={gitRef} />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <CodeEditor
          value={value}
          language={languageId}
          path={path}
          height="100%"
          minHeight={0}
          showLineNumbers
          readOnly
          toolbar={false}
          className="rounded-none border-0"
          lineHighlights={highlights}
          revealLine={revealLine}
          revealKey={revealKey}
          onMount={handleMount}
        />
        {overlayTop == null ? null : (
          <MergeHunkOverlay top={overlayTop}>
            <MergeAcceptLinks
              acceptLabel={acceptLabel}
              ignoreLabel={ignoreLabel}
              accepted={accepted}
              onAccept={onAccept}
              onIgnore={onIgnore}
            />
          </MergeHunkOverlay>
        )}
      </div>
    </div>
  )
}
