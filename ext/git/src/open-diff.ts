import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import type { GitService } from './git-service'
import type { GitDiffPayload } from './git-types'
import { DIFF_EDITOR_ID } from './manifest'

export async function openGitDiff(
  ctx: ExtensionContext,
  service: GitService,
  path: string,
  kind: 'working' | 'staged' | 'commit',
  commitHash?: string
): Promise<void> {
  const status = service.getStatus()
  const root = status.repoRoot
  if (!root) {
    ctx.window.showErrorMessage('No Git repository')
    return
  }
  const payload: GitDiffPayload = await service.getDiffPayload(path, kind, commitHash)
  const safe = path.replace(/[\\/]/g, '__')
  const uriPath = `${root}/.git/4d-ide-diffs/${kind}-${safe}.json`
  await ctx.window.openEditor(createUri(uriPath), {
    editorId: DIFF_EDITOR_ID,
    languageId: 'json',
    content: JSON.stringify(payload),
    preview: true,
  })
}
