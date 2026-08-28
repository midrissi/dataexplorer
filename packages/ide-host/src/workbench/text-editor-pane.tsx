import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import { CodeEditor } from '@4d/ui/code-editor'
import { useCallback } from 'react'

export function TextEditorPane({ document, onChange, groupId }: EditorPaneProps) {
  const handleChange = useCallback((value: string) => onChange(value), [onChange])

  return (
    <CodeEditor
      className="h-full min-h-0"
      language={document.languageId}
      value={document.content}
      onChange={handleChange}
      path={monacoModelUri(document.uri.path, groupId)}
      showLineNumbers
    />
  )
}
