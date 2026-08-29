import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '@4d/ide-host'
import { Alert, AlertDescription, Button, ScrollArea, useConfirm } from '@4d/ui'
import { useEffect, useState } from 'react'
import { reportGitError, tryGetGitService } from './git-runtime'
import type { GitService } from './git-service'
import type { GitStatusSnapshot } from './git-types'
import { ScmBranchHeader, ScmCreateBranchRow } from './scm-branch-chrome'
import { ScmChangeRow } from './scm-change-row'
import { ScmChangeSection, ScmSectionAction } from './scm-change-section'
import { ScmCommitBox } from './scm-commit-box'
import { ScmCleanState, ScmNoRepoState } from './scm-empty-state'
import { useGitT } from './use-git-t'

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
  const [branchName, setBranchName] = useState('')
  const [showBranchCreate, setShowBranchCreate] = useState(false)
  const { confirm, ConfirmDialog } = useConfirm()

  useEffect(() => {
    return service.subscribe(() => setStatus(service.getStatus()))
  }, [service])

  useEffect(() => {
    void service.refresh()
  }, [service])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      reportGitError(msg)
    } finally {
      setBusy(false)
    }
  }

  const openDiff = (path: string, kind: 'working' | 'staged') => {
    void window.dispatchEvent(new CustomEvent('ide-git-open-diff', { detail: { path, kind } }))
  }

  const discard = async (path: string) => {
    const ok = await confirm({
      title: t('ui.discardTitle'),
      description: t('ui.discardDescription', { path }),
      confirmText: t('ui.discard'),
      variant: 'destructive',
    })
    if (!ok) return
    await run(() => service.discard([path]))
  }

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
  const workingChanges = [...status.changes, ...status.untracked]

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConfirmDialog />

      <ScmBranchHeader
        branchLabel={branchLabel}
        ahead={status.ahead}
        behind={status.behind}
        busy={busy}
        onRefresh={() => void run(() => service.refresh().then(() => undefined))}
        onToggleBranches={() => {
          void useWorkbenchStore.getState().executeCommand('4d.git.checkout')
        }}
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
        onMessageChange={setMessage}
        stagedCount={status.staged.length}
        busy={busy}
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

          <ScmChangeSection
            title={t('ui.mergeChanges')}
            count={status.conflicts.length}
            tone="danger"
          >
            {status.conflicts.map((change) => (
              <ScmChangeRow
                key={`c-${change.path}`}
                change={change}
                staged={false}
                onOpen={() => openDiff(change.path, 'working')}
                onStage={() => void run(() => service.stage([change.path]))}
                onUnstage={() => void run(() => service.unstage([change.path]))}
                onDiscard={() => void discard(change.path)}
              />
            ))}
          </ScmChangeSection>

          <ScmChangeSection
            title={t('ui.stagedChanges')}
            count={status.staged.length}
            tone="success"
            actions={
              status.staged.length > 0 ? (
                <ScmSectionAction onClick={() => void run(() => service.unstageAll())}>
                  {t('ui.unstageAll')}
                </ScmSectionAction>
              ) : null
            }
          >
            {status.staged.map((change) => (
              <ScmChangeRow
                key={`s-${change.path}`}
                change={change}
                staged
                onOpen={() => openDiff(change.path, 'staged')}
                onStage={() => undefined}
                onUnstage={() => void run(() => service.unstage([change.path]))}
                onDiscard={() => void discard(change.path)}
              />
            ))}
          </ScmChangeSection>

          <ScmChangeSection
            title={t('ui.changes')}
            count={workingChanges.length}
            actions={
              workingChanges.length > 0 ? (
                <ScmSectionAction onClick={() => void run(() => service.stageAll())}>
                  {t('ui.stageAll')}
                </ScmSectionAction>
              ) : null
            }
          >
            {workingChanges.map((change) => (
              <ScmChangeRow
                key={`w-${change.path}`}
                change={change}
                staged={false}
                onOpen={() => openDiff(change.path, 'working')}
                onStage={() => void run(() => service.stage([change.path]))}
                onUnstage={() => undefined}
                onDiscard={() => void discard(change.path)}
              />
            ))}
          </ScmChangeSection>

          {!status.dirty && !status.error ? <ScmCleanState /> : null}
        </div>
      </ScrollArea>
    </div>
  )
}
