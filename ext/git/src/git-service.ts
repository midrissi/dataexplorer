import type { ExtensionContext } from '@4d/ide-extension-api'
import { isBinaryPreviewPath, useWorkbenchStore } from '@4d/ide-host'
import { closeEditorTabsIfMissing } from './close-removed-tabs'
import { createGitRunner, type GitRunner, gitExec, gitText } from './git-cli'
import { logGitCommand, logGitEvent } from './git-output-log'
import {
  categorizeChanges,
  languageFromPath,
  parseBranchList,
  parseCommitLog,
  parseCommitNameStatus,
  parsePorcelainV2,
  parseShortstat,
  parseStashList,
} from './git-parse'
import {
  EMPTY_STATUS,
  type GitBlameLine,
  type GitBranchInfo,
  type GitCommitEntry,
  type GitCommitFile,
  type GitCommitStats,
  type GitDiffPayload,
  type GitMergePayload,
  type GitStashEntry,
  type GitStatusSnapshot,
} from './git-types'
import { replaceAllConflicts } from './merge-conflicts'
import { resolveScmCommitLinks, type ScmCommitLink } from './scm-remote-url'

const LOG_FORMAT = '%H%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b%x1e'

export class GitService {
  private runner: GitRunner
  private repoRoot: string | null = null
  private status: GitStatusSnapshot = { ...EMPTY_STATUS }
  private listeners = new Set<() => void>()
  private refreshTimer: ReturnType<typeof setTimeout> | null = null
  private autofetchTimer: ReturnType<typeof setInterval> | null = null
  private watchDisposables: Array<{ dispose: () => void }> = []
  private getGitPath: () => string
  private getAutofetchMs: () => number

