/**
 * Close editor tabs for files git just removed from the working tree
 * (discard, checkout, reset --hard, …) instead of marking them deleted.
 */

export function toAbsoluteGitPath(repoRoot: string, path: string): string {
  const root = repoRoot.replace(/\\/g, '/').replace(/\/+$/, '')
  const normalized = path.replace(/\\/g, '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:\//.test(normalized)) return normalized
  if (normalized === '.' || normalized === '') return root
  return `${root}/${normalized}`
}

export function isProtectedGitEditorPath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  return normalized.includes('/.git/4d-ide-diffs/') || normalized.includes('/.git/4d-ide-merges/')
}

export function shouldCloseTabForMissingFile(input: {
  path: string
  exists: boolean
  virtual?: boolean
}): boolean {
  if (input.exists) return false
  if (input.virtual) return false
  if (isProtectedGitEditorPath(input.path)) return false
  return true
}

export async function closeEditorTabsIfMissing(options: {
  repoRoot: string
  paths: readonly string[]
  exists: (path: string) => Promise<boolean>
  isVirtual?: (path: string) => boolean
  closePath: (absolutePath: string) => void
}): Promise<void> {
  const seen = new Set<string>()
  for (const path of options.paths) {
    const abs = toAbsoluteGitPath(options.repoRoot, path)
    if (seen.has(abs)) continue
    seen.add(abs)

    if (isProtectedGitEditorPath(abs) || options.isVirtual?.(abs)) continue

    let onDisk = true
    try {
      onDisk = await options.exists(abs)
    } catch {
      continue
    }
    if (!shouldCloseTabForMissingFile({ path: abs, exists: onDisk })) continue
    options.closePath(abs)
  }
}
