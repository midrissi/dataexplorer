import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import { shouldTreatAsBinary } from '@4d/ide-project'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useRef, useState } from 'react'
import { attachEditorNavigationTracking } from '../services/editor-navigation'
import { BinaryFileNotice } from './binary-file-notice'
import { useWorkbenchStore } from './workbench-store'

type TextViewState = { openBinary?: boolean }

export function TextEditorPane({
  document,
  onChange,
  groupId,
  viewState,
  onViewStateChange,
}: EditorPaneProps) {
  const handleChange = useCallback((value: string) => onChange(value), [onChange])
  const state = (viewState ?? {}) as TextViewState
  const forceOpen = state.openBinary === true
  const binary = !forceOpen && shouldTreatAsBinary(document.uri.path, document.content)
  const [editor, setEditor] = useState<CodeEditorInstance | null>(null)
  const addons = useWorkbenchStore((s) => s.textEditorAddons)
  const hasConflictMarkers = document.content.includes('<<<<<<<')
  const navDisposeRef = useRef<(() => void) | null>(null)

  const handleMount = useCallback(
    (instance: CodeEditorInstance) => {
      navDisposeRef.current?.()
      navDisposeRef.current = attachEditorNavigationTracking(instance, document.uri.path)
      setEditor(instance)
    },
    [document.uri.path]
  )

  useEffect(
    () => () => {
      navDisposeRef.current?.()
      navDisposeRef.current = null
    },
    []
  )

  if (binary) {
    return (
      <BinaryFileNotice onOpenAnyway={() => onViewStateChange?.({ ...state, openBinary: true })} />
    )
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <CodeEditor
          className="h-full rounded-none border-0"
          language={document.languageId}
          value={document.content}
          onChange={handleChange}
          path={monacoModelUri(document.uri.path, groupId)}
          showLineNumbers
          height="100%"
          overviewRuler={hasConflictMarkers}
          onMount={handleMount}
        />
      </div>
      {[...addons.entries()].map(([id, Addon]) => (
        <Addon key={id} document={document} onChange={handleChange} editor={editor} />
      ))}
    </div>
  )
}