  constructor(
    private readonly ctx: ExtensionContext,
    options: {
      getGitPath: () => string
      getAutofetchMs: () => number
    }
  ) {
    this.getGitPath = options.getGitPath
    this.getAutofetchMs = options.getAutofetchMs
    this.runner = createGitRunner(
      ctx,
      () => this.getGitPath(),
      () => this.repoRoot
    )
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getStatus(): GitStatusSnapshot {
    return this.status
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }

  private setStatus(next: GitStatusSnapshot) {
    this.status = next
    this.notify()
  }

  private log(line: string) {
    logGitEvent(this.ctx.output, line)
  }

  async discoverRepo(): Promise<string | null> {
    const project = this.ctx.project.getInfo()
    if (!project) {
      this.repoRoot = null
      return null
    }
    const candidates = [project.rootPath, project.projectDir].filter(Boolean)
    const program = this.getGitPath()
    const args = ['rev-parse', '--show-toplevel']
    for (const start of candidates) {
      try {
        const started = performance.now()
        const result = await this.ctx.process.run({
          program,
          args,
          cwd: start,
        })
        logGitCommand(this.ctx.output, {
          program,
          args,
          cwd: start,
          result,
          durationMs: Math.round(performance.now() - started),
        })
        if (result.exitCode === 0) {
          this.repoRoot = result.stdout.trim().replace(/\\/g, '/')
          return this.repoRoot
        }
      } catch {
        /* try next */
      }
    }
    this.repoRoot = null
    return null
  }

  scheduleRefresh(delayMs = 200) {
    if (this.refreshTimer) clearTimeout(this.refreshTimer)
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null
      void this.refresh()
    }, delayMs)
  }

  async refresh(): Promise<GitStatusSnapshot> {
    try {
      const root = await this.discoverRepo()
      if (!root) {
        this.setStatus({ ...EMPTY_STATUS, error: 'No Git repository in this project' })
        return this.status
      }
      const result = await gitExec(
        this.runner,
        ['status', '--porcelain=v2', '-b', '--untracked-files=all'],
        {
          allowFailure: true,
        }
      )
      if (result.exitCode !== 0) {
        this.setStatus({
          ...EMPTY_STATUS,
          repoRoot: root,
          error: (result.stderr || result.stdout).trim() || 'git status failed',
        })
        return this.status
      }
      const parsed = parsePorcelainV2(result.stdout)
      const { staged, working, untracked, conflicts } = categorizeChanges(parsed.changes)
      this.setStatus({
        repoRoot: root,
        headOid: parsed.headOid,
        branch: parsed.branch,
        upstream: parsed.upstream,
        ahead: parsed.ahead,
        behind: parsed.behind,
        detached: parsed.detached,
        staged,
        changes: working,
        untracked,
        conflicts,
        dirty: staged.length + working.length + untracked.length + conflicts.length > 0,
        error: null,
      })
      this.ensureWatch()
      return this.status
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.setStatus({ ...EMPTY_STATUS, error: message })
      this.log(message)
      return this.status
    }
  }

  private ensureWatch() {
    for (const d of this.watchDisposables) d.dispose()
    this.watchDisposables = []
    const root = this.repoRoot
    if (!root) return
    try {
      this.watchDisposables.push(
        this.ctx.fs.watch(root, () => this.scheduleRefresh(400)),
        this.ctx.fs.watch(`${root}/.git`, () => this.scheduleRefresh(200))
      )
    } catch {
      /* watch optional */
    }
  }

  startAutofetch() {
    this.stopAutofetch()
    const ms = this.getAutofetchMs()
    if (ms <= 0) return
    this.autofetchTimer = setInterval(() => {
      void this.fetch({ quiet: true })
    }, ms)
  }

  stopAutofetch() {
    if (this.autofetchTimer) {
      clearInterval(this.autofetchTimer)
      this.autofetchTimer = null
    }
  }

  dispose() {
    this.stopAutofetch()
    if (this.refreshTimer) clearTimeout(this.refreshTimer)
    for (const d of this.watchDisposables) d.dispose()
    this.listeners.clear()
  }

  /**
   * After a working-tree mutation, close tabs whose files no longer exist.
   * Pass the git paths when known (discard); otherwise scan open editor tabs.
   * Does not run from `refresh()` — watchers also call that for Finder deletes.
   */
  private async closeRemovedEditorTabs(repoRelativePaths?: string[]) {
    const root = this.repoRoot ?? this.status.repoRoot
    if (!root) return
    const store = useWorkbenchStore.getState()
    const paths =
      repoRelativePaths && repoRelativePaths.length > 0
        ? repoRelativePaths
        : store.editorGroups.flatMap((group) => group.tabs.map((tab) => tab.uri.path))
    await closeEditorTabsIfMissing({
      repoRoot: root,
      paths,
      exists: (path) => this.ctx.fs.exists(path),
      isVirtual: (path) => this.ctx.documents.get({ scheme: 'file', path })?.virtual === true,
      closePath: (path) => {
        store.closeTabsMatchingPath(path, { force: true })
        this.ctx.documents.closeMatchingPath(path)
      },
    })
  }

  async stage(paths: string[]) {
    if (paths.length === 0) return
    await gitExec(this.runner, ['add', '--', ...paths])
    this.log(`git add ${paths.join(' ')}`)
    await this.refresh()
  }

  async unstage(paths: string[]) {
    if (paths.length === 0) return
    // `git restore --staged` needs HEAD. Before the first commit, unstage with
    // `git rm --cached` so added files return to untracked.
    if (await this.hasHeadCommit()) {
      await gitExec(this.runner, ['restore', '--staged', '--', ...paths])
      this.log(`git restore --staged ${paths.join(' ')}`)
    } else {
      await gitExec(this.runner, ['rm', '--cached', '-f', '--', ...paths])
      this.log(`git rm --cached ${paths.join(' ')}`)
    }
    await this.refresh()
  }

  async discard(paths: string[]) {
    if (paths.length === 0) return
    const tracked: string[] = []
    const untracked: string[] = []
    for (const path of paths) {
      const normalized = path.replace(/\\/g, '/').replace(/\/+$/, '')
      const inUntracked = this.status.untracked.some((change) => {
        const changePath = change.path.replace(/\\/g, '/').replace(/\/+$/, '')
        return changePath === normalized || changePath.startsWith(`${normalized}/`)
      })
      if (inUntracked) untracked.push(normalized)
      else tracked.push(normalized)
    }
    if (tracked.length) {
      await gitExec(this.runner, ['restore', '--worktree', '--', ...tracked])
    }
    if (untracked.length) {
      // -d: remove untracked directories (collapsed folder rows / trailing-slash paths)
      await gitExec(this.runner, ['clean', '-fd', '--', ...untracked])
    }
    this.log(`discard ${paths.join(' ')}`)
    await this.closeRemovedEditorTabs(paths)
    await this.refresh()
  }

  async stageAll() {
    await gitExec(this.runner, ['add', '-A'])
    await this.refresh()
  }

  async unstageAll() {
    if (await this.hasHeadCommit()) {
      await gitExec(this.runner, ['restore', '--staged', '.'])
      this.log('git restore --staged .')
    } else {
      await gitExec(this.runner, ['rm', '-r', '--cached', '-f', '.'])
      this.log('git rm --cached -r .')
    }
    await this.refresh()
  }

  /** True when the repo has at least one commit (HEAD resolves). */
  private async hasHeadCommit(): Promise<boolean> {
    if (this.status.headOid) return true
    const result = await gitExec(this.runner, ['rev-parse', '--verify', 'HEAD'], {
      allowFailure: true,
    })
    return result.exitCode === 0
  }

  async commit(message: string, options?: { amend?: boolean }) {
    const args = ['commit', '-m', message]
    if (options?.amend) args.push('--amend')
    await gitExec(this.runner, args)
    this.log(options?.amend ? 'git commit --amend' : 'git commit')
    await this.refresh()
  }

  /** Staged diff for commit-message providers (`git diff --cached`). */
  async getStagedDiff(): Promise<string> {
    return gitText(this.runner, ['diff', '--cached', '--no-color'], { allowFailure: true })
  }

  async listBranches(): Promise<GitBranchInfo[]> {
    const text = await gitText(this.runner, ['branch', '-vv', '-a'], { allowFailure: true })
    return parseBranchList(text)
  }

  async checkout(ref: string) {
    // Detach remotes/foo/bar → create local tracking if needed via switch --guess
    try {
      await gitExec(this.runner, ['switch', '--guess', ref])
    } catch {
      await gitExec(this.runner, ['checkout', ref])
    }
    this.log(`checkout ${ref}`)
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async createBranch(name: string, checkout = true) {
    if (checkout) await gitExec(this.runner, ['switch', '-c', name])
    else await gitExec(this.runner, ['branch', name])
    this.log(`branch ${name}`)
    await this.refresh()
  }

  async deleteBranch(name: string, force = false) {
    await gitExec(this.runner, ['branch', force ? '-D' : '-d', name])
    await this.refresh()
  }

  async fetch(options?: { quiet?: boolean }) {
    await gitExec(this.runner, ['fetch', '--all', '--prune'], { timeoutMs: 60_000 })
    if (!options?.quiet) this.log('git fetch --all --prune')
    await this.refresh()
  }

  async pull() {
    await gitExec(this.runner, ['pull', '--ff-only'], { timeoutMs: 60_000 })
    this.log('git pull --ff-only')
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async push(options?: { force?: boolean }) {
    const args = ['push']
    if (options?.force) args.push('--force-with-lease')
    await gitExec(this.runner, args, { timeoutMs: 60_000 })
    this.log(options?.force ? 'git push --force-with-lease' : 'git push')
    await this.refresh()
  }

  async sync() {
    await this.pull()
    await this.push()
  }

  async listCommits(limit = 100): Promise<GitCommitEntry[]> {
    const text = await gitText(
      this.runner,
      ['log', `--pretty=format:${LOG_FORMAT}`, `-n`, String(limit)],
      { allowFailure: true }
    )
    return parseCommitLog(text)
  }

  /** Commits that touched `path` (repo-relative), following renames. */
  async listCommitsForPath(path: string, limit = 100): Promise<GitCommitEntry[]> {
    const text = await gitText(
      this.runner,
      ['log', '--follow', `--pretty=format:${LOG_FORMAT}`, `-n`, String(limit), '--', path],
      { allowFailure: true }
    )
    return parseCommitLog(text)
  }

  /**
   * Commits reachable from HEAD after `hash` (exclusive).
   * Used to size history loads when revealing an older commit.
   */
  async countCommitsAfter(hash: string): Promise<number | null> {
    const trimmed = hash.trim()
    if (!trimmed) return null
    const result = await gitExec(this.runner, ['rev-list', '--count', `${trimmed}..HEAD`], {
      allowFailure: true,
    })
    if (result.exitCode !== 0) return null
    const n = Number(result.stdout.trim())
    return Number.isFinite(n) ? n : null
  }

  async getCommit(hash: string): Promise<GitCommitEntry | null> {
    const trimmed = hash.trim()
    if (!trimmed) return null
    const text = await gitText(
      this.runner,
      ['log', '-n', '1', `--pretty=format:${LOG_FORMAT}`, trimmed],
      { allowFailure: true }
    )
    return parseCommitLog(text)[0] ?? null
  }

  async cherryPick(hash: string) {
    await gitExec(this.runner, ['cherry-pick', hash])
    this.log(`cherry-pick ${hash.slice(0, 7)}`)
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async revert(hash: string) {
    await gitExec(this.runner, ['revert', '--no-edit', hash])
    this.log(`revert ${hash.slice(0, 7)}`)
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async reset(mode: 'soft' | 'mixed' | 'hard', ref = 'HEAD') {
    await gitExec(this.runner, ['reset', `--${mode}`, ref])
    this.log(`reset --${mode} ${ref}`)
    if (mode === 'hard') await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async listStashes(): Promise<GitStashEntry[]> {
    const text = await gitText(this.runner, ['stash', 'list'], { allowFailure: true })
    return parseStashList(text)
  }

  async stashPush(message?: string) {
    const args = message ? ['stash', 'push', '-m', message] : ['stash', 'push']
    await gitExec(this.runner, args)
    await this.refresh()
  }

  async stashPop(index = 0) {
    await gitExec(this.runner, ['stash', 'pop', `stash@{${index}}`])
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async stashApply(index = 0) {
    await gitExec(this.runner, ['stash', 'apply', `stash@{${index}}`])
    await this.closeRemovedEditorTabs()
    await this.refresh()
  }

  async stashDrop(index = 0) {
    await gitExec(this.runner, ['stash', 'drop', `stash@{${index}}`])
    await this.refresh()
  }

  async showFile(ref: string, path: string): Promise<string> {
    return (await this.tryShowFile(ref, path)) ?? ''
  }

  /** Like `showFile`, but `null` when the path is missing at `ref`. */
  async tryShowFile(ref: string, path: string): Promise<string | null> {
    const result = await gitExec(this.runner, ['show', `${ref}:${path}`], { allowFailure: true })
    if (result.exitCode !== 0) return null
    return result.stdout
  }

  /**
   * Write a git object to a temp file under the repo root (`git unpack-file`).
   * `objectSpec` is anything `git rev-parse` accepts (`HEAD:path`, `:path`, `abc:path`).
   * Caller must delete the returned path when done.
   */
  async materializeGitObject(objectSpec: string): Promise<string | null> {
    const root = this.repoRoot
    if (!root) return null
    const parsed = await gitExec(this.runner, ['rev-parse', '--verify', objectSpec], {
      allowFailure: true,
    })
    if (parsed.exitCode !== 0) return null
    const oid = parsed.stdout.trim()
    if (!oid) return null
    const unpack = await gitExec(this.runner, ['unpack-file', oid], { allowFailure: true })
    if (unpack.exitCode !== 0) return null
    const relative = unpack.stdout.trim().replace(/\\/g, '/')
    if (!relative) return null
    return relative.startsWith('/') ? relative : `${root}/${relative}`
  }

  async removeTempFile(path: string): Promise<void> {
    try {
      await this.ctx.fs.remove(path)
    } catch {
      /* best-effort cleanup of unpack-file temps */
    }
  }

  /**
   * Absolute paths for side-by-side image/PDF diffs. Temp blob sides must be deleted by the caller.
   */
  async resolveDiffMediaSources(
    path: string,
    kind: 'working' | 'staged' | 'commit' | 'conflict',
    commitHash?: string
  ): Promise<{
    original: { filePath: string | null; isTemp: boolean }
    modified: { filePath: string | null; isTemp: boolean }
  }> {
    const materialize = async (spec: string) => {
      const filePath = await this.materializeGitObject(spec)
      return { filePath, isTemp: filePath != null }
    }

    if (kind === 'conflict') {
      const [original, modified] = await Promise.all([
        materialize(`:2:${path}`),
        materialize(`:3:${path}`),
      ])
      return { original, modified }
    }

    if (kind === 'staged') {
      const [original, modified] = await Promise.all([
        materialize(`HEAD:${path}`),
        materialize(`:${path}`),
      ])
      return { original, modified }
    }

    if (kind === 'commit' && commitHash) {
      const [original, modified] = await Promise.all([
        materialize(`${commitHash}^:${path}`),
        materialize(`${commitHash}:${path}`),
      ])
      return { original, modified }
    }

    // Working tree: index (or HEAD) vs disk
    let original = await materialize(`:${path}`)
    if (!original.filePath) {
      original = await materialize(`HEAD:${path}`)
    }
    const abs = this.absolutePath(path)
    let modified: { filePath: string | null; isTemp: boolean } = {
      filePath: null,
      isTemp: false,
    }
    if (abs) {
      try {
        const exists = await this.ctx.fs.exists(abs)
        if (exists) modified = { filePath: abs, isTemp: false }
      } catch {
        /* missing worktree file */
      }
    }
    return { original, modified }
  }

  async readWorktree(path: string): Promise<string> {
    const abs = this.absolutePath(path)
    if (!abs) return ''
    try {
      return await this.ctx.fs.readTextFile(abs)
    } catch (error) {
      this.log(
        `readWorktree fs failed for ${path}: ${error instanceof Error ? error.message : String(error)}`
      )
    }
    // Fallback via git (same OS path, different API) when the FS bridge fails.
    const hashed = await gitExec(this.runner, ['hash-object', '--', path], { allowFailure: true })
    if (hashed.exitCode !== 0) return ''
    const oid = hashed.stdout.trim()
    if (!oid) return ''
    const blob = await gitExec(this.runner, ['cat-file', '-p', oid], { allowFailure: true })
    return blob.exitCode === 0 ? blob.stdout : ''
  }

  async writeWorktree(path: string, content: string): Promise<void> {
    const abs = this.absolutePath(path)
    if (!abs) throw new Error('No Git repository')
    await this.ctx.fs.writeTextFile(abs, content)
  }

  private absolutePath(repoRelative: string): string | null {
    const root = this.repoRoot
    if (!root) return null
    if (repoRelative.startsWith('/')) return repoRelative
    return `${root}/${repoRelative}`
  }

  private async revShort(ref: string): Promise<string | null> {
    const short = await gitExec(this.runner, ['rev-parse', '--short', ref], { allowFailure: true })
    const hash = short.stdout.trim()
    return short.exitCode === 0 && hash ? hash : null
  }

  private async revLabel(ref: string): Promise<string | null> {
    const abbrev = await gitExec(this.runner, ['rev-parse', '--abbrev-ref', ref], {
      allowFailure: true,
    })
    if (abbrev.exitCode === 0) {
      const name = abbrev.stdout.trim()
      if (name && name !== 'HEAD') return name
    }
    const short = await gitExec(this.runner, ['rev-parse', '--short', ref], { allowFailure: true })
    const hash = short.stdout.trim()
    return short.exitCode === 0 && hash ? hash : null
  }

  private async showStage(stage: 1 | 2 | 3, path: string): Promise<string> {
    const result = await gitExec(this.runner, ['show', `:${stage}:${path}`], { allowFailure: true })
    if (result.exitCode !== 0) return ''
    return result.stdout
  }

  async getMergePayload(path: string): Promise<GitMergePayload> {
    const languageId = languageFromPath(path)
    const worktree = await this.readWorktree(path)
    const base = await this.showStage(1, path)
    const ours = await this.showStage(2, path)
    const theirs = await this.showStage(3, path)
    const current = ours || replaceAllConflicts(worktree, 'current')
    const incoming = theirs || replaceAllConflicts(worktree, 'incoming')
    const incomingRef =
      (await this.revLabel('MERGE_HEAD')) ??
      (await this.revLabel('REBASE_HEAD')) ??
      (await this.revLabel('CHERRY_PICK_HEAD')) ??
      (await this.revLabel('REVERT_HEAD')) ??
      'Incoming'
    const incomingHash =
      (await this.revShort('MERGE_HEAD')) ??
      (await this.revShort('REBASE_HEAD')) ??
      (await this.revShort('CHERRY_PICK_HEAD')) ??
      (await this.revShort('REVERT_HEAD')) ??
      undefined
    return {
      path,
      title: path,
      languageId,
      current,
      incoming,
      base,
      worktree,
      currentLabel: this.status.branch ?? 'HEAD',
      incomingLabel: incomingRef,
      currentHash: (await this.revShort('HEAD')) ?? undefined,
      incomingHash,
      currentRef: this.status.branch ? `refs/heads/${this.status.branch}` : 'HEAD',
      incomingRef,
    }
  }

  async getDiffPayload(
    path: string,
    kind: 'working' | 'staged' | 'commit' | 'conflict',
    commitHash?: string
  ): Promise<GitDiffPayload> {
    const languageId = languageFromPath(path)
    const mediaPreview = isBinaryPreviewPath(path)

    if (kind === 'conflict') {
      if (mediaPreview) {
        return {
          path,
          kind,
          title: `${path} (current ↔ incoming)`,
          languageId,
          original: '',
          modified: '',
          originalLabel: 'Current',
          modifiedLabel: 'Incoming',
        }
      }
      const worktree = await this.readWorktree(path)
      const ours = await this.showStage(2, path)
      const theirs = await this.showStage(3, path)
      return {
        path,
        kind,
        title: `${path} (current ↔ incoming)`,
        languageId,
        original: ours || replaceAllConflicts(worktree, 'current'),
        modified: theirs || replaceAllConflicts(worktree, 'incoming'),
        originalLabel: 'Current',
        modifiedLabel: 'Incoming',
      }
    }
    if (kind === 'staged') {
      if (mediaPreview) {
        return {
          path,
          kind,
          title: `${path} (staged)`,
          languageId,
          original: '',
          modified: '',
          originalLabel: 'HEAD',
          modifiedLabel: 'Staged',
        }
      }
      const original = await this.showFile('HEAD', path)
      const indexResult = await gitExec(this.runner, ['show', `:${path}`], { allowFailure: true })
      const modified = indexResult.exitCode === 0 ? indexResult.stdout : ''
      return {
        path,
        kind,
        title: `${path} (staged)`,
        languageId,
        original,
        modified,
        originalLabel: 'HEAD',
        modifiedLabel: 'Staged',
      }
    }
    if (kind === 'commit' && commitHash) {
      if (mediaPreview) {
        return {
          path,
          kind,
          commitHash,
          title: `${path} @ ${commitHash.slice(0, 7)}`,
          languageId,
          original: '',
          modified: '',
          originalLabel: 'Parent',
          modifiedLabel: commitHash.slice(0, 7),
        }
      }
      const original = await this.showFile(`${commitHash}^`, path)
      const modified = await this.showFile(commitHash, path)
      return {
        path,
        kind,
        commitHash,
        title: `${path} @ ${commitHash.slice(0, 7)}`,
        languageId,
        original,
        modified,
        originalLabel: 'Parent',
        modifiedLabel: commitHash.slice(0, 7),
      }
    }
    if (mediaPreview) {
      return {
        path,
        kind: 'working',
        title: `${path} (working tree)`,
        languageId,
        original: '',
        modified: '',
        originalLabel: 'Index',
        modifiedLabel: 'Working Tree',
      }
    }
    const indexResult = await gitExec(this.runner, ['show', `:${path}`], { allowFailure: true })
    const base = indexResult.exitCode === 0 ? indexResult.stdout : await this.showFile('HEAD', path)
    const modified = await this.readWorktree(path)
    return {
      path,
      kind: 'working',
      title: `${path} (working tree)`,
      languageId,
      original: base,
      modified,
      originalLabel: 'Index',
      modifiedLabel: 'Working Tree',
    }
  }

  async blame(path: string): Promise<GitBlameLine[]> {
    const text = await gitText(this.runner, ['blame', '-p', '--', path], { allowFailure: true })
    return parseBlamePorcelain(text)
  }

  async commitFiles(hash: string): Promise<GitCommitFile[]> {
    const text = await gitText(
      this.runner,
      ['diff-tree', '--no-commit-id', '--name-status', '-r', hash],
      { allowFailure: true }
    )
    return parseCommitNameStatus(text)
  }

  async commitStats(hash: string): Promise<GitCommitStats | null> {
    const text = await gitText(this.runner, ['show', '--format=', '--shortstat', hash], {
      allowFailure: true,
    })
    return parseShortstat(text)
  }

  async resolveCommitWebLinks(hash: string): Promise<ScmCommitLink[]> {
    const remoteV = await gitText(this.runner, ['remote', '-v'], { allowFailure: true })
    return resolveScmCommitLinks(remoteV, hash)
  }
}

function parseBlamePorcelain(output: string): GitBlameLine[] {
  const lines: GitBlameLine[] = []
  let hash = ''
  let author = ''
  let authorTime = 0
  let summary = ''
  let finalLine = 0
  for (const raw of output.split('\n')) {
    if (/^[0-9a-f]{40}/.test(raw)) {
      const parts = raw.split(' ')
      hash = parts[0] ?? ''
      finalLine = Number(parts[2] ?? 0) || 0
      continue
    }
    if (raw.startsWith('author ')) author = raw.slice(7)
    else if (raw.startsWith('author-time ')) authorTime = Number(raw.slice(12))
    else if (raw.startsWith('summary ')) summary = raw.slice(8)
    else if (raw.startsWith('\t')) {
      lines.push({
        hash,
        author,
        authorTime,
        summary,
        line: finalLine || lines.length + 1,
      })
    }
  }
  return lines
}
