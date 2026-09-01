import type { ExtensionContext } from '@4d/ide-extension-api'
import { aiPackFilesFromGlob } from '@4d/ide-host'

const modules = import.meta.glob('../ai/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Embed core AI pack (roles + HTTP handlers) for the Cline sidecar. */
export function registerCoreAiPack(ctx: ExtensionContext) {
  return ctx.ai.contributePack({
    id: '4d.core',
    priority: 80,
    files: aiPackFilesFromGlob(modules, '../ai/'),
  })
}
