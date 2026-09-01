import { type AiPackDescriptor, createUri, type ExtensionContext } from '@4d/ide-extension-api'
import { findContributedSkill } from './chat-composer-commands'

const MARKDOWN_EDITOR_ID = '4d.explorer.markdown'

export async function openContributedSkill(
  ctx: ExtensionContext,
  packs: AiPackDescriptor[],
  skillName: string
): Promise<void> {
  const skill = findContributedSkill(packs, skillName)
  if (!skill) return

  const uri = createUri(
    `cline-skill://${encodeURIComponent(skill.packKey)}/${skill.relativePath.replace(/^\//, '')}`
  )

  await ctx.window.openEditor(uri, {
    content: skill.content,
    languageId: 'markdown',
    editorId: MARKDOWN_EDITOR_ID,
    label: `${skill.name} · skill`,
    preview: true,
  })

  const { useWorkbenchStore } = await import('@4d/ide-host')
  const store = useWorkbenchStore.getState()
  store.setEditorViewState(`${store.activeGroupId}::${uri.path}`, { mode: 'preview' })
}
