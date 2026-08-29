import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import { shouldTreatAsBinary } from '@4d/ide-project'
import { CodeEditor } from '@4d/ui/code-editor'
import { useCallback } from 'react'
import { BinaryFileNotice } from './binary-file-notice'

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
  const binary =
    !forceOpen && shouldTreatAsBinary(document.uri.path, document.content)

  if (binary) {
    return (
      <BinaryFileNotice
        onOpenAnyway={() => onViewStateChange?.({ ...state, openBinary: true })}
      />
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
        />
      </div>
    </div>
  )
}
