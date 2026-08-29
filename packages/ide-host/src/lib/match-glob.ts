/** Expand one level of `{a,b}` alternatives; nested braces are expanded recursively. */
export function expandGlobBraces(pattern: string): string[] {
  const start = pattern.indexOf('{')
  if (start < 0) return [pattern]
  const end = pattern.indexOf('}', start + 1)
  if (end < 0) return [pattern]
  const pre = pattern.slice(0, start)
  const post = pattern.slice(end + 1)
  const alts = pattern.slice(start + 1, end).split(',')
  return alts.flatMap((alt) => expandGlobBraces(`${pre}${alt.trim()}${post}`))
}

/** Match a project-relative path against a glob (`*` segment, `**` any path, `{a,b}` alts). Case-insensitive. */
export function matchGlob(pattern: string, path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  return expandGlobBraces(pattern).some((expanded) => {
    let regexBody = expanded
      .replace(/\*\*/g, '\0GLOBSTAR\0')
      .replace(/\*/g, '\0STAR\0')
      .replace(/\./g, '\\.')
      .replace(/\?/g, '.')

    // `**/foo` must also match `foo` at the project root (no leading slash).
    regexBody = regexBody.replace(/^\0GLOBSTAR\0\//, '(?:.*\\/)?')
    // `foo/**` must also match the directory itself.
    regexBody = regexBody.replace(/\/\0GLOBSTAR\0$/, '(?:\\/.*)?')
    regexBody = regexBody.replace(/\/\0GLOBSTAR\0\//g, '(?:\\/.*)?\\/')
    regexBody = regexBody.replace(/\0GLOBSTAR\0/g, '.*')
    regexBody = regexBody.replace(/\0STAR\0/g, '[^/]*')

    return new RegExp(`^${regexBody}$`, 'i').test(normalized)
  })
}
