export function sanitizeSegment(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'project'
}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '') || '/'
}

export function resolveUnderRoots(
  path: string,
  rootPaths: Iterable<string>
): { rootPath: string; relative: string } | null {
  const normalized = normalizePath(path)
  let best: string | null = null
  for (const rootPath of rootPaths) {
    if (normalized === rootPath || normalized.startsWith(`${rootPath}/`)) {
      if (!best || rootPath.length > best.length) best = rootPath
    }
  }
  if (!best) return null
  const relative = normalized === best ? '' : normalized.slice(best.length + 1)
  return { rootPath: best, relative }
}
