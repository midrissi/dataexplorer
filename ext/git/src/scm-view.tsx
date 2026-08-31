import type { ViewPaneProps } from '@4d/ide-extension-api'
import { configurationStore, scmCommitMessageRegistry, useWorkbenchStore } from '@4d/ide-host'
import { Alert, AlertDescription, Button, ScrollArea, useConfirm } from '@4d/ui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reportGitError, tryGetGitService } from './git-runtime'
import type { GitService } from './git-service'
import type { GitChange, GitStatusSnapshot } from './git-types'
import { EXT_ID } from './manifest'
import { ScmBranchHeader, ScmCreateBranchRow } from './scm-branch-chrome'
import { ScmChangeBlock, ScmSectionAction } from './scm-change-block'
import { type ScmViewMode, scmListHasCollapsedFolders } from './scm-change-list'
import { ScmCommitBox } from './scm-commit-box'
import { ScmCleanState, ScmNoRepoState } from './scm-empty-state'
import { ScmPullBanner } from './scm-pull-banner'
import {
  buildScmTree,
  collectScmTreeDirPaths,
  type ScmTreeExpandState,
  scmGlobalTreeExpandState,
} from './scm-tree'
import { loadScmCollapsedDirs, saveScmCollapsedDirs } from './scm-view-state'
import { useGitT } from './use-git-t'

const VIEW_MODE_KEY = `${EXT_ID}.scmViewAsTree`
const TREE_SECTIONS = ['conflicts', 'staged', 'working'] as const

function readViewMode(): ScmViewMode {
  return configurationStore.get<boolean>(VIEW_MODE_KEY) === true ? 'tree' : 'list'
}

function loadCollapsedMap(): Record<string, Set<string>> {
  const map: Record<string, Set<string>> = {}
  for (const id of TREE_SECTIONS) map[id] = loadScmCollapsedDirs(id)
  return map
}

function sectionDirPaths(changes: readonly GitChange[]): string[] {
  if (changes.length === 0) return []
  return collectScmTreeDirPaths(buildScmTree(changes))
}

export function GitScmView(_props: ViewPaneProps) {
  const t = useGitT()
  const service = tryGetGitService()
  if (!service) {
    return (
      <div className="flex h-full flex-col items-start justify-center gap-2 p-4" role="status">
        <p className="text-[11px] text-muted-foreground">{t('ui.starting')}</p>
        <p className="text-[10px] text-muted-foreground/80">{t('ui.startingHint')}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-[11px]"
          onClick={() => void useWorkbenchStore.getState().executeCommand('workbench.reload')}
        >
          {t('ui.reload')}
        </Button>
      </div>
    )
  }
  return <GitScmViewBody service={service} />
}

