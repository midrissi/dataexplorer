/** Basename for tab titles (last path segment). */
export function pathBasename(path: string): string {
  const trimmed = path.replace(/\\/g, '/').replace(/\/+$/, '')
  return trimmed.split('/').pop() || trimmed || path
}

/** Human-readable tab title for git virtual diff/merge editors. */
export function gitDiffTabLabel(
  path: string,
  kind: 'working' | 'staged' | 'commit' | 'conflict',
  commitHash?: string
): string {
  const base = pathBasename(path)
  if (kind === 'staged') return `${base} (Staged)`
  if (kind === 'conflict') return `${base} (Conflict)`
  if (kind === 'commit') {
    const short = commitHash?.trim().slice(0, 7)
    return short ? `${base} @ ${short}` : base
  }
  return `${base} (Working Tree)`
}

export function gitMergeTabLabel(path: string): string {
  return `${pathBasename(path)} (Merge)`
}
