import { CSV_PEEK_MAX_BYTES, decodeCsvBytes, peekCsvText } from '~/lib/flows/ai-peek'
import { getTrustedFolders } from '~/lib/storage'
import {
  findTrustedFolder,
  hasTrustedFolderFs,
  isGlobPattern,
  listTrustedDir,
  matchGlob,
  relativePathFromRoot,
  resolveTrustedFile,
} from '~/lib/trusted-folders'

export const TRUSTED_LIST_MAX = 50
export const TRUSTED_DESKTOP_ONLY = 'Trusted folders require the desktop app'

export function requireTrustedFolderFs(): string | null {
  return hasTrustedFolderFs() ? null : TRUSTED_DESKTOP_ONLY
}

export async function listTrustedAliasFiles(
  alias: string,
  glob?: string,
  max = TRUSTED_LIST_MAX
): Promise<{ files: string[]; truncated: boolean } | { error: string }> {
  const unavailable = requireTrustedFolderFs()
  if (unavailable) return { error: unavailable }
  const folder = findTrustedFolder(getTrustedFolders(), alias)
  if (!folder) return { error: `Unknown trusted folder "${alias}"` }

  const files: string[] = []
  const pattern = glob?.trim() || ''
  const useGlob = pattern.length > 0 && isGlobPattern(pattern)
  const exactRel =
    pattern.length > 0 && !useGlob ? pattern.replace(/\\/g, '/').replace(/^\/+/, '') : ''

  const walk = async (dir: string): Promise<void> => {
    if (files.length >= max) return
    const entries = await listTrustedDir(dir)
    for (const entry of entries) {
      if (files.length >= max) return
      if (entry.kind === 'directory') {
        await walk(entry.path)
        continue
      }
      const rel = relativePathFromRoot(folder.path, entry.path)
      if (!rel) continue
      if (exactRel) {
        if (rel === exactRel) files.push(rel)
        continue
      }
      if (useGlob && !matchGlob(rel, pattern)) continue
      files.push(rel)
    }
  }

  await walk(folder.path)
  return { files, truncated: files.length >= max }
}

export async function peekTrustedCsv(
  template: string
): Promise<
  | { headers: string[]; rows: string[][]; truncatedRows: boolean; truncatedBytes: boolean }
  | { error: string }
> {
  const unavailable = requireTrustedFolderFs()
  if (unavailable) return { error: unavailable }
  try {
    const file = await resolveTrustedFile(template, getTrustedFolders())
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { text, truncatedBytes } = decodeCsvBytes(bytes, CSV_PEEK_MAX_BYTES)
    const peeked = peekCsvText(text, { truncatedBytes })
    if (!peeked) return { error: 'File is empty or not a CSV' }
    return peeked
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}