function GitScmViewBody({ service }: { service: GitService }) {
  const t = useGitT()
  const [status, setStatus] = useState<GitStatusSnapshot>(() => service.getStatus())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [branchName, setBranchName] = useState('')
  const [showBranchCreate, setShowBranchCreate] = useState(false)
  const [showAllFiles, setShowAllFiles] = useState(false)
  const [viewMode, setViewMode] = useState<ScmViewMode>(readViewMode)
  const [collapsedBySection, setCollapsedBySection] = useState(loadCollapsedMap)
  const { confirm, ConfirmDialog } = useConfirm()
  const discardAllRef = useRef<() => Promise<void>>(async () => undefined)

  useEffect(() => {
    return service.subscribe(() => setStatus(service.getStatus()))
  }, [service])

  /** Fetch remote refs so behind/ahead counts stay accurate. */
  const checkRemote = useCallback(async () => {
    try {
      await service.fetch({ quiet: true })
    } catch {
      await service.refresh()
    }
  }, [service])

  useEffect(() => {
    void checkRemote()
  }, [checkRemote])

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === VIEW_MODE_KEY) setViewMode(readViewMode())
    })
  }, [])

  useEffect(() => {
    const onDiscardAll = () => {
      void discardAllRef.current()
    }
    window.addEventListener('ide-git-discard-all', onDiscardAll)
    return () => window.removeEventListener('ide-git-discard-all', onDiscardAll)
  }, [])

  const setSectionCollapsed = useCallback((sectionId: string, next: Set<string>) => {
    setCollapsedBySection((prev) => ({ ...prev, [sectionId]: next }))
    saveScmCollapsedDirs(sectionId, next)
  }, [])

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      reportGitError(msg)
    } finally {
      setBusy(false)
    }
  }, [])

  const openDiff = (path: string, kind: 'working' | 'staged') => {
    void window.dispatchEvent(new CustomEvent('ide-git-open-diff', { detail: { path, kind } }))
  }

  const discard = async (paths: string[]) => {
    const ok = await confirm({
      title: t('ui.discardTitle'),
      description:
        paths.length === 1
          ? t('ui.discardDescription', { path: paths[0] ?? '' })
          : t('ui.discardSelectedDescription', { count: String(paths.length) }),
      confirmText: t('ui.discard'),
      variant: 'destructive',
    })
    if (!ok) return
    await run(() => service.discard(paths))
  }

  const toggleViewMode = () => {
    const next: ScmViewMode = viewMode === 'tree' ? 'list' : 'tree'
    setViewMode(next)
    void configurationStore.update(VIEW_MODE_KEY, next === 'tree')
  }

  const workingChanges = useMemo(
    () => [...status.changes, ...status.untracked],
    [status.changes, status.untracked]
  )

  const discardAll = useCallback(async () => {
    const paths = workingChanges.map((change) => change.path)
    if (paths.length === 0) return
    const ok = await confirm({
      title: t('ui.discardAllTitle'),
      description: t('ui.discardAllDescription', { count: String(paths.length) }),
      confirmText: t('ui.discardAll'),
      variant: 'destructive',
    })
    if (!ok) return
    await run(() => service.discard(paths))
  }, [workingChanges, confirm, t, service, run])

  discardAllRef.current = discardAll

  const hasCollapsedFolders = useMemo(
    () => viewMode === 'list' && scmListHasCollapsedFolders(workingChanges, showAllFiles),
    [workingChanges, showAllFiles, viewMode]
  )

  const treeSections = useMemo(
    () => [
      {
        id: 'conflicts' as const,
        changes: status.conflicts,
        dirPaths: sectionDirPaths(status.conflicts),
      },
      {
        id: 'staged' as const,
        changes: status.staged,
        dirPaths: sectionDirPaths(status.staged),
      },
      {
        id: 'working' as const,
        changes: workingChanges,
        dirPaths: sectionDirPaths(workingChanges),
      },
    ],
    [status.conflicts, status.staged, workingChanges]
  )

  const treeExpandState: ScmTreeExpandState | null = useMemo(() => {
    if (viewMode !== 'tree') return null
    const sections = treeSections.map((section) => ({
      dirPaths: section.dirPaths,
      collapsedDirs: collapsedBySection[section.id] ?? new Set<string>(),
    }))
    const totalDirs = sections.reduce((sum, s) => sum + s.dirPaths.length, 0)
    if (totalDirs === 0) return null
    return scmGlobalTreeExpandState(sections)
  }, [viewMode, treeSections, collapsedBySection])

  const toggleTreeExpand = useCallback(() => {
    if (treeExpandState == null) return
    if (treeExpandState === 'collapsed') {
      for (const section of treeSections) {
        setSectionCollapsed(section.id, new Set())
      }
      return
    }
    for (const section of treeSections) {
      setSectionCollapsed(section.id, new Set(section.dirPaths))
    }
  }, [treeExpandState, treeSections, setSectionCollapsed])

  if (status.error && !status.repoRoot) {
    return (
      <div className="h-full">
        <ConfirmDialog />
        <ScmNoRepoState
          error={status.error}
          busy={busy}
          onInit={() =>
            void run(async () => {
              await window.dispatchEvent(new CustomEvent('ide-git-init'))
            })
          }
        />
      </div>
    )
  }

  const branchLabel = status.detached ? t('ui.detachedHead') : (status.branch ?? 'Git')
  const viewAsTree = viewMode === 'tree'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConfirmDialog />

      <ScmBranchHeader
        branchLabel={branchLabel}
        ahead={status.ahead}
        behind={status.behind}
        busy={busy}
        viewAsTree={viewAsTree}
        treeExpandState={treeExpandState}
        onRefresh={() => void run(() => checkRemote())}
        onToggleBranches={() => {
          void useWorkbenchStore.getState().executeCommand('4d.git.checkout')
        }}
        onToggleViewMode={toggleViewMode}
        onToggleTreeExpand={toggleTreeExpand}
        onFetch={() => void run(() => service.fetch())}
        onPull={() => void run(() => service.pull())}
        onPush={() => void run(() => service.push())}
        onSync={() => void run(() => service.sync())}
        onStash={() => void run(() => service.stashPush())}
        onPopStash={() => void run(() => service.stashPop(0))}
        onCreateBranch={() => setShowBranchCreate(true)}
        onShowHistory={() => void window.dispatchEvent(new CustomEvent('ide-git-show-history'))}
      />

      {showBranchCreate ? (
        <ScmCreateBranchRow
          value={branchName}
          busy={busy}
          onChange={setBranchName}
          onCancel={() => {
            setShowBranchCreate(false)
            setBranchName('')
          }}
          onCreate={() =>
            void run(async () => {
              await service.createBranch(branchName.trim())
              setBranchName('')
              setShowBranchCreate(false)
            })
          }
        />
      ) : null}

      <ScmCommitBox
        message={message}
        onMessageChange={(value) => {
          setGenerateError(null)
          setMessage(value)
        }}
        stagedCount={status.staged.length}
        busy={busy}
        generating={generating}
        generateError={generateError}
        onGenerate={(providerId) => {
          void (async () => {
            setGenerateError(null)
            if (status.staged.length === 0) {
              setGenerateError(t('ui.generateEmpty'))
              return
            }
            const entry = scmCommitMessageRegistry
              .list()
              .find((item) => item.id === providerId)
            if (!entry) {
              setGenerateError(t('ui.generateError'))
              return
            }
            setGenerating(true)
            try {
              const stagedDiff = await service.getStagedDiff()
              const next = await entry.provider.provideCommitMessage({
                staged: status.staged.map((change) => ({
                  path: change.path,
                  status: change.status,
                })),
                stagedDiff,
                currentMessage: message,
              })
              if (next?.trim()) setMessage(next.trim())
              else setGenerateError(t('ui.generateError'))
            } catch (error) {
              setGenerateError(error instanceof Error ? error.message : t('ui.generateError'))
            } finally {
              setGenerating(false)
            }
          })()
        }}
        onCommit={() =>
          void run(async () => {
            await service.commit(message.trim())
            setMessage('')
          })
        }
        onAmend={() =>
          void run(async () => {
            await service.commit(message.trim(), { amend: true })
            setMessage('')
          })
        }
      />

      <ScrollArea className="min-h-0 flex-1">
        <div className="p-2">
          {status.error ? (
            <Alert variant="destructive" className="mb-3 py-2">
              <AlertDescription className="text-[11px]">{status.error}</AlertDescription>
            </Alert>
          ) : null}

          <ScmPullBanner
            behind={status.behind}
            upstream={status.upstream}
            busy={busy}
            onPull={() => void run(() => service.pull())}
          />

          <ScmChangeBlock
            sectionId="conflicts"
            title={t('ui.mergeChanges')}
            count={status.conflicts.length}
            tone="danger"
            changes={status.conflicts}
            staged={false}
            viewMode={viewMode}
            collapsedDirs={collapsedBySection.conflicts}
            onCollapsedDirsChange={(next) => setSectionCollapsed('conflicts', next)}
            onOpen={(path) => openDiff(path, 'working')}
            onStage={(paths) => void run(() => service.stage(paths))}
            onUnstage={(paths) => void run(() => service.unstage(paths))}
            onDiscard={(paths) => void discard(paths)}
          />

          <ScmChangeBlock
            sectionId="staged"
            title={t('ui.stagedChanges')}
            count={status.staged.length}
            tone="success"
            changes={status.staged}
            staged
            viewMode={viewMode}
            collapsedDirs={collapsedBySection.staged}
            onCollapsedDirsChange={(next) => setSectionCollapsed('staged', next)}
            trailingActions={
              status.staged.length > 0 ? (
                <ScmSectionAction onClick={() => void run(() => service.unstageAll())}>
                  {t('ui.unstageAll')}
                </ScmSectionAction>
              ) : null
            }
            onOpen={(path) => openDiff(path, 'staged')}
            onStage={() => undefined}
            onUnstage={(paths) => void run(() => service.unstage(paths))}
            onDiscard={(paths) => void discard(paths)}
          />

          <ScmChangeBlock
            sectionId="working"
            title={t('ui.changes')}
            count={workingChanges.length}
            changes={workingChanges}
            staged={false}
            viewMode={viewMode}
            expandAllUntracked={showAllFiles}
            collapsedDirs={collapsedBySection.working}
            onCollapsedDirsChange={(next) => setSectionCollapsed('working', next)}
            trailingActions={
              <>
                {hasCollapsedFolders || showAllFiles ? (
                  <ScmSectionAction onClick={() => setShowAllFiles((value) => !value)}>
                    {showAllFiles ? t('ui.collapseFolders') : t('ui.showAllFiles')}
                  </ScmSectionAction>
                ) : null}
                {workingChanges.length > 0 ? (
                  <>
                    <ScmSectionAction onClick={() => void discardAll()}>
                      {t('ui.discardAll')}
                    </ScmSectionAction>
                    <ScmSectionAction onClick={() => void run(() => service.stageAll())}>
                      {t('ui.stageAll')}
                    </ScmSectionAction>
                  </>
                ) : null}
              </>
            }
            onOpen={(path) => openDiff(path, 'working')}
            onStage={(paths) => void run(() => service.stage(paths))}
            onUnstage={() => undefined}
            onDiscard={(paths) => void discard(paths)}
          />

          {!status.dirty && !status.error ? <ScmCleanState /> : null}
        </div>
      </ScrollArea>
    </div>
  )
}
