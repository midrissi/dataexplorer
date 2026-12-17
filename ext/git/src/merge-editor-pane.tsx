import type { EditorPaneProps } from '@4d/ide-extension-api'
import {
  BinaryFileNotice,
  shouldTreatAsBinary,
  useNativeBridge,
  useWorkbenchStore,
} from '@4d/ide-host'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reportGitError, tryGetGitService } from './git-runtime'
import type { GitMergePayload } from './git-types'
import { MergeEditorToolbar } from './merge-editor-toolbar'
import { MergeResultPane } from './merge-result-pane'
import { MergeSidePane } from './merge-side-pane'
import { useGitT } from './use-git-t'
import { useMergeScrollSync } from './use-merge-scroll-sync'
import { useMergeSession } from './use-merge-session'

function resolveAbsolutePath(repoRelative: string): string | null {
  const root = tryGetGitService()?.getStatus().repoRoot
  if (!root) return null
  const rel = repoRelative.replace(/\\/g, '/').replace(/^\/+/, '')
  return `${root.replace(/\\/g, '/').replace(/\/+$/, '')}/${rel}`
}

export function GitMergeEditorPane({ document, onChange }: EditorPaneProps) {
  const t = useGitT()
  const payload = useMemo(() => {
    try {
      return JSON.parse(document.content) as GitMergePayload
    } catch {
      return null
    }
  }, [document.content])

  const session = useMergeSession(payload)
  const bridge = useNativeBridge()
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const [openAnyway, setOpenAnyway] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [canOpenFile, setCanOpenFile] = useState(false)
  const [incomingEditor, setIncomingEditor] = useState<CodeEditorInstance | null>(null)
  const [currentEditor, setCurrentEditor] = useState<CodeEditorInstance | null>(null)
  const [resultEditor, setResultEditor] = useState<CodeEditorInstance | null>(null)
  const contentRef = useRef(document.content)
  contentRef.current = document.content

  useMergeScrollSync(incomingEditor, currentEditor, resultEditor)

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

  // Refresh conflict sides when the worktree / index changes.
  useEffect(() => {
    if (!payload) return
    const service = tryGetGitService()
    if (!service) return

    let cancelled = false
    const path = payload.path
    const watchDir = absolutePath?.replace(/\/[^/]+$/, '') || null

    const refresh = async () => {
      try {
        const next = await service.getMergePayload(path)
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
  }, [payload?.path, absolutePath, bridge, onChange, payload])

  const complete = useCallback(async () => {
    if (!payload) return
    if (session.remaining > 0) {
      setError(t('ui.mergeCompleteError'))
      return
    }
    const service = tryGetGitService()
    if (!service) return
    setBusy(true)
    try {
      await service.writeWorktree(payload.path, session.result)
      await service.stage([payload.path])
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : t('ui.mergeWriteError')
      setError(message)
      reportGitError(message)
    } finally {
      setBusy(false)
    }
  }, [payload, session.remaining, session.result, t])

  const openFile = useCallback(() => {
    if (!absolutePath || !canOpenFile) return
    void executeCommand('4d.explorer.openFile', absolutePath)
  }, [absolutePath, canOpenFile, executeCommand])

  if (!payload) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
        {t('ui.mergeInvalid')}
      </div>
    )
  }

  const binary =
    !openAnyway &&
    (shouldTreatAsBinary(payload.path, payload.current) ||
      shouldTreatAsBinary(payload.path, payload.incoming) ||
      shouldTreatAsBinary(payload.path, payload.base))

  const statusKey =
    session.status === 'incoming'
      ? 'ui.mergeIncomingAccepted'
      : session.status === 'current'
        ? 'ui.mergeCurrentAccepted'
        : session.status === 'both'
          ? 'ui.mergeBothAccepted'
          : 'ui.mergeNoChangesAccepted'

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <MergeEditorToolbar
        title={payload.title}
        conflictLabel={
          session.conflictCount > 0
            ? t('ui.mergeConflictOf', {
                current: String(session.conflictIndex),
                total: String(session.conflictCount),
              })
            : undefined
        }
        canOpenFile={canOpenFile}
        previousLabel={t('ui.mergePreviousConflict')}
        nextLabel={t('ui.mergeNextConflict')}
        acceptAllCurrentLabel={t('ui.mergeAcceptAllCurrent')}
        acceptAllIncomingLabel={t('ui.mergeAcceptAllIncoming')}
        openFileLabel={t('ui.openFile')}
        navDisabled={session.conflictCount === 0}
        acceptAllDisabled={session.remaining === 0}
        onOpenFile={openFile}
        onPrevious={() => session.goConflict(-1)}
        onNext={() => session.goConflict(1)}
        onAcceptAllCurrent={() => session.acceptAll('current')}
        onAcceptAllIncoming={() => session.acceptAll('incoming')}
      />
      {error ? (
        <p
          className="border-border bg-destructive/10 text-destructive shrink-0 border-b px-3 py-1.5 text-[11px]"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="border-border flex min-h-0 min-w-0 flex-1 basis-0 overflow-hidden border-b">
          {binary ? (
            <BinaryFileNotice onOpenAnyway={() => setOpenAnyway(true)} />
          ) : (
            <>
              <div className="border-border flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-r">
                <MergeSidePane
                  title={t('ui.mergeIncoming')}
                  hash={payload.incomingHash}
                  gitRef={payload.incomingRef ?? payload.incomingLabel}
                  value={payload.incoming}
                  languageId={payload.languageId}
                  path={`git-merge-incoming://${payload.path}`}
                  highlights={session.incomingHighlights}
                  revealLine={session.revealIncoming}
                  revealKey={session.focusEpoch}
                  acceptLabel={t('ui.mergeAcceptIncoming')}
                  ignoreLabel={t('ui.mergeIgnore')}
                  accepted={session.flags?.incoming === true}
                  onAccept={() => session.accept('incoming')}
                  onIgnore={() => session.ignore('incoming')}
                  onEditor={setIncomingEditor}
                />
              </div>
              <MergeSidePane
                title={t('ui.mergeCurrent')}
                hash={payload.currentHash}
                gitRef={payload.currentRef ?? payload.currentLabel}
                value={payload.current}
                languageId={payload.languageId}
                path={`git-merge-current://${payload.path}`}
                highlights={session.currentHighlights}
                revealLine={session.revealCurrent}
                revealKey={session.focusEpoch}
                acceptLabel={t('ui.mergeAcceptCurrent')}
                ignoreLabel={t('ui.mergeIgnore')}
                accepted={session.flags?.current === true}
                onAccept={() => session.accept('current')}
                onIgnore={() => session.ignore('current')}
                onEditor={setCurrentEditor}
              />
            </>
          )}
        </div>

        {binary ? null : (
          <div className="flex min-h-0 min-w-0 flex-1 basis-0 overflow-hidden">
            <MergeResultPane
              title={t('ui.mergeResult')}
              path={payload.path}
              remainingLabel={
                session.remaining === 0
                  ? t('ui.mergeNoConflicts')
                  : session.remaining === 1
                    ? t('ui.mergeConflictRemaining', { count: '1' })
                    : t('ui.mergeConflictsRemaining', { count: String(session.remaining) })
              }
              statusLabel={session.remaining === 0 ? t('ui.mergeNoConflicts') : t(statusKey)}
              value={session.result}
              languageId={payload.languageId}
              modelPath={`git-merge-result://${payload.path}`}
              undoLabel={t('ui.mergeUndo')}
              completeLabel={t('ui.mergeComplete')}
              canUndo={session.canUndo}
              completeDisabled={busy || session.remaining > 0}
              resolved={session.remaining === 0}
              highlights={session.resultHighlights}
              revealLine={session.revealResult}
              revealKey={session.focusEpoch}
              onUndo={session.undo}
              onComplete={() => void complete()}
              onChange={session.setResult}
              onEditor={setResultEditor}
            />
          </div>
        )}
      </div>
    </div>
  )
}
