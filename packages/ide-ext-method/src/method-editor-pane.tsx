import type { EditorPaneProps } from '@4d/ide-extension-api'
import { CodeEditor } from '@4d/ui/code-editor'
import { useCallback, useEffect, useState } from 'react'

export function MethodEditorPane({ document, onChange }: EditorPaneProps) {
  const [diagnostics, setDiagnostics] = useState<string[]>([])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { path: string; messages: string[] }
      if (detail.path !== document.uri.path) return
      setDiagnostics(detail.messages)
    }
    window.addEventListener('ide-diagnostics', handler)
    return () => window.removeEventListener('ide-diagnostics', handler)
  }, [document.uri.path])

  const handleChange = useCallback(
    (value: string | undefined) => {
      onChange(value ?? '')
    },
    [onChange],
  )

  return (
    <div className="flex h-full flex-col">
      {diagnostics.length > 0 ? (
        <div className="max-h-24 overflow-auto border-b border-destructive/30 bg-destructive/5 px-3 py-1 text-xs text-destructive">
          {diagnostics.map((msg) => (
            <div key={msg}>{msg}</div>
          ))}
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <CodeEditor value={document.content} language="4d" onChange={handleChange} height="100%" />
      </div>
    </div>
  )
}
