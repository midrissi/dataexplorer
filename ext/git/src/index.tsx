import { type ExtensionContext, toDisposable, uriToPath } from '@4d/ide-extension-api'
import { configurationStore, translateExtensionMessage, useWorkbenchStore } from '@4d/ide-host'
import { GitBlameInlineAddon } from './blame-inline-addon'
import { GitConflictInlineAddon } from './conflict-inline-addon'
import { GitDiffEditorPane } from './diff-editor-pane'
import { createGitFileDecorationProvider } from './git-file-decorations'
import {
  disposeGitService,
  getAutofetchMs,
  getGitPath,
  getGitService,
  initGitService,
  reportGitError,
  setGitErrorHandler,
} from './git-runtime'
import { GitHistoryPanel } from './history-panel'
import { HISTORY_REVEAL_EVENT, type HistorySubTab, revealCommitInHistory } from './history-reveal'
import {
  BRANCHES_PALETTE_MODE_ID,
  DIFF_EDITOR_ID,
  EXT_ID,
  HISTORY_PANEL_ID,
  MERGE_EDITOR_ID,
  STATUS_BRANCH_ID,
  STATUS_SYNC_ID,
} from './manifest'
import { GitMergeEditorPane } from './merge-editor-pane'
import { openGitDiff } from './open-diff'
import { openGitFileAtCommit } from './open-file-at-commit'
import { openGitMerge } from './open-merge'
import { GitScmView } from './scm-view'

export { contributes } from './manifest'

