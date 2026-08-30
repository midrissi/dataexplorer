import type { EditorPaneProps } from '@4d/ide-extension-api'
import {
  BinaryFileNotice,
  shouldTreatAsBinary,
  useNativeBridge,
  useWorkbenchStore,
} from '@4d/ide-host'
import { CodeDiffEditor, type CodeDiffEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DiffEditorToolbar } from './diff-editor-toolbar'
import { tryGetGitService } from './git-runtime'
import type { GitDiffPayload } from './git-types'

export type DiffMeta = GitDiffPayload

function resolveAbsolutePath(repoRelative: string): string | null {
  const root = tryGetGitService()?.getStatus().repoRoot
  if (!root) return null
  const rel = repoRelative.replace(/\\/g, '/').replace(/^\/+/, '')
  return `${root.replace(/\\/g, '/').replace(/\/+$/, '')}/${rel}`
}

/** Monaco model URIs must be unique per diff kind or staged/working share one model. */
function diffModelPaths(payload: DiffMeta): { originalPath: string; modifiedPath: string } {
  const kind = payload.kind ?? 'working'
  const scope = kind === 'commit' && payload.commitHash ? `commit/${payload.commitHash}` : kind
  const file = payload.path.replace(/\\/g, '/')
  return {
    originalPath: `git-diff://original/${scope}/${file}`,
    modifiedPath: `git-diff://modified/${scope}/${file}`,
  }
}

export function GitDiffEditorPane({ document }: EditorPaneProps) {
  const payload = useMemo(() => {
    try {
      return JSON.parse(document.content) as DiffMeta
    } catch {
      return null
    }
  }, [document.content])

  const bridge = useNativeBridge()
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const [openAnyway, setOpenAnyway] = useState(false)
  const [hideUnchanged, setHideUnchanged] = useState(true)
  const [canOpenFile, setCanOpenFile] = useState(false)
  const diffRef = useRef<CodeDiffEditorInstance | null>(null)

  const absolutePath = payload ? resolveAbsolutePath(payload.path) : null

  useEffect(() => {
    let cancelled = false
    if (!absolutePath || !bridge) {
      setCanOpenFile(false)
      return
    }
    void bridge.exists(absolutePath).then((exists) => {
      if (!cancelled) setCanOpenFile(exists)
    })
    return () => {
      cancelled = true
    }
  }, [absolutePath, bridge])

  const onMount = useCallback((editor: CodeDiffEditorInstance) => {
    diffRef.current = editor
  }, [])

  const goToChange = useCallback((direction: 'next' | 'previous') => {
    diffRef.current?.goToDiff(direction)
  }, [])

  const openFile = useCallback(() => {
    if (!absolutePath || !canOpenFile) return
    void executeCommand('4d.explorer.openFile', absolutePath)
  }, [absolutePath, canOpenFile, executeCommand])

  if (!payload) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        Invalid git diff document
      </div>
    )
  }

  const binary =
    !openAnyway &&
    (shouldTreatAsBinary(payload.path, payload.original) ||
      shouldTreatAsBinary(payload.path, payload.modified))

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DiffEditorToolbar
        title={payload.title}
        subtitle={`${payload.originalLabel} → ${payload.modifiedLabel}`}
        canOpenFile={canOpenFile}
        hideUnchanged={hideUnchanged}
        onOpenFile={openFile}
        onPreviousChange={() => goToChange('previous')}
        onNextChange={() => goToChange('next')}
        onToggleCollapse={() => setHideUnchanged((value) => !value)}
      />
      <div className="min-h-0 flex-1">
        {binary ? (
          <BinaryFileNotice onOpenAnyway={() => setOpenAnyway(true)} />
        ) : (
          <CodeDiffEditor
            original={payload.original}
            modified={payload.modified}
            language={payload.languageId}
            {...diffModelPaths(payload)}
            readOnly
            height="100%"
            hideUnchangedRegions={hideUnchanged}
            onMount={onMount}
          />
        )}
      </div>
    </div>
  )
}
