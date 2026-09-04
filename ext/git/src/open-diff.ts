import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import type { GitService } from './git-service'
import type { GitDiffPayload } from './git-types'
import { DIFF_EDITOR_ID } from './manifest'
import { openGitMerge } from './open-merge'
import { gitDiffTabLabel } from './virtual-editor-label'

export async function openGitDiff(
  ctx: ExtensionContext,
  service: GitService,
  path: string,
  kind: 'working' | 'staged' | 'commit',
  commitHash?: string,
  options?: { compareConflict?: boolean }
): Promise<void> {
  const status = service.getStatus()
  const root = status.repoRoot
  if (!root) {
    ctx.window.showErrorMessage('No Git repository')
    return
  }
  if (
    !options?.compareConflict &&
    kind === 'working' &&
    status.conflicts.some((change) => change.path === path)
  ) {
    await openGitMerge(ctx, service, path)
    return
  }
  const payload: GitDiffPayload = options?.compareConflict
    ? await service.getDiffPayload(path, 'conflict')
    : await service.getDiffPayload(path, kind, commitHash)
  const labelKind = options?.compareConflict ? 'conflict' : kind
  const safe = path.replace(/[\\/]/g, '__')
  const uriPath = `${root}/.git/4d-ide-diffs/${labelKind}-${safe}.json`
  await ctx.window.reopenEditor(createUri(uriPath), {
    editorId: DIFF_EDITOR_ID,
    languageId: 'json',
    content: JSON.stringify(payload),
    preview: true,
    label: gitDiffTabLabel(path, labelKind, commitHash),
  })
}
