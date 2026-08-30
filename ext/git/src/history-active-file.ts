/**
 * Resolve the repo-relative path for Git History “File Changes”, from the
 * active editor tab (workspace file, or git diff/merge virtual doc).
 */
import type { ExtensionContext } from '@4d/ide-extension-api'

export function resolveActiveGitFilePath(
  activePath: string | null,
  repoRoot: string | null,
  ctx: ExtensionContext | null
): string | null {
  if (!activePath || !repoRoot) return null
  const normalized = activePath.replace(/\\/g, '/')
  const root = repoRoot.replace(/\\/g, '/')

  const fromVirtual = pathFromVirtualGitEditor(normalized, root, ctx)
  if (fromVirtual) return fromVirtual

  if (normalized === root) return null
  if (!normalized.startsWith(`${root}/`)) return null
  const relative = normalized.slice(root.length + 1)
  if (!relative || relative.startsWith('.git/')) return null
  return relative
}

function pathFromVirtualGitEditor(
  absolutePath: string,
  repoRoot: string,
  ctx: ExtensionContext | null
): string | null {
  if (!ctx) return null
  const underGit = `${repoRoot}/.git/`
  if (!absolutePath.startsWith(underGit)) return null
  if (!absolutePath.includes('/4d-ide-diffs/') && !absolutePath.includes('/4d-ide-merges/')) {
    return null
  }

  const doc = ctx.documents.get({ scheme: 'file', path: absolutePath })
  if (!doc?.content) return null
  try {
    const parsed = JSON.parse(doc.content) as { path?: unknown }
    if (typeof parsed.path === 'string' && parsed.path.length > 0) return parsed.path
  } catch {
    /* ignore */
  }
  return null
}

export function basenamePath(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/')
  return parts[parts.length - 1] || path
}
