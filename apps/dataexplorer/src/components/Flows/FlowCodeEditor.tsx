import { cn } from '@4d/ui'
import { CodeEditor } from '@4d/ui/code-editor'
import { useRef, useState } from 'react'
import { useCodeEditorPrefs, useUpdateCodeEditorPrefs } from '~/store/settings'

/**
 * Keep editor text local so parent parse/pretty-print round-trips do not rewrite
 * the Monaco model (which resets the caret and drops Up/Down navigation).
 * Sync from `serialized` only when it changed independently of this draft.
 *
 * `draftRef` is updated synchronously so a parent store flush in the same
 * onChange (e.g. Zustand) still sees the typed text as `value` — otherwise
 * Monaco-react treats the stale prop as a reset and Enter/edits are lost.
 */
export function usePublishedTextDraft(serialized: string) {
  const [, setDraftState] = useState(serialized)
  const draftRef = useRef(serialized)
  const publishedRef = useRef(serialized)
  if (serialized !== publishedRef.current) {
    publishedRef.current = serialized
    draftRef.current = serialized
    setDraftState(serialized)
  }
  return {
    draft: draftRef.current,
    setDraft: (raw: string) => {
      draftRef.current = raw
      setDraftState(raw)
    },
    publish: (canonical: string) => {
      publishedRef.current = canonical
    },
  }
}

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
    <div
      className={cn(
        'nokey border-border/50 overflow-hidden rounded-md border',
        (height === '100%' || height === 'inherit') && 'h-full min-h-0',
        className
      )}
    >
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
        acceptSuggestionOnEnter="off"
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
  const { draft, setDraft, publish } = usePublishedTextDraft(serialized)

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
            publish(JSON.stringify(parsed, null, 2))
            onValidChange(parsed as Record<string, unknown>)
          }
        } catch {
          /* keep typing */
        }
      }}
    />
  )
}
