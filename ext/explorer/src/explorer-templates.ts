/** Starter content for new 4D method / class files. */

export function methodTemplate(name: string): string {
  return `// ${name}\n\n`
}

export function classTemplate(_name: string): string {
  return `Class constructor\n\t\n\n`
}

export function sanitizeFourDIdentifier(raw: string): string | null {
  const trimmed = raw.trim().replace(/\.4dm$/i, '')
  if (!trimmed) return null
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) return null
  return trimmed
}

export function joinPath(base: string, ...parts: string[]): string {
  const raw = [base, ...parts].join('/').replace(/\\/g, '/')
  // Preserve absolute Unix paths — splitting "/a/b" yields ["", "a", "b"] and
  // filtering empties would otherwise drop the leading slash (relative cwd escape).
  const absolute = raw.startsWith('/')
  const segments = raw.split('/').filter((p) => p && p !== '.')
  const joined = segments.join('/')
  return absolute ? `/${joined}` : joined
}

export function parentPath(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  return idx <= 0 ? normalized : normalized.slice(0, idx)
}

export function baseName(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  return idx < 0 ? normalized : normalized.slice(idx + 1)
}

/**
 * Normalize a user-entered relative path for New File / New Folder.
 * Allows nested paths (`test/foo/bar.json`); rejects absolute paths and `..`.
 */
export function normalizeCreateRelativePath(raw: string): string | null {
  const trimmed = raw.trim().replace(/\\/g, '/')
  if (!trimmed || trimmed.startsWith('/')) return null
  // Reject Windows drive-style prefixes (`C:…`).
  if (/^[A-Za-z]:/.test(trimmed)) return null
  const segments = trimmed.split('/').filter((part) => part && part !== '.')
  if (segments.length === 0) return null
  if (segments.some((part) => part === '..')) return null
  return segments.join('/')
}

export function uniqueCopyPath(
  destDir: string,
  fileName: string,
  exists: (p: string) => boolean
): string {
  const dot = fileName.lastIndexOf('.')
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName
  const ext = dot > 0 ? fileName.slice(dot) : ''
  let candidate = joinPath(destDir, fileName)
  let n = 1
  while (exists(candidate)) {
    candidate = joinPath(destDir, `${stem} copy${n > 1 ? ` ${n}` : ''}${ext}`)
    n += 1
  }
  return candidate
}
