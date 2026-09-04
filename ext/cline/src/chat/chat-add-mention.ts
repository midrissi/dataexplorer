import { absoluteToProjectRelative } from './chat-composer-attachments'
import { chatSessionStore } from './chat-session-store'
import { shortMentionLabel } from './chat-types'

/** Resolve an absolute or project-relative path to a project-relative mention path. */
export function resolveMentionProjectPath(
  path: string,
  projectRoot: string | null | undefined
): string | null {
  const normalized = path.replace(/\\/g, '/').replace(/^\//, '')
  if (!normalized) return null

  if (projectRoot) {
    const fromAbsolute = absoluteToProjectRelative(projectRoot, path)
    if (fromAbsolute != null) return fromAbsolute.replace(/^\//, '')
  }

  if (!path.replace(/\\/g, '/').startsWith('/') && !/^[A-Za-z]:/.test(path.replace(/\\/g, '/'))) {
    return normalized
  }

  return null
}

export function addFileMentionToClineChat(options: {
  path: string
  projectRoot?: string | null
  files?: Array<{ path: string; name: string }>
}): boolean {
  const relative = resolveMentionProjectPath(options.path, options.projectRoot)
  if (!relative) return false

  const files = options.files ?? []
  const label = shortMentionLabel(
    relative,
    files.length > 0 ? files : [{ path: relative, name: relative.split('/').pop() ?? relative }]
  )

  chatSessionStore.addComposerMention(relative, label)
  return true
}
