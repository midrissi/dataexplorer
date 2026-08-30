export type GitFileStatus =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'copied'
  | 'untracked'
  | 'ignored'
  | 'unmerged'
  | 'typechange'
  | 'unknown'

export interface GitChange {
  path: string
  /** Previous path when renamed/copied. */
  origPath?: string
  status: GitFileStatus
  /** Index (staged) status letter from porcelain v2, or null. */
  index: string | null
  /** Working tree status letter, or null. */
  worktree: string | null
  staged: boolean
  untracked: boolean
  conflict: boolean
}

export interface GitBranchInfo {
  name: string
  current: boolean
  remote: boolean
  upstream?: string
  ahead?: number
  behind?: number
}

export interface GitStatusSnapshot {
  repoRoot: string | null
  /** Current HEAD object id from `git status --porcelain=v2` (`# branch.oid`). */
  headOid: string | null
  branch: string | null
  upstream: string | null
  ahead: number
  behind: number
  detached: boolean
  staged: GitChange[]
  changes: GitChange[]
  untracked: GitChange[]
  conflicts: GitChange[]
  dirty: boolean
  error: string | null
}

export interface GitCommitEntry {
  hash: string
  shortHash: string
  parents: string[]
  author: string
  email: string
  date: string
  subject: string
  body: string
  /** Raw graph decoration from `git log --graph` line prefix when available. */
  graph?: string
}

/** File changed in a commit (`git diff-tree --name-status`). */
export interface GitCommitFile {
  path: string
  origPath?: string
  status: GitFileStatus
  statusLetter: string
}

export interface GitCommitStats {
  filesChanged: number
  insertions: number
  deletions: number
}

export interface GitStashEntry {
  index: number
  message: string
  hash: string
}

export interface GitBlameLine {
  hash: string
  author: string
  authorTime: number
  summary: string
  line: number
}

export type GitDiffKind = 'working' | 'staged' | 'commit' | 'conflict'

export interface GitDiffPayload {
  path: string
  /** Distinguishes staged vs working vs commit models (Monaco reuses path-keyed models). */
  kind: GitDiffKind
  /** Present when `kind` is `commit`. */
  commitHash?: string
  title: string
  languageId: string
  original: string
  modified: string
  originalLabel: string
  modifiedLabel: string
}

export interface GitMergePayload {
  path: string
  title: string
  languageId: string
  current: string
  incoming: string
  base: string
  worktree: string
  currentLabel: string
  incomingLabel: string
  currentHash?: string
  incomingHash?: string
  currentRef?: string
  incomingRef?: string
}

export const EMPTY_STATUS: GitStatusSnapshot = {
  repoRoot: null,
  headOid: null,
  branch: null,
  upstream: null,
  ahead: 0,
  behind: 0,
  detached: false,
  staged: [],
  changes: [],
  untracked: [],
  conflicts: [],
  dirty: false,
  error: null,
}
