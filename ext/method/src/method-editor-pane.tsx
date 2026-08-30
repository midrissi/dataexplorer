import { type EditorPaneProps, monacoModelUri } from '@4d/ide-extension-api'
import {
  attachEditorNavigationTracking,
  configurationStore,
  consumePendingEditorReveal,
  revealEditorPosition,
  TextEditorAddonsHost,
} from '@4d/ide-host'
import { CodeEditor, type CodeEditorInstance, type EditorPrefs } from '@4d/ui/code-editor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const EXT_ID = '4d.method'

type RenderWhitespace = 'none' | 'boundary' | 'selection' | 'trailing' | 'all'
type ToolbarPosition = 'top' | 'bottom'

interface MethodEditorSettings {
  minimap: boolean
  wordWrap: boolean
  fontSizeDelta: number
  showLineNumbers: boolean
  highlightActiveLine: boolean
  tabSize: number
  insertSpaces: boolean
  formatOnType: boolean
  formatOnPaste: boolean
  renderWhitespace: RenderWhitespace
  scrollBeyondLastLine: boolean
  showToolbar: boolean
  toolbarPosition: ToolbarPosition
}

const WHITESPACE_VALUES = new Set<RenderWhitespace>([
  'none',
  'boundary',
  'selection',
  'trailing',
  'all',
])

