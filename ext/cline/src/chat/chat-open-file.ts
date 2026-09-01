import type { ExtensionContext } from '@4d/ide-extension-api'
import { isImagePreviewPath } from '@4d/ide-host'

export function normalizeProjectRelativePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\//, '')
}

export function resolveProjectFilePath(ctx: ExtensionContext, path: string): string {
  const normalized = normalizeProjectRelativePath(path)
  return ctx.project.resolveRelativePath(normalized) ?? normalized
}

export function isProjectImagePath(path: string): boolean {
  return isImagePreviewPath(normalizeProjectRelativePath(path))
}

/** Open a project file in a new editor tab (non-preview). */
export async function openProjectFileInEditor(ctx: ExtensionContext, path: string): Promise<void> {
  const absolute = resolveProjectFilePath(ctx, path)
  await ctx.commands.executeCommand('4d.explorer.openFile', absolute, { preview: false })
}

/** WebView-safe object URL for image modal preview. */
export async function loadProjectImagePreviewUrl(
  ctx: ExtensionContext,
  path: string
): Promise<string | null> {
  const absolute = resolveProjectFilePath(ctx, path)
  return ctx.env.getFileUrl(absolute)
}
