/** Platform-specific label key for revealing a path in the OS file manager. */
export type OsRevealLabelKey =
  | 'explorer.revealInFinder'
  | 'explorer.revealInFileExplorer'
  | 'explorer.revealInFiles'

export function getOsRevealLabelKey(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): OsRevealLabelKey {
  if (/Mac|iPhone|iPad|iPod/i.test(userAgent)) return 'explorer.revealInFinder'
  if (/Win/i.test(userAgent)) return 'explorer.revealInFileExplorer'
  return 'explorer.revealInFiles'
}
