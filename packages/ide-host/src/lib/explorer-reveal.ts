/** Parent folder paths for a project-relative file path (e.g. `Sources/Classes/Foo.4dm` → `Sources`, `Sources/Classes`). */
export function ancestorFolderPaths(relativePath: string): string[] {
  const parts = relativePath.split('/').filter(Boolean)
  if (parts.length <= 1) return []
  const folders: string[] = []
  for (let i = 1; i < parts.length; i++) {
    folders.push(parts.slice(0, i).join('/'))
  }
  return folders
}

export function projectRelativePath(projectDir: string, absolutePath: string): string | null {
  const root = projectDir.replace(/\\/g, '/').replace(/\/+$/, '')
  const file = absolutePath.replace(/\\/g, '/')
  if (file === root) return ''
  if (!file.startsWith(`${root}/`)) return null
  return file.slice(root.length + 1)
}

export function mergeExpandedPaths(
  current: readonly string[],
  relativePath: string,
): string[] {
  const merged = new Set(current)
  for (const folder of ancestorFolderPaths(relativePath)) {
    merged.add(folder)
  }
  return [...merged]
}
