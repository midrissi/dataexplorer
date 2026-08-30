import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { languageFromPath } from './git-parse'
import type { GitService } from './git-service'

/** Open a read-only editor tab with the file contents at `commitHash`. */
export async function openGitFileAtCommit(
  ctx: ExtensionContext,
  service: GitService,
  path: string,
  commitHash: string
): Promise<void> {
  const root = service.getStatus().repoRoot
  if (!root) {
    ctx.window.showErrorMessage('No Git repository')
    return
  }
  const trimmed = commitHash.trim()
  if (!trimmed || !path.trim()) return

  const content = await service.tryShowFile(trimmed, path)
  if (content == null) {
    ctx.window.showErrorMessage(`“${path}” was not found in commit ${trimmed.slice(0, 7)}`)
    return
  }

  const short = trimmed.slice(0, 7)
  const safe = path.replace(/[\\/]/g, '__')
  const uriPath = `${root}/.git/4d-ide-revisions/${short}-${safe}`
  const base = path.split('/').pop() ?? path
  await ctx.window.reopenEditor(createUri(uriPath), {
    languageId: languageFromPath(path),
    content,
    preview: true,
    label: `${base} @ ${short}`,
  })
}
