export interface Uri {
  scheme: 'file'
  path: string
}

export function createUri(path: string): Uri {
  return { scheme: 'file', path }
}

export function uriToPath(uri: Uri): string {
  return uri.path
}

export function uriEquals(a: Uri, b: Uri): boolean {
  return a.scheme === b.scheme && a.path === b.path
}

/**
 * Monaco model URI for a file. When `groupId` is set, appends a fragment so split
 * panes get distinct models while `Uri.path` stays the real filesystem path (LSP).
 */
export function monacoModelUri(filePath: string, groupId?: string): string {
  const base =
    filePath.startsWith('file:') || !filePath.startsWith('/') ? filePath : `file://${filePath}`
  if (!groupId) return base
  return `${base}#${encodeURIComponent(groupId)}`
}
