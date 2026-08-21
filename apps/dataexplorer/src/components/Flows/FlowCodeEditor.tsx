import { cn } from '@4d/ui'
import { CodeEditor } from '@4d/ui/code-editor'
import { useState } from 'react'
import { useCodeEditorPrefs, useUpdateCodeEditorPrefs } from '~/store/settings'

/** Monaco editor for flow inspector JSON / TS / Markdown / plain code fields. */
export function FlowCodeEditor({
  value,
  onChange,
  language = 'json',
  height = 160,
  className,
  readOnly = false,
  path,
}: {
  value: string
  onChange?: (value: string) => void
  language?: string
  height?: number | string
  className?: string
  readOnly?: boolean
  path?: string
}) {
  const prefs = useCodeEditorPrefs()
  const updatePrefs = useUpdateCodeEditorPrefs()

  return (
    <div className={cn('overflow-hidden rounded-md border border-border/50', className)}>
      <CodeEditor
        value={value}
        onChange={onChange}
        language={language}
        height={height}
        showLineNumbers
        toolbar
        readOnly={readOnly}
        path={path}
        editorPrefs={prefs}
        onEditorPrefsChange={updatePrefs}
        padding={{ top: 8, bottom: 24 }}
      />
    </div>
  )
}

/** JSON object editor that keeps a draft while the document is temporarily invalid. */
export function FlowJsonObjectEditor({
  value,
  onValidChange,
  height = 160,
  path,
  className,
}: {
  value: Record<string, unknown>
  onValidChange: (next: Record<string, unknown>) => void
  height?: number | string
  path?: string
  className?: string
}) {
  const serialized = JSON.stringify(value ?? {}, null, 2)
  const [draft, setDraft] = useState(serialized)
  const [seen, setSeen] = useState(serialized)
  if (serialized !== seen) {
    setSeen(serialized)
    setDraft(serialized)
  }

  return (
    <FlowCodeEditor
      className={className}
      language="json"
      height={height}
      path={path}
      value={draft}
      onChange={(raw) => {
        setDraft(raw)
        try {
          const parsed = JSON.parse(raw) as unknown
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            onValidChange(parsed as Record<string, unknown>)
          }
        } catch {
          /* keep typing */
        }
      }}
    />
  )
}
