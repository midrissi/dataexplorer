/** Match a project-relative path against a glob (`*` segment, `**` any path). Case-insensitive. */
export function matchGlob(pattern: string, path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  const regexBody = pattern
    .replace(/\*\*/g, '\0GLOBSTAR\0')
    .replace(/\*/g, '\0STAR\0')
    .replace(/\./g, '\\.')
    .replace(/\0GLOBSTAR\0/g, '.*')
    .replace(/\0STAR\0/g, '[^/]*')
  return new RegExp(`^${regexBody}$`, 'i').test(normalized)
}
