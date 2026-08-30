/** Default explorer hide patterns (VS Code–style globs, package-relative). */
export const DEFAULT_EXCLUDE_GLOBS = [
  '**/.git/**',
  '**/node_modules/**',
  '**/DerivedData/**',
  '**/Data/**',
  '**/Libraries/**',
  '**/userPreferences.*/**',
  '**/.DS_Store',
] as const

/** Match a project-relative path against a glob (`*` segment, `**` any path). Case-insensitive. */
export function matchGlob(pattern: string, path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  let regexBody = pattern
    .replace(/\*\*/g, '\0GLOBSTAR\0')
    .replace(/\*/g, '\0STAR\0')
    .replace(/\./g, '\\.')
    .replace(/\?/g, '.')

  // `**/foo` must also match `foo` at the project root (no leading slash).
  regexBody = regexBody.replace(/^\0GLOBSTAR\0\//, '(?:.*\\/)?')
  // `foo/**` must also match the directory itself.
  regexBody = regexBody.replace(/\/\0GLOBSTAR\0$/, '(?:\\/.*)?')
  // `/ **/ /` between segments
  regexBody = regexBody.replace(/\/\0GLOBSTAR\0\//g, '(?:\\/.*)?\\/')
  regexBody = regexBody.replace(/\0GLOBSTAR\0/g, '.*')
  regexBody = regexBody.replace(/\0STAR\0/g, '[^/]*')

  return new RegExp(`^${regexBody}$`, 'i').test(normalized)
}

export function normalizeExcludeGlobs(globs: unknown): string[] {
  if (!Array.isArray(globs)) return [...DEFAULT_EXCLUDE_GLOBS]
  const normalized = globs
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean)
  return normalized.length > 0 ? normalized : [...DEFAULT_EXCLUDE_GLOBS]
}

/** True when `next` contains every pattern from `previous` (additions and no removals/edits). */
export function excludeGlobsOnlyAdded(
  previous: readonly string[],
  next: readonly string[]
): boolean {
  if (next.length < previous.length) return false
  const nextSet = new Set(next)
  for (const pattern of previous) {
    if (!nextSet.has(pattern)) return false
  }
  return true
}

/**
 * Glob to add when the user excludes a path from the explorer.
 * Returns null for the package root (cannot exclude the whole tree).
 */
export function excludePatternForRelativePath(
  relativePath: string,
  kind: 'file' | 'directory'
): string | null {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  if (!normalized) return null
  return kind === 'directory' ? `${normalized}/**` : normalized
}

/** Whether a project-relative path should be hidden from the explorer tree. */
export function isPathExcluded(relativePath: string, globs: readonly string[]): boolean {
  if (globs.length === 0) return false
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized) return false

  for (const raw of globs) {
    const pattern = raw.trim()
    if (!pattern) continue
    if (matchesExcludePattern(normalized, pattern)) return true
  }
  return false
}

function matchesExcludePattern(normalizedPath: string, pattern: string): boolean {
  if (matchGlob(pattern, normalizedPath)) return true

  const segments = normalizedPath.split('/')

  // `**/folder/**` — hide folder anywhere and everything beneath it
  const namedTree = pattern.match(/^\*\*\/([^*?[\]/]+)\/\*\*$/)
  if (namedTree) {
    const folder = namedTree[1]
    if (folder) {
      const index = segments.indexOf(folder)
      if (index >= 0) return true
    }
  }

  // `folder/**` — hide folder at project root and descendants
  if (pattern.endsWith('/**') && !pattern.slice(0, -3).includes('*')) {
    const prefix = pattern.slice(0, -3)
    if (normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)) return true
  }

  // `**/folder/**` dir form without trailing `/**` check above
  if (pattern.endsWith('/**')) {
    const dirPattern = pattern.slice(0, -3)
    if (matchGlob(dirPattern, normalizedPath)) return true
  }

  // Prefix segments for patterns like `**/node_modules/**` on nested paths
  for (let i = 1; i <= segments.length; i++) {
    const prefix = segments.slice(0, i).join('/')
    if (matchGlob(pattern, prefix)) return true
    if (pattern.endsWith('/**')) {
      const dirPattern = pattern.slice(0, -3)
      if (matchGlob(dirPattern, prefix)) return true
    }
  }

  return false
}