function readNumber(key: string, fallback: number, min: number, max: number): number {
  const raw = configurationStore.get<unknown>(key)
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function readMethodEditorSettings(): MethodEditorSettings {
  const renderRaw = configurationStore.get<string>(`${EXT_ID}.renderWhitespace`)
  const toolbarRaw = configurationStore.get<string>(`${EXT_ID}.toolbarPosition`)
  return {
    minimap: configurationStore.get<boolean>(`${EXT_ID}.minimap`) !== false,
    wordWrap: configurationStore.get<boolean>(`${EXT_ID}.wordWrap`) === true,
    fontSizeDelta: readNumber(`${EXT_ID}.fontSizeDelta`, -2, -8, 20),
    showLineNumbers: configurationStore.get<boolean>(`${EXT_ID}.showLineNumbers`) !== false,
    highlightActiveLine: configurationStore.get<boolean>(`${EXT_ID}.highlightActiveLine`) !== false,
    tabSize: readNumber(`${EXT_ID}.tabSize`, 2, 1, 8),
    insertSpaces: configurationStore.get<boolean>(`${EXT_ID}.insertSpaces`) !== false,
    formatOnType: configurationStore.get<boolean>(`${EXT_ID}.formatOnType`) === true,
    formatOnPaste: configurationStore.get<boolean>(`${EXT_ID}.formatOnPaste`) === true,
    renderWhitespace: WHITESPACE_VALUES.has(renderRaw as RenderWhitespace)
      ? (renderRaw as RenderWhitespace)
      : 'none',
    scrollBeyondLastLine:
      configurationStore.get<boolean>(`${EXT_ID}.scrollBeyondLastLine`) === true,
    showToolbar: configurationStore.get<boolean>(`${EXT_ID}.showToolbar`) !== false,
    toolbarPosition: toolbarRaw === 'bottom' ? 'bottom' : 'top',
  }
}

interface MethodEditorViewState {
  monaco?: ReturnType<CodeEditorInstance['saveViewState']>
}

export function MethodEditorPane({
  document,
  onChange,
  viewState,
  onViewStateChange,
  groupId,
}: EditorPaneProps) {
  const [diagnostics, setDiagnostics] = useState<string[]>([])
  const [settings, setSettings] = useState(readMethodEditorSettings)
  const [editor, setEditor] = useState<CodeEditorInstance | null>(null)
  const editorRef = useRef<CodeEditorInstance | null>(null)
  const navDisposeRef = useRef<(() => void) | null>(null)
  const savedRef = useRef(viewState as MethodEditorViewState | undefined)
  savedRef.current = viewState as MethodEditorViewState | undefined
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (!event.key.startsWith(`${EXT_ID}.`)) return
      setSettings(readMethodEditorSettings())
    })
  }, [])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { path: string; messages: string[] }
      if (detail.path !== document.uri.path) return
      setDiagnostics(detail.messages)
    }
    window.addEventListener('ide-diagnostics', handler)
    return () => window.removeEventListener('ide-diagnostics', handler)
  }, [document.uri.path])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        path: string
        line: number
        column: number
      }
      if (detail.path !== document.uri.path) return
      const instance = editorRef.current
      if (!instance) return
      revealEditorPosition(instance, detail.line, detail.column)
    }
    window.addEventListener('ide-reveal-position', handler)
    return () => window.removeEventListener('ide-reveal-position', handler)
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
    [onViewStateChange]
  )

  const handleMount = useCallback(
    (instance: CodeEditorInstance) => {
      editorRef.current = instance
      setEditor(instance)
      instance.updateOptions({ 'semanticHighlighting.enabled': true })
      const saved = savedRef.current?.monaco
      if (saved) instance.restoreViewState(saved)
      instance.onDidChangeCursorSelection(() => schedulePersist(instance))
      instance.onDidScrollChange(() => schedulePersist(instance))
      navDisposeRef.current?.()
      navDisposeRef.current = attachEditorNavigationTracking(instance, document.uri.path)
      const pending = consumePendingEditorReveal(document.uri.path)
      if (pending) {
        requestAnimationFrame(() => {
          revealEditorPosition(instance, pending.line, pending.column)
        })
      }
    },
    [document.uri.path, schedulePersist]
  )

  useEffect(
    () => () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      navDisposeRef.current?.()
      navDisposeRef.current = null
      editorRef.current = null
      setEditor(null)
    },
    []
  )

  const handleChange = useCallback(
    (value: string | undefined) => {
      onChange(value ?? '')
    },
    [onChange]
  )

  const handlePrefsChange = useCallback((partial: Partial<EditorPrefs>) => {
    if (partial.minimap !== undefined) {
      void configurationStore.update(`${EXT_ID}.minimap`, partial.minimap)
    }
    if (partial.wordWrap !== undefined) {
      void configurationStore.update(`${EXT_ID}.wordWrap`, partial.wordWrap)
    }
    if (partial.fontSizeDelta !== undefined) {
      void configurationStore.update(`${EXT_ID}.fontSizeDelta`, partial.fontSizeDelta)
    }
    if (partial.toolbarPosition !== undefined) {
      void configurationStore.update(`${EXT_ID}.toolbarPosition`, partial.toolbarPosition)
    }
    setSettings((current) => ({
      ...current,
      minimap: partial.minimap ?? current.minimap,
      wordWrap: partial.wordWrap ?? current.wordWrap,
      fontSizeDelta: partial.fontSizeDelta ?? current.fontSizeDelta,
      toolbarPosition: partial.toolbarPosition ?? current.toolbarPosition,
    }))
  }, [])

  const editorPrefs = useMemo<EditorPrefs>(
    () => ({
      fontSizeDelta: settings.fontSizeDelta,
      toolbarPosition: settings.toolbarPosition,
      minimap: settings.minimap,
      wordWrap: settings.wordWrap,
    }),
    [settings]
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {diagnostics.length > 0 ? (
        <div className="max-h-24 shrink-0 overflow-auto border-destructive/30 border-b bg-destructive/5 px-3 py-1 text-destructive text-xs">
          {diagnostics.map((msg) => (
            <div key={msg}>{msg}</div>
          ))}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <CodeEditor
            value={document.content}
            language="4d"
            path={monacoModelUri(document.uri.path, groupId)}
            wordBasedSuggestions="off"
            showLineNumbers={settings.showLineNumbers}
            highlightActiveLine={settings.highlightActiveLine}
            wordWrap={settings.wordWrap}
            tabSize={settings.tabSize}
            insertSpaces={settings.insertSpaces}
            formatOnType={settings.formatOnType}
            formatOnPaste={settings.formatOnPaste}
            renderWhitespace={settings.renderWhitespace}
            scrollBeyondLastLine={settings.scrollBeyondLastLine}
            toolbar={settings.showToolbar}
            editorPrefs={editorPrefs}
            onEditorPrefsChange={handlePrefsChange}
            onChange={handleChange}
            onMount={handleMount}
            height="100%"
            className="h-full rounded-none border-0"
          />
        </div>
        <TextEditorAddonsHost document={document} onChange={handleChange} editor={editor} />
      </div>
    </div>
  )
}
