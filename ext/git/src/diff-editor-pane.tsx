import type { EditorPaneProps } from '@4d/ide-extension-api'
import {
  BinaryFileNotice,
  isBinaryPreviewPath,
  shouldTreatAsBinary,
  useNativeBridge,
  useWorkbenchStore,
} from '@4d/ide-host'
import { CodeDiffEditor, type CodeDiffEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DiffEditorToolbar } from './diff-editor-toolbar'
import { DiffMediaViewer } from './diff-media-viewer'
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

export function GitDiffEditorPane({ document, onChange }: EditorPaneProps) {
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
  const contentRef = useRef(document.content)
  contentRef.current = document.content

  const absolutePath = payload ? resolveAbsolutePath(payload.path) : null
  const mediaPreview = payload ? isBinaryPreviewPath(payload.path) : false
  const diffPath = payload?.path
  const diffKind = payload?.kind
  const diffCommitHash = payload?.commitHash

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

  // Keep diff payload in sync when the worktree / index changes.
  useEffect(() => {
    if (!diffPath || !diffKind || diffKind === 'commit') return
    const service = tryGetGitService()
    if (!service) return

    let cancelled = false
    const kind = diffKind === 'conflict' ? 'conflict' : diffKind
    const watchDir = absolutePath?.replace(/\/[^/]+$/, '') || null

    const refresh = async () => {
      try {
        const next = await service.getDiffPayload(diffPath, kind, diffCommitHash)
        if (cancelled) return
        const serialized = JSON.stringify(next)
        if (serialized !== contentRef.current) onChange(serialized)
      } catch {
        /* ignore transient git errors while refreshing */
      }
    }

    const unsub = service.subscribe(() => {
      void refresh()
    })

    // Untracked files stay `??` so git status may not notify; watch the parent dir.
    const unwatch =
      watchDir && bridge?.watch
        ? bridge.watch(watchDir, (event) => {
            if (!absolutePath) return
            const changed = event.path.replace(/\\/g, '/')
            if (changed === absolutePath || changed.startsWith(`${absolutePath}/`)) {
              void refresh()
            }
          })
        : undefined

    return () => {
      cancelled = true
      unsub()
      unwatch?.()
    }
  }, [diffPath, diffKind, diffCommitHash, absolutePath, bridge, onChange])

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
    !mediaPreview &&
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
        mediaMode={mediaPreview}
        onOpenFile={openFile}
        onPreviousChange={() => goToChange('previous')}
        onNextChange={() => goToChange('next')}
        onToggleCollapse={() => setHideUnchanged((value) => !value)}
      />
      <div className="min-h-0 flex-1">
        {mediaPreview ? (
          <DiffMediaViewer
            path={payload.path}
            kind={payload.kind}
            commitHash={payload.commitHash}
            originalLabel={payload.originalLabel}
            modifiedLabel={payload.modifiedLabel}
          />
        ) : binary ? (
          <BinaryFileNotice onOpenAnyway={() => setOpenAnyway(true)} />
        ) : (
          <CodeDiffEditor
            key={`${payload.kind}:${payload.path}:${payload.original.length}:${payload.modified.length}`}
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
