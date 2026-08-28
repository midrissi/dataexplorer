import type { EditorPaneProps } from '@4d/ide-extension-api'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useRef, useState } from 'react'

interface MethodEditorViewState {
  monaco?: ReturnType<CodeEditorInstance['saveViewState']>
}

export function MethodEditorPane({ document, onChange, viewState, onViewStateChange }: EditorPaneProps) {
  const [diagnostics, setDiagnostics] = useState<string[]>([])
  const savedRef = useRef(viewState as MethodEditorViewState | undefined)
  savedRef.current = viewState as MethodEditorViewState | undefined
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { path: string; messages: string[] }
      if (detail.path !== document.uri.path) return
      setDiagnostics(detail.messages)
    }
    window.addEventListener('ide-diagnostics', handler)
    return () => window.removeEventListener('ide-diagnostics', handler)
  }, [document.uri.path])

  const schedulePersist = useCallback(
    (editor: CodeEditorInstance) => {
      if (!onViewStateChange) return
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null
        onViewStateChange({ monaco: editor.saveViewState() })
      }, 250)
    },
    [onViewStateChange],
  )

  const handleMount = useCallback(
    (editor: CodeEditorInstance) => {
      editor.updateOptions({ 'semanticHighlighting.enabled': true })
      const saved = savedRef.current?.monaco
      if (saved) editor.restoreViewState(saved)
      editor.onDidChangeCursorSelection(() => schedulePersist(editor))
      editor.onDidScrollChange(() => schedulePersist(editor))
    },
    [schedulePersist],
  )

  useEffect(
    () => () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
    },
    [],
  )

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
        <CodeEditor
          value={document.content}
          language="4d"
          path={document.uri.path.startsWith('/') ? `file://${document.uri.path}` : document.uri.path}
          wordBasedSuggestions="off"
          onChange={handleChange}
          onMount={handleMount}
          height="100%"
        />
      </div>
    </div>
  )
}
