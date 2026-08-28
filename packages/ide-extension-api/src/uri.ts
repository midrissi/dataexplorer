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
