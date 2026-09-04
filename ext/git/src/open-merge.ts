import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import type { GitService } from './git-service'
import { MERGE_EDITOR_ID } from './manifest'
import { gitMergeTabLabel } from './virtual-editor-label'

export async function openGitMerge(
  ctx: ExtensionContext,
  service: GitService,
  path: string
): Promise<void> {
  const status = service.getStatus()
  const root = status.repoRoot
  if (!root) {
    ctx.window.showErrorMessage('No Git repository')
    return
  }
  const payload = await service.getMergePayload(path)
  const safe = path.replace(/[\\/]/g, '__')
  const uriPath = `${root}/.git/4d-ide-merges/${safe}.json`
  await ctx.window.reopenEditor(createUri(uriPath), {
    editorId: MERGE_EDITOR_ID,
    languageId: 'json',
    content: JSON.stringify(payload),
    preview: true,
    label: gitMergeTabLabel(path),
  })
}
