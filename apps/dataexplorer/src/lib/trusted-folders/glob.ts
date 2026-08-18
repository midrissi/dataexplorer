const GLOB_META_RE = /[*?]/

/** True when a `$files` relative path is a glob (`*`, `**`, `?`) rather than a single file. */
export function isGlobPattern(relative: string): boolean {
  return GLOB_META_RE.test(relative)
}

function escapeRegex(value: string): string {
  return value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
}

/** Convert a POSIX glob (`**` / `*.png`, `Black/*.jpg`) into an anchored regexp. */
export function globToRegExp(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, '/').replace(/^\/+/, '')
  let re = '^'
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i]
    if (char === '*') {
      if (normalized[i + 1] === '*') {
        i += 1
        if (normalized[i + 1] === '/') {
          i += 1
          re += '(?:.+/)?'
        } else {
          re += '.*'
        }
      } else {
        re += '[^/]*'
      }
      continue
    }
    if (char === '?') {
      re += '[^/]'
      continue
    }
    re += escapeRegex(char)
  }
  re += '$'
  return new RegExp(re)
}

export function matchGlob(relativePath: string, pattern: string): boolean {
  const path = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!path) return false
  return globToRegExp(pattern).test(path)
}

/** Parent directory of a POSIX relative path, or `''` for the folder root. */
export function posixDirname(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  const slash = normalized.lastIndexOf('/')
  return slash === -1 ? '' : normalized.slice(0, slash)
}
