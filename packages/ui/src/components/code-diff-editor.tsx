import { loader, DiffEditor as MonacoDiffEditor } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { useEffect, useRef, useState } from 'react'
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
  const [editorTheme, setEditorTheme] = useState<'vs' | 'vs-dark'>('vs')
  const editorRef = useRef<CodeDiffEditorInstance | null>(null)
  const onMountRef = useRef(onMount)
  onMountRef.current = onMount

  useEffect(() => {
    if (themeProp) {
      setEditorTheme(themeProp === 'dark' ? 'vs-dark' : 'vs')
      return
    }
    const sync = () => {
      setEditorTheme(document.documentElement.classList.contains('dark') ? 'vs-dark' : 'vs')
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
      hideUnchangedRegions: hideUnchangedRegions
        ? {
            enabled: true,
            contextLineCount: 3,
            minimumLineCount: 3,
            revealLineCount: 20,
          }
        : { enabled: false },
    })
  }, [hideUnchangedRegions])

  return (
    <div className={cn('h-full min-h-0 w-full overflow-hidden', className)} style={{ height }}>
      <MonacoDiffEditor
        original={original}
        modified={modified}
        language={language}
        theme={editorTheme}
        originalModelPath={originalPath}
        modifiedModelPath={modifiedPath}
        options={{
          readOnly,
          renderSideBySide: true,
          automaticLayout: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: 'on',
          wordWrap: 'off',
          find: { addExtraSpaceOnTop: false },
          hideUnchangedRegions: hideUnchangedRegions
            ? {
                enabled: true,
                contextLineCount: 3,
                minimumLineCount: 3,
                revealLineCount: 20,
              }
            : { enabled: false },
        }}
        onMount={(editor) => {
          editorRef.current = editor
          onMountRef.current?.(editor)
        }}
      />
    </div>
  )
}
