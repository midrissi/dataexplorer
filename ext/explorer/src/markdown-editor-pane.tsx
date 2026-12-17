import type { EditorPaneProps } from '@4d/ide-extension-api'
import { monacoModelUri } from '@4d/ide-extension-api'
import {
  consumePendingEditorReveal,
  revealEditorPosition,
  setPendingEditorReveal,
  useExtensionTranslation,
  useSyncedEditorViewState,
} from '@4d/ide-host'
import { Button, cn, Markdown } from '@4d/ui'
import { CodeEditor, type CodeEditorInstance } from '@4d/ui/code-editor'
import { Columns2, Eye, Pencil } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react'
import { useMarkdownSplitScrollSync } from './use-markdown-split-scroll-sync'

export type MarkdownViewMode = 'edit' | 'preview' | 'split'

interface MarkdownViewState {
  mode?: MarkdownViewMode
}

function fileName(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  return normalized.slice(normalized.lastIndexOf('/') + 1)
}

function ModeButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string
  pressed: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-7', pressed && 'bg-muted text-foreground')}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

export function MarkdownEditorPane({
  document,
  onChange,
  groupId,
  viewState,
  onViewStateChange,
  history,
}: EditorPaneProps) {
  const t = useExtensionTranslation('4d.explorer')
  const path = document.uri.path
  const toolbarId = useId()
  const saved = viewState as MarkdownViewState | undefined
  const [mode, setMode] = useState<MarkdownViewMode>(() => saved?.mode ?? 'edit')
  const modeRef = useRef(mode)
  modeRef.current = mode
  const [editor, setEditor] = useState<CodeEditorInstance | null>(null)
  const [previewEl, setPreviewEl] = useState<HTMLDivElement | null>(null)

  useSyncedEditorViewState<MarkdownViewState>(history, viewState, (state) => {
    if (state?.mode) setMode(state.mode)
  })

  useMarkdownSplitScrollSync(mode === 'split', editor, previewEl)

  const persistMode = useCallback(
    (next: MarkdownViewMode) => {
      setMode(next)
      modeRef.current = next
      onViewStateChange?.({ mode: next } satisfies MarkdownViewState)
    },
    [onViewStateChange]
  )

  const handleChange = useCallback(
    (value: string) => {
      onViewStateChange?.({ mode: modeRef.current } satisfies MarkdownViewState)
      onChange(value, { coalesce: `md:${path}` })
    },
    [onChange, onViewStateChange, path]
  )

  const handleEditorMount = useCallback(
    (instance: CodeEditorInstance) => {
      setEditor(instance)
      const pending = consumePendingEditorReveal(path)
      if (pending) {
        requestAnimationFrame(() => {
          revealEditorPosition(instance, pending.line, pending.column)
        })
      }
    },
    [path]
  )

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        path: string
        line: number
        column: number
      }
      if (detail.path !== path) return

      // Preview has no Monaco instance — switch to edit and apply after mount.
      if (modeRef.current === 'preview') {
        setPendingEditorReveal(path, detail.line, detail.column)
        persistMode('edit')
        return
      }

      if (editor) {
        revealEditorPosition(editor, detail.line, detail.column)
        return
      }

      setPendingEditorReveal(path, detail.line, detail.column)
    }
    window.addEventListener('ide-reveal-position', handler)
    return () => window.removeEventListener('ide-reveal-position', handler)
  }, [path, editor, persistMode])

  useEffect(() => {
    if (mode === 'preview') setEditor(null)
  }, [mode])

  const cyclePreview = useCallback(() => {
    persistMode(modeRef.current === 'preview' ? 'edit' : 'preview')
  }, [persistMode])

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pane-level shortcut for preview toggle
    <div
      className="bg-background absolute inset-0 flex flex-col"
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'v') {
          event.preventDefault()
          cyclePreview()
        }
      }}
    >
      <div
        className="border-border/60 bg-muted/20 flex shrink-0 items-center gap-1 border-b px-2 py-1"
        role="toolbar"
        aria-label={t('preview.markdownToolbar')}
        id={toolbarId}
      >
        <span className="text-foreground/80 min-w-0 flex-1 truncate px-1 text-[11px] font-medium">
          {fileName(path)}
        </span>
        <div className="border-border/60 bg-background/80 flex shrink-0 items-center gap-0.5 rounded-md border p-0.5">
          <ModeButton
            label={t('preview.markdownEdit')}
            pressed={mode === 'edit'}
            onClick={() => persistMode('edit')}
          >
            <Pencil className="size-3.5" aria-hidden />
          </ModeButton>
          <ModeButton
            label={t('preview.markdownSplit')}
            pressed={mode === 'split'}
            onClick={() => persistMode('split')}
          >
            <Columns2 className="size-3.5" aria-hidden />
          </ModeButton>
          <ModeButton
            label={t('preview.markdownPreview')}
            pressed={mode === 'preview'}
            onClick={() => persistMode('preview')}
          >
            <Eye className="size-3.5" aria-hidden />
          </ModeButton>
        </div>
      </div>

      <div
        className={cn(
          'min-h-0 flex-1',
          mode === 'split' ? 'grid grid-cols-1 md:grid-cols-2' : 'flex flex-col'
        )}
      >
        {(mode === 'edit' || mode === 'split') && (
          <div
            className={cn(
              'relative min-h-0 min-w-0',
              mode === 'split' ? 'border-border/60 border-b md:border-r md:border-b-0' : 'flex-1'
            )}
          >
            <div className="absolute inset-0">
              <CodeEditor
                className="h-full rounded-none border-0"
                language={document.languageId || 'markdown'}
                value={document.content}
                onChange={handleChange}
                onMount={handleEditorMount}
                path={monacoModelUri(document.uri.path, groupId)}
                showLineNumbers
                height="100%"
              />
            </div>
          </div>
        )}
        {(mode === 'preview' || mode === 'split') && (
          <div ref={setPreviewEl} className="min-h-0 min-w-0 flex-1 overflow-auto">
            {document.content.trim() ? (
              <Markdown className="max-w-3xl px-5 py-4 text-sm">{document.content}</Markdown>
            ) : (
              <div className="text-muted-foreground px-5 py-8 text-center text-sm">
                {t('preview.markdownEmpty')}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
