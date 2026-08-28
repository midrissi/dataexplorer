import type { EditorPaneProps } from '@4d/ide-extension-api'
import { CodeEditor } from '@4d/ui/code-editor'
import { useCallback } from 'react'

export function TextEditorPane({ document, onChange }: EditorPaneProps) {
  const handleChange = useCallback((value: string) => onChange(value), [onChange])

  return (
    <CodeEditor
      className="h-full min-h-0"
      language={document.languageId}
      value={document.content}
      onChange={handleChange}
      path={document.uri.path}
    />
  )
}
