import type { GitChange } from './git-types'

export type ScmStatusKind =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'untracked'
  | 'conflict'
  | 'unknown'

export function scmStatusKind(change: GitChange): ScmStatusKind {
  if (change.conflict || change.status === 'unmerged') return 'conflict'
  if (change.untracked || change.status === 'untracked') return 'untracked'
  if (change.status === 'added') return 'added'
  if (change.status === 'deleted') return 'deleted'
  if (change.status === 'renamed' || change.status === 'copied') return 'renamed'
  if (change.status === 'modified') return 'modified'
  return 'unknown'
}

export function scmStatusLetter(change: GitChange): string {
  switch (scmStatusKind(change)) {
    case 'conflict':
      return 'C'
    case 'untracked':
      return 'U'
    case 'added':
      return 'A'
    case 'deleted':
      return 'D'
    case 'renamed':
      return 'R'
    case 'modified':
      return 'M'
    default:
      return change.index ?? change.worktree ?? '?'
  }
}

export function scmStatusLabel(change: GitChange): string {
  switch (scmStatusKind(change)) {
    case 'conflict':
      return 'Merge conflict'
    case 'untracked':
      return 'Untracked'
    case 'added':
      return change.staged ? 'Staged addition' : 'Added'
    case 'deleted':
      return change.staged ? 'Staged deletion' : 'Deleted'
    case 'renamed':
      return change.staged ? 'Staged rename' : 'Renamed'
    case 'modified':
      return change.staged ? 'Staged modification' : 'Modified'
    default:
      return change.status
  }
}

/** Soft surface + matching text (not *-foreground — those are for solid fills). */
export function scmStatusBadgeClass(kind: ScmStatusKind): string {
  switch (kind) {
    case 'added':
    case 'untracked':
      return 'bg-success/15 text-success'
    case 'deleted':
    case 'conflict':
      return 'bg-destructive/15 text-destructive'
    case 'renamed':
      return 'bg-primary/15 text-primary'
    case 'modified':
      return 'bg-warning/15 text-warning'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

export function splitRepoPath(path: string): { dir: string; name: string } {
  const normalized = path.replace(/\\/g, '/')
  const slash = normalized.lastIndexOf('/')
  if (slash < 0) return { dir: '', name: normalized }
  return {
    dir: normalized.slice(0, slash),
    name: normalized.slice(slash + 1),
  }
}