function updateStatusBar(ctx: ExtensionContext) {
  const status = getGitService().getStatus()
  if (!status.repoRoot) {
    ctx.window.setStatusBarItem(STATUS_BRANCH_ID, '')
    ctx.window.setStatusBarItem(STATUS_SYNC_ID, '')
    ctx.window.setViewBadge(EXT_ID, null)
    return
  }
  const branch = status.detached ? 'detached' : (status.branch ?? 'git')
  const dirty = status.dirty ? '*' : ''
  ctx.window.setStatusBarItem(STATUS_BRANCH_ID, `${branch}${dirty}`, {
    tooltip: status.upstream ? `${branch} ↔ ${status.upstream}` : 'Git: click to checkout a branch',
    command: '4d.git.checkout',
    // Dirty working tree is normal SCM state — not a warning/error.
    severity: status.conflicts.length ? 'error' : 'default',
  })

  if (status.ahead > 0 || status.behind > 0) {
    const syncLabel = `↓${status.behind}↑${status.ahead}`
    const parts: string[] = []
    if (status.behind > 0) parts.push(`${status.behind} to pull`)
    if (status.ahead > 0) parts.push(`${status.ahead} to push`)
    ctx.window.setStatusBarItem(STATUS_SYNC_ID, syncLabel, {
      tooltip: status.upstream
        ? `Sync with ${status.upstream} (${parts.join(', ')})`
        : `Sync (${parts.join(', ')})`,
      command: '4d.git.sync',
      severity: status.behind > 0 ? 'warning' : 'info',
    })
  } else {
    ctx.window.setStatusBarItem(STATUS_SYNC_ID, '')
  }

  const changedPaths = new Set<string>()
  for (const change of [
    ...status.staged,
    ...status.changes,
    ...status.untracked,
    ...status.conflicts,
  ]) {
    changedPaths.add(change.path)
  }
  const changedCount = changedPaths.size
  if (changedCount > 0) {
    ctx.window.setViewBadge(EXT_ID, {
      value: changedCount,
      tooltip: ctx.i18n.t('ui.changedFilesTooltip', { count: String(changedCount) }),
      severity: status.conflicts.length > 0 ? 'error' : 'default',
    })
  } else {
    ctx.window.setViewBadge(EXT_ID, null)
  }
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  const { ConfigurationForm } = await import('@4d/ide-host')
  const service = initGitService(ctx)
  setGitErrorHandler((message) => ctx.window.showErrorMessage(message))

  ctx.settings.registerSection(EXT_ID, ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} title="settings.section.4d.git" />
  ))

  ctx.window.registerViewProvider('sidebar', EXT_ID, GitScmView)
  ctx.window.registerViewProvider('panel', HISTORY_PANEL_ID, GitHistoryPanel)
  ctx.window.registerEditorProvider(DIFF_EDITOR_ID, GitDiffEditorPane)
  ctx.window.registerEditorProvider(MERGE_EDITOR_ID, GitMergeEditorPane)
  useWorkbenchStore.getState().registerTextEditorAddon('4d.git.conflicts', GitConflictInlineAddon)
  useWorkbenchStore.getState().registerTextEditorAddon('4d.git.blame', GitBlameInlineAddon)
  ctx.subscriptions.push(
    toDisposable(() => {
      const store = useWorkbenchStore.getState()
      store.unregisterTextEditorAddon('4d.git.conflicts')
      store.unregisterTextEditorAddon('4d.git.blame')
    })
  )

  ctx.subscriptions.push(
    ctx.window.registerFileDecorationProvider(
      createGitFileDecorationProvider(
        service,
        () => ctx.project.getInfo()?.rootPath ?? ctx.project.getInfo()?.projectDir ?? null
      )
    )
  )

  const refreshAll = async () => {
    await service.refresh()
    updateStatusBar(ctx)
  }

  ctx.subscriptions.push(
    toDisposable(() => disposeGitService()),
    toDisposable(service.subscribe(() => updateStatusBar(ctx))),
    ctx.workspace.onDidOpenProject(() => {
      void refreshAll()
      service.startAutofetch()
    }),
    ctx.workspace.onDidCloseProject(() => {
      service.stopAutofetch()
      ctx.window.setStatusBarItem(STATUS_BRANCH_ID, '')
      ctx.window.setStatusBarItem(STATUS_SYNC_ID, '')
      ctx.window.setViewBadge(EXT_ID, null)
    }),
    toDisposable(() => ctx.window.setViewBadge(EXT_ID, null)),
    ctx.configuration.onDidChangeConfiguration((event) => {
      if (event.key === `${EXT_ID}.autofetchSeconds`) {
        service.startAutofetch()
      }
      if (event.key === `${EXT_ID}.path`) {
        void refreshAll()
      }
    })
  )

  const onOpenDiff = (event: Event) => {
    const detail = (event as CustomEvent).detail as {
      path: string
      kind: 'working' | 'staged' | 'commit'
      commitHash?: string
    }
    void openGitDiff(ctx, service, detail.path, detail.kind, detail.commitHash).catch((error) =>
      reportGitError(error instanceof Error ? error.message : String(error))
    )
  }
  const onOpenFileAtCommit = (event: Event) => {
    const detail = (event as CustomEvent).detail as {
      path?: string
      commitHash?: string
    }
    if (!detail?.path || !detail.commitHash) return
    void openGitFileAtCommit(ctx, service, detail.path, detail.commitHash).catch((error) =>
      reportGitError(error instanceof Error ? error.message : String(error))
    )
  }
  const onShowHistory = () => {
    ctx.window.showPanel(HISTORY_PANEL_ID)
  }
  const onRevealCommit = () => {
    ctx.window.showPanel(HISTORY_PANEL_ID)
  }
  const onInit = () => {
    void (async () => {
      const project = ctx.project.getInfo()
      if (!project) {
        ctx.window.showErrorMessage('Open a project first')
        return
      }
      try {
        await ctx.process.run({
          program: getGitPath(),
          args: ['init'],
          cwd: project.rootPath || project.projectDir,
        })
        await refreshAll()
      } catch (error) {
        reportGitError(error instanceof Error ? error.message : String(error))
      }
    })()
  }

  window.addEventListener('ide-git-open-diff', onOpenDiff)
  window.addEventListener('ide-git-open-file-at-commit', onOpenFileAtCommit)
  window.addEventListener('ide-git-show-history', onShowHistory)
  window.addEventListener(HISTORY_REVEAL_EVENT, onRevealCommit)
  window.addEventListener('ide-git-init', onInit)

  const withBusy = async (fn: () => Promise<void>) => {
    try {
      await fn()
    } catch (error) {
      reportGitError(error instanceof Error ? error.message : String(error))
    }
  }

  ctx.subscriptions.push(
    toDisposable(() => {
      window.removeEventListener('ide-git-open-diff', onOpenDiff)
      window.removeEventListener('ide-git-open-file-at-commit', onOpenFileAtCommit)
      window.removeEventListener('ide-git-show-history', onShowHistory)
      window.removeEventListener(HISTORY_REVEAL_EVENT, onRevealCommit)
      window.removeEventListener('ide-git-init', onInit)
    }),
    ctx.window.registerPaletteMode(BRANCHES_PALETTE_MODE_ID, {
      provideItems: async (query) => {
        const branches = await service.listBranches()
        const q = query.trim().toLowerCase()
        return branches
          .filter((branch) => !q || branch.name.toLowerCase().includes(q))
          .map((branch) => ({
            id: branch.name,
            label: branch.name,
            description: branch.current ? ctx.i18n.t('palette.branchCurrent') : branch.upstream,
            group: branch.remote
              ? ctx.i18n.t('palette.branchesRemote')
              : ctx.i18n.t('palette.branchesLocal'),
            icon: branch.current ? 'check' : 'git-branch',
          }))
      },
      accept: async (item) => {
        if (item.icon === 'check') return
        await withBusy(() => service.checkout(item.id))
      },
    })
  )

  ctx.commands.registerCommand('4d.git.refresh', () => withBusy(refreshAll))
  ctx.commands.registerCommand('4d.git.focusSidebar', () => {
    useWorkbenchStore.getState().setActiveSidebarView(EXT_ID)
  })
  ctx.commands.registerCommand('4d.git.showHistory', () => {
    ctx.window.showPanel(HISTORY_PANEL_ID)
  })
  ctx.commands.registerCommand('4d.git.revealCommit', (hash?: unknown, tab?: unknown) => {
    if (typeof hash !== 'string' || !hash.trim()) return
    const subTab: HistorySubTab = tab === 'commits' ? 'commits' : 'file'
    revealCommitInHistory(hash.trim(), subTab)
  })
  ctx.commands.registerCommand('4d.git.fetch', () => withBusy(() => service.fetch()))
  ctx.commands.registerCommand('4d.git.pull', () => withBusy(() => service.pull()))
  ctx.commands.registerCommand('4d.git.push', () => withBusy(() => service.push()))
  ctx.commands.registerCommand('4d.git.sync', () => withBusy(() => service.sync()))
  ctx.commands.registerCommand('4d.git.stageAll', () => withBusy(() => service.stageAll()))
  ctx.commands.registerCommand('4d.git.unstageAll', () => withBusy(() => service.unstageAll()))
  ctx.commands.registerCommand('4d.git.discardAll', () => {
    void useWorkbenchStore.getState().executeCommand('4d.git.focusSidebar')
    window.dispatchEvent(new CustomEvent('ide-git-discard-all'))
  })
  ctx.commands.registerCommand('4d.git.stash', () => withBusy(() => service.stashPush()))
  ctx.commands.registerCommand('4d.git.stashPop', () => withBusy(() => service.stashPop(0)))
  ctx.commands.registerCommand('4d.git.init', () => onInit())

  ctx.commands.registerCommand('4d.git.stage', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    await withBusy(() => service.stage([toRepoRelative(service, target)]))
  })
  ctx.commands.registerCommand('4d.git.unstage', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    await withBusy(() => service.unstage([toRepoRelative(service, target)]))
  })
  ctx.commands.registerCommand('4d.git.discard', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    const confirmDiscard = configurationStore.get<boolean>(`${EXT_ID}.confirmDiscard`) !== false
    if (confirmDiscard) {
      // Soft confirm via error message path — SCM view has full dialog; command uses discard.
    }
    await withBusy(() => service.discard([toRepoRelative(service, target)]))
  })
  ctx.commands.registerCommand('4d.git.openDiff', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    await openGitDiff(ctx, service, toRepoRelative(service, target), 'working')
  })
  ctx.commands.registerCommand('4d.git.openMerge', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    await openGitMerge(ctx, service, toRepoRelative(service, target))
  })
  ctx.commands.registerCommand('4d.git.compareConflict', async (path?: unknown) => {
    const target = resolvePathArg(ctx, path)
    if (!target) return
    await openGitDiff(ctx, service, toRepoRelative(service, target), 'working', undefined, {
      compareConflict: true,
    })
  })
  ctx.commands.registerCommand('4d.git.checkout', async (ref?: unknown) => {
    if (typeof ref === 'string' && ref) {
      await withBusy(() => service.checkout(ref))
      return
    }
    await useWorkbenchStore
      .getState()
      .executeCommand('workbench.openPaletteMode', BRANCHES_PALETTE_MODE_ID)
  })
  ctx.commands.registerCommand('4d.git.createBranch', async (name?: unknown) => {
    if (typeof name === 'string' && name.trim()) {
      await withBusy(() => service.createBranch(name.trim()))
    }
  })
  ctx.commands.registerCommand('4d.git.cherryPick', async (hash?: unknown) => {
    if (typeof hash === 'string' && hash) {
      await withBusy(() => service.cherryPick(hash))
    }
  })
  ctx.commands.registerCommand('4d.git.revert', async (hash?: unknown) => {
    if (typeof hash === 'string' && hash) {
      await withBusy(() => service.revert(hash))
    }
  })
  ctx.commands.registerCommand('4d.git.commit', async (message?: unknown) => {
    if (typeof message === 'string' && message.trim()) {
      await withBusy(() => service.commit(message.trim()))
    }
  })
  ctx.commands.registerCommand('4d.git.amend', async (message?: unknown) => {
    if (typeof message === 'string' && message.trim()) {
      await withBusy(() => service.commit(message.trim(), { amend: true }))
    }
  })
  ctx.commands.registerCommand('4d.git.blame', async () => {
    const key = `${EXT_ID}.blameEditorDecoration`
    const next = configurationStore.get<boolean>(key) !== true
    await configurationStore.update(key, next)
    ctx.window.showInformationMessage(
      translateExtensionMessage(EXT_ID, next ? 'ui.blameEnabled' : 'ui.blameDisabled')
    )
  })

  if (ctx.workspace.getProject()) {
    void refreshAll()
    if (getAutofetchMs() > 0) service.startAutofetch()
  }
}

function resolvePathArg(ctx: ExtensionContext, path: unknown): string | null {
  if (typeof path === 'string' && path) return path
  const active = ctx.documents.getActiveDocument()
  return active ? uriToPath(active.uri) : null
}

function toRepoRelative(service: ReturnType<typeof getGitService>, absolutePath: string): string {
  const root = service.getStatus().repoRoot
  const normalized = absolutePath.replace(/\\/g, '/')
  if (!root) return normalized
  if (normalized === root) return '.'
  if (normalized.startsWith(`${root}/`)) return normalized.slice(root.length + 1)
  return normalized
}

export function deactivate(): void {
  disposeGitService()
}
