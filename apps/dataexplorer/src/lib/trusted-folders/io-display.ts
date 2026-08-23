import { getTrustedFolders } from '~/lib/storage'
import { isPathInsideRoot, relativePathFromRoot } from './path'

/** Path + folder alias for Console rows (path like `/foo.json`, folder like `localhost`). */
export function splitTrustedIoDisplay(absolutePath: string): { path: string; folder: string } {
  const folders = getTrustedFolders()
  let best: { alias: string; root: string } | undefined
  for (const folder of folders) {
    if (!isPathInsideRoot(folder.path, absolutePath)) continue
    if (!best || folder.path.length > best.root.length) {
      best = { alias: folder.alias, root: folder.path }
    }
  }
  if (!best) return { path: absolutePath, folder: '' }
  const relative = relativePathFromRoot(best.root, absolutePath)
  if (!relative) return { path: '/', folder: best.alias }
  return { path: `/${relative.replace(/\\/g, '/')}`, folder: best.alias }
}
