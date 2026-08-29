import type { ViewPaneProps } from '@4d/ide-extension-api'
import { Alert, AlertDescription, ScrollArea, useConfirm } from '@4d/ui'
import { useEffect, useState } from 'react'
import { getGitService, reportGitError } from './git-runtime'
import type { GitStatusSnapshot } from './git-types'
import {
  ScmBranchHeader,
  ScmBranchPicker,
  ScmCreateBranchRow,
} from './scm-branch-chrome'
import { ScmChangeRow } from './scm-change-row'
import { ScmChangeSection, ScmSectionAction } from './scm-change-section'
import { ScmCommitBox } from './scm-commit-box'
import { ScmCleanState, ScmNoRepoState } from './scm-empty-state'

export function GitScmView(_props: ViewPaneProps) {
  const service = getGitService()
  const [status, setStatus] = useState<GitStatusSnapshot>(() => service.getStatus())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [branchName, setBranchName] = useState('')
  const [showBranchCreate, setShowBranchCreate] = useState(false)
  const [branches, setBranches] = useState<Awaited<ReturnType<typeof service.listBranches>>>([])
  const [showBranches, setShowBranches] = useState(false)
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
      title: 'Discard changes?',
      description: `Discard local changes to “${path}”? This cannot be undone.`,
      confirmText: 'Discard',
      variant: 'destructive',
    })
    if (!ok) return
    await run(() => service.discard([path]))
  }

  const loadBranches = async () => {
    if (showBranches) {
      setShowBranches(false)
      return
    }
    const list = await service.listBranches()
    setBranches(list)
    setShowBranches(true)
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

  const branchLabel = status.detached ? 'Detached HEAD' : (status.branch ?? 'Git')

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConfirmDialog />

      <ScmBranchHeader
        branchLabel={branchLabel}
        ahead={status.ahead}
        behind={status.behind}
        busy={busy}
        onRefresh={() => void run(() => service.refresh().then(() => undefined))}
        onToggleBranches={() => void loadBranches()}
        onFetch={() => void run(() => service.fetch())}
        onPull={() => void run(() => service.pull())}
        onPush={() => void run(() => service.push())}
        onSync={() => void run(() => service.sync())}
        onStash={() => void run(() => service.stashPush())}
        onPopStash={() => void run(() => service.stashPop(0))}
        onCreateBranch={() => setShowBranchCreate(true)}
        onShowHistory={() => void window.dispatchEvent(new CustomEvent('ide-git-show-history'))}
      />

      {showBranches ? (
        <ScmBranchPicker
          branches={branches}
          busy={busy}
          onClose={() => setShowBranches(false)}
          onCheckout={(name) =>
            void run(async () => {
              await service.checkout(name)
              setShowBranches(false)
            })
          }
        />
      ) : null}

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

          <ScmChangeSection title="Merge Changes" count={status.conflicts.length} tone="danger">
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
            title="Staged Changes"
            count={status.staged.length}
            tone="success"
            actions={
              status.staged.length > 0 ? (
                <ScmSectionAction onClick={() => void run(() => service.unstageAll())}>
                  Unstage All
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
            title="Changes"
            count={status.changes.length}
            actions={
              status.changes.length > 0 ? (
                <ScmSectionAction onClick={() => void run(() => service.stageAll())}>
                  Stage All
                </ScmSectionAction>
              ) : null
            }
          >
            {status.changes.map((change) => (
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

          <ScmChangeSection title="Untracked" count={status.untracked.length} tone="success">
            {status.untracked.map((change) => (
              <ScmChangeRow
                key={`u-${change.path}`}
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
