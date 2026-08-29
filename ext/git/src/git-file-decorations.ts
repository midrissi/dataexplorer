import type {
  Disposable,
  FileDecoration,
  FileDecorationColor,
  FileDecorationProvider,
} from '@4d/ide-extension-api'
import { toDisposable } from '@4d/ide-extension-api'
import type { GitService } from './git-service'
import type { GitChange, GitFileStatus, GitStatusSnapshot } from './git-types'

function statusColor(
  status: GitFileStatus,
  untracked: boolean,
  conflict: boolean
): FileDecorationColor {
  if (conflict) return 'conflict'
  if (untracked) return 'untracked'
  switch (status) {
    case 'added':
      return 'added'
    case 'deleted':
      return 'deleted'
    case 'renamed':
    case 'copied':
      return 'renamed'
    case 'unmerged':
      return 'conflict'
    case 'untracked':
      return 'untracked'
    default:
      return 'modified'
  }
}

function statusBadge(change: GitChange): string {
  if (change.conflict) return 'C'
  if (change.untracked) return 'U'
  if (change.status === 'added') return 'A'
  if (change.status === 'deleted') return 'D'
  if (change.status === 'renamed') return 'R'
  if (change.status === 'copied') return 'C'
  return 'M'
}

function statusTooltip(change: GitChange): string {
  if (change.conflict) return 'Merge conflict'
  if (change.untracked) return 'Untracked'
  if (change.staged) return `Staged ${change.status}`
  return change.status.charAt(0).toUpperCase() + change.status.slice(1)
}

const COLOR_PRIORITY: Record<FileDecorationColor, number> = {
  conflict: 60,
  deleted: 50,
  modified: 40,
  renamed: 35,
  added: 30,
  untracked: 20,
  ignored: 10,
}

function toProjectRelative(
  repoRoot: string,
  projectDir: string,
  repoRelative: string
): string | null {
  const abs = `${repoRoot.replace(/\\/g, '/').replace(/\/+$/, '')}/${repoRelative.replace(/\\/g, '/')}`
  const root = projectDir.replace(/\\/g, '/').replace(/\/+$/, '')
  if (abs === root) return ''
  if (!abs.startsWith(`${root}/`)) return null
  return abs.slice(root.length + 1)
}

function parentPaths(relativePath: string): string[] {
  const parts = relativePath.split('/').filter(Boolean)
  const out: string[] = []
  let acc = ''
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]
    if (!part) continue
    acc = acc ? `${acc}/${part}` : part
    out.push(acc)
  }
  return out
}

function preferDecoration(
  current: FileDecoration | undefined,
  next: FileDecoration
): FileDecoration {
  if (!current) return next
  if (current.propagated && !next.propagated) return next
  if (!current.propagated && next.propagated) return current
  const a = COLOR_PRIORITY[current.color ?? 'ignored'] ?? 0
  const b = COLOR_PRIORITY[next.color ?? 'ignored'] ?? 0
  return b >= a ? next : current
}

export function buildDecorationMap(
  status: GitStatusSnapshot,
  projectDir: string | null
): Map<string, FileDecoration> {
  const map = new Map<string, FileDecoration>()
  if (!status.repoRoot || !projectDir) return map

  const all: GitChange[] = [
    ...status.conflicts,
    ...status.staged,
    ...status.changes,
    ...status.untracked,
  ]

  for (const change of all) {
    const relative = toProjectRelative(status.repoRoot, projectDir, change.path)
    if (relative == null || relative === '') continue
    const decoration: FileDecoration = {
      badge: statusBadge(change),
      tooltip: statusTooltip(change),
      color: statusColor(change.status, change.untracked, change.conflict),
      propagated: false,
    }
    map.set(relative, preferDecoration(map.get(relative), decoration))

    for (const parent of parentPaths(relative)) {
      const rollup: FileDecoration = {
        color: decoration.color,
        tooltip: 'Contains modified files',
        propagated: true,
      }
      map.set(parent, preferDecoration(map.get(parent), rollup))
    }
  }

  return map
}

export function createGitFileDecorationProvider(
  service: GitService,
  getProjectDir: () => string | null
): FileDecorationProvider {
  let cache = new Map<string, FileDecoration>()
  const listeners = new Set<(paths: string[] | undefined) => void>()

  const rebuild = () => {
    cache = buildDecorationMap(service.getStatus(), getProjectDir())
    for (const listener of listeners) listener(undefined)
  }

  service.subscribe(rebuild)
  rebuild()

  return {
    provideFileDecoration(relativePath) {
      return cache.get(relativePath.replace(/\\/g, '/'))
    },
    onDidChangeFileDecorations(listener): Disposable {
      listeners.add(listener)
      return toDisposable(() => listeners.delete(listener))
    },
  }
}
