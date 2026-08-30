import type { GitStatusSnapshot } from './git-types'

/**
 * Identity of the commit tip relevant to history reloads.
 * Working-tree dirtiness is intentionally excluded — file edits must not re-run `git log`.
 */
export function historyTipKey(
  status: Pick<GitStatusSnapshot, 'repoRoot' | 'headOid' | 'branch'>
): string {
  return `${status.repoRoot ?? ''}\0${status.headOid ?? ''}\0${status.branch ?? ''}`
}

/** True when two commit lists are the same sequence of hashes (skip React/graph work). */
export function sameCommitHashes(
  prev: readonly { hash: string }[],
  next: readonly { hash: string }[]
): boolean {
  if (prev.length !== next.length) return false
  for (let i = 0; i < prev.length; i++) {
    if (prev[i]?.hash !== next[i]?.hash) return false
  }
  return true
}
