import type { ExtensionContext } from '@4d/ide-extension-api'
import { aiPackFilesFromGlob } from '@4d/ide-host'

const modules = import.meta.glob('../ai/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export function registerProjectSettingsAiPack(ctx: ExtensionContext) {
  return ctx.ai.contributePack({
    id: '4d.project-settings',
    priority: 50,
    files: aiPackFilesFromGlob(modules, '../ai/'),
  })
}
