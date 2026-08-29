import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import { CodeEditor } from '@4d/ui/code-editor'
import { useCallback } from 'react'

export function TextEditorPane({ document, onChange, groupId }: EditorPaneProps) {
  const handleChange = useCallback((value: string) => onChange(value), [onChange])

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
