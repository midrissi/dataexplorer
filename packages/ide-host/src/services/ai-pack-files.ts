/**
 * Load an AI pack directory via Vite import.meta.glob for builtin extensions.
 *
 * In register-ai-pack.ts, glob every file under the sibling ai folder with
 * query "?raw", eager true, then pass the modules map to aiPackFilesFromGlob
 * with prefix "../ai/".
 */
import type { AiPackFile } from '@4d/ide-extension-api'

export function aiPackFilesFromGlob(
  modules: Record<string, unknown>,
  prefix: string
): AiPackFile[] {
  const normalizedPrefix = prefix.replace(/\\/g, '/')
  const files: AiPackFile[] = []
  for (const [key, value] of Object.entries(modules)) {
    if (typeof value !== 'string') continue
    let relative = key.replace(/\\/g, '/')
    if (relative.startsWith(normalizedPrefix)) {
      relative = relative.slice(normalizedPrefix.length)
    } else {
      const aiIdx = relative.lastIndexOf('/ai/')
      if (aiIdx >= 0) relative = relative.slice(aiIdx + '/ai/'.length)
      else if (relative.startsWith('ai/')) relative = relative.slice('ai/'.length)
    }
    relative = relative.replace(/^\/+/, '')
    if (!relative || relative.endsWith('/')) continue
    files.push({ relativePath: relative, content: value })
  }
  return files
}
