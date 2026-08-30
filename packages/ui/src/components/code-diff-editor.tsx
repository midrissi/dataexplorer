import { loader, DiffEditor as MonacoDiffEditor } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../lib/utils'
import { ensureMonacoLoaderConfigured } from '../monaco-loader'

ensureMonacoLoaderConfigured()

export type CodeDiffEditorInstance = MonacoEditor.IStandaloneDiffEditor

export interface CodeDiffEditorProps {
  original: string
  modified: string
  language?: string
  originalPath?: string
  modifiedPath?: string
  readOnly?: boolean
  theme?: 'light' | 'dark'
  className?: string
  height?: string | number
  /** Collapse identical stretches (Monaco hideUnchangedRegions). */
  hideUnchangedRegions?: boolean
  onMount?: (editor: CodeDiffEditorInstance) => void
}

/** Match CodeEditor transparent themes so DiffEditor does not flip global Monaco CSS vars to opaque. */
const DIFF_THEME_LIGHT = 'dataexplorer-vs-transparent'
const DIFF_THEME_DARK = 'dataexplorer-vs-dark-transparent'

function applyModelValues(
  editor: CodeDiffEditorInstance | null,
  original: string,
  modified: string
) {
  if (!editor) return
  const models = editor.getModel()
  if (!models) return
  if (models.original.getValue() !== original) models.original.setValue(original)
  if (models.modified.getValue() !== modified) models.modified.setValue(modified)
}

/**
 * Side-by-side Monaco diff. Keeps the surface small — no toolbar chrome.
 */
export function CodeDiffEditor({
  original,
  modified,
  language = 'plaintext',
  originalPath,
  modifiedPath,
  readOnly = true,
  theme: themeProp,
  className,
  height = '100%',
  hideUnchangedRegions = false,
  onMount,
}: CodeDiffEditorProps) {
  const [editorTheme, setEditorTheme] = useState<string>(DIFF_THEME_LIGHT)
  const editorRef = useRef<CodeDiffEditorInstance | null>(null)
  const onMountRef = useRef(onMount)
  onMountRef.current = onMount

  // Full add/delete: hideUnchangedRegions can collapse the entire view into a blank pane.
  const collapseUnchanged = hideUnchangedRegions && original.length > 0 && modified.length > 0

  useEffect(() => {
    if (themeProp) {
      setEditorTheme(themeProp === 'dark' ? DIFF_THEME_DARK : DIFF_THEME_LIGHT)
      return
    }
    const sync = () => {
      setEditorTheme(
        document.documentElement.classList.contains('dark') ? DIFF_THEME_DARK : DIFF_THEME_LIGHT
      )
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [themeProp])

  useEffect(() => {
    void loader.init()
  }, [])

  useEffect(() => {
    editorRef.current?.updateOptions({
      hideUnchangedRegions: collapseUnchanged
        ? {
            enabled: true,
            contextLineCount: 3,
            minimumLineCount: 3,
            revealLineCount: 20,
          }
        : { enabled: false },
    })
  }, [collapseUnchanged])

  // keepCurrent*Model reuses path-keyed models; monaco-react skips the first prop→model
  // sync after mount, so stale empty models stick unless we setValue ourselves.
  useEffect(() => {
    applyModelValues(editorRef.current, original, modified)
  }, [original, modified])

  const options = useMemo(
    () => ({
      readOnly,
      renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: false,
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontSize: 13,
      lineNumbers: 'on' as const,
      wordWrap: 'off' as const,
      find: { addExtraSpaceOnTop: false },
      hideUnchangedRegions: collapseUnchanged
        ? {
            enabled: true,
            contextLineCount: 3,
            minimumLineCount: 3,
            revealLineCount: 20,
          }
        : { enabled: false },
    }),
    [readOnly, collapseUnchanged]
  )

  return (
    <div className={cn('h-full min-h-0 w-full overflow-hidden', className)} style={{ height }}>
      <MonacoDiffEditor
        original={original}
        modified={modified}
        language={language}
        theme={editorTheme}
        originalModelPath={originalPath}
        modifiedModelPath={modifiedPath}
        // monaco-react disposes original/modified models *before* DiffEditorWidget.dispose(),
        // which throws "TextModel got disposed before DiffEditorWidget model got reset".
        // Keep models (same idea as CodeEditor keepCurrentModel) so the widget can detach first.
        keepCurrentOriginalModel
        keepCurrentModifiedModel
        options={options}
        beforeMount={(monaco) => {
          monaco.editor.defineTheme(DIFF_THEME_LIGHT, {
            base: 'vs',
            inherit: true,
            rules: [],
            colors: {
              'editor.background': '#00000000',
              'minimap.background': '#00000000',
              'editorOverviewRuler.background': '#00000000',
              'scrollbar.shadow': '#00000000',
            },
          })
          monaco.editor.defineTheme(DIFF_THEME_DARK, {
            base: 'vs-dark',
            inherit: true,
            rules: [],
            colors: {
              'editor.background': '#00000000',
              'minimap.background': '#00000000',
              'editorOverviewRuler.background': '#00000000',
              'scrollbar.shadow': '#00000000',
            },
          })
        }}
        onMount={(editor) => {
          editorRef.current = editor
          applyModelValues(editor, original, modified)
          onMountRef.current?.(editor)
        }}
      />
    </div>
  )
}
